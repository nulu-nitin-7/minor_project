#!/usr/bin/env node
/**
 * Health Buddy - smoke test for scan records (chest, thyroid, breast, brain).
 *
 *   upload a scan -> scored -> heatmap access control -> kept out of lab views
 *   -> PDF export -> refused inputs -> deletion
 *
 * The chest X-rays come from sample-data. The other scans are generated here.
 * Needs the AI service to have requirements-imaging.txt installed.
 *
 * Usage:  node scripts/smoke-test-scans.js  [apiBaseUrl]
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const API = process.argv[2] || process.env.API_URL || 'http://127.0.0.1:3001';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let passed = 0;
let failed = 0;
function check(label, condition, detail = '') {
  if (condition) { passed++; console.log(`  PASS  ${label}`); }
  else { failed++; console.log(`  FAIL  ${label}${detail ? ` - ${detail}` : ''}`); }
}

/** Minimal 8-bit greyscale PNG writer. */
function png(width, height, pixel) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(zlib.crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  const rows = Buffer.alloc((width + 1) * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) rows[y * (width + 1) + 1 + x] = pixel(x, y);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0)),
  ]);
}
const scan = png(400, 300, (x, y) => {
  const nodule = ((x - 200) / 60) ** 2 + ((y - 150) / 40) ** 2 < 1;
  return Math.max(0, Math.round(60 + 20 * Math.sin(x / 3) * Math.cos(y / 4) - (nodule ? 40 : 0)));
});
const brain = png(256, 256, (x, y) => {
  const r = ((x - 128) / 92) ** 2 + ((y - 128) / 112) ** 2;
  return r < 0.8 ? 85 : r < 1 ? 190 : 0;
});
const whitePage = png(400, 300, () => 245);
const xray = (name) => fs.readFileSync(path.join(__dirname, '../sample-data/scans/Chest X-ray', name));

async function json(path, options) {
  const res = await fetch(`${API}${path}`, options);
  let body = null;
  try { body = await res.json(); } catch { /* not json */ }
  return { status: res.status, body };
}

async function register(name, extra = {}) {
  const email = `scan_${Date.now()}_${Math.floor(Math.random() * 1e6)}@healthbuddy.test`;
  const send = () => json('/api/auth/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password: 'ScanTest@12345', ...extra }),
  });
  let res = await send();
  if (res.status === 429) {
    console.log('  ..    signup rate limit closed; waiting 62s');
    await sleep(62000);
    res = await send();
  }
  if (!res.body?.accessToken) throw new Error(`could not register ${name}: HTTP ${res.status}`);
  return { Authorization: `Bearer ${res.body.accessToken}` };
}

function upload(headers, data, name, mime, type = 'THYROID_ULTRASOUND') {
  const form = new FormData();
  form.append('file', new Blob([data], { type: mime }), name);
  form.append('type', type);
  return json('/api/records/upload', { method: 'POST', headers, body: form });
}

async function finished(headers, id) {
  // The first scan also loads TensorFlow, so allow well over a minute.
  for (let i = 0; i < 100; i++) {
    const { body } = await json(`/api/records/${id}`, { headers });
    const record = body?.data?.record;
    if (record && record.status !== 'PENDING' && record.status !== 'PROCESSING') return record;
    await sleep(1000);
  }
  return null;
}

async function main() {
  console.log(`\nHealth Buddy scan smoke test against ${API}\n`);
  const health = await json('/api/health');
  const models = Object.values(health.body?.services?.aiService?.capabilities?.scans ?? {});
  check('the AI service reports all four scan types as available',
    models.length === 4 && models.every((m) => m.available), models.find((m) => !m.available)?.reason);

  const patient = await register('Scan Patient');
  const doctor = await register('Unconnected Doctor', {
    role: 'DOCTOR', specialization: 'Endocrinology', clinicName: 'Test Clinic', registrationNumber: 'TEST-1',
  });

  console.log('\nScoring');
  const up = await upload(patient, scan, 'generated-scan.png', 'image/png');
  const id = up.body?.data?.record?.id;
  check('upload returns 201', up.status === 201, JSON.stringify(up.body));
  const record = await finished(patient, id);
  check('the scan is scored', record?.status === 'DONE', record?.processingError);
  check('the score is between 0 and 1', record?.scan?.score >= 0 && record?.scan?.score <= 1);
  check('the flag matches the cut-off',
    record?.abnormalCount === (record?.scan?.score > record?.scan?.threshold ? 1 : 0));
  check('the limits of the model are listed', record?.scan?.limitations?.length >= 3);
  check('the disclaimer is stored with the result', (record?.aiSummary || '').includes('does not constitute medical diagnosis'));
  check('no storage location is exposed', !/heatmapPointer|"local:|"s3:|extractedData/.test(JSON.stringify(record)));

  for (const [type, image, labels] of [
    ['BREAST_ULTRASOUND', scan, 'Malignant,Benign,Normal'],
    ['BRAIN_MRI', brain, 'Tumour,No tumour'],
  ]) {
    const sent = await upload(patient, image, `${type}.png`, 'image/png', type);
    const other = await finished(patient, sent.body?.data?.record?.id);
    check(`${type} is scored`, other?.status === 'DONE' && other?.scan?.kind === type, other?.processingError);
    check(`${type} lists its own classes only`, other?.scan?.classes?.map((c) => c.label).join() === labels);
    check(`${type} states how often it misses disease`, /missed \d+ of \d+/.test(other?.scan?.limitations?.join() || ''));
  }
  for (const [name, ill] of [['chest-pneumonia-1.png', true], ['chest-normal-1.png', false]]) {
    const sent = await upload(patient, xray(name), name, 'image/png', 'CHEST_XRAY');
    const chest = await finished(patient, sent.body?.data?.record?.id);
    check(`${name} is ${ill ? '' : 'not '}flagged`,
      chest?.status === 'DONE' && chest.scan.score >= 0.5 === ill && chest.abnormalCount === (ill ? 1 : 0), chest?.processingError);
  }
  const notChest = await upload(patient, scan, 'not-chest.png', 'image/png', 'CHEST_XRAY');
  const notChestRecord = await finished(patient, notChest.body?.data?.record?.id);
  check('an ultrasound filed as a chest X-ray is refused',
    notChestRecord?.status === 'FAILED' && /does not look like a chest X-ray/.test(notChestRecord?.processingError || ''));
  const misfiled = await upload(patient, scan, 'misfiled.png', 'image/png', 'BRAIN_MRI');
  const misfiledRecord = await finished(patient, misfiled.body?.data?.record?.id);
  check('a breast scan filed as a brain MRI is refused',
    misfiledRecord?.status === 'FAILED' && /record type/.test(misfiledRecord?.processingError || ''));

  console.log('\nHeatmap access');
  const heatmap = (headers) => fetch(`${API}/api/records/${id}/heatmap`, { headers });
  const own = await heatmap(patient);
  check('the owner can load it', own.status === 200 && own.headers.get('content-type') === 'image/png', `got ${own.status}`);
  check('it needs a sign-in', (await heatmap({})).status === 401);
  check('a doctor without consent is refused', (await heatmap(doctor)).status === 403);
  const activity = await json('/api/records/activity', { headers: patient });
  check('viewing it is audited', activity.body?.data?.activity?.some((a) => a.action === 'VIEW_SCAN_HEATMAP'));

  console.log('\nKept out of lab views');
  const stats = await json('/api/records/stats', { headers: patient });
  check('it is not the latest lab report', stats.body?.data?.latestReport === null);
  const normal = await json('/api/records?status=NORMAL', { headers: patient });
  check('it is never listed as normal', normal.body?.data?.total === 0);
  const trends = await json('/api/records/trends', { headers: patient });
  check('it is not counted in trends', trends.body?.data?.reportsAnalysed === 0);
  const all = await json('/api/records', { headers: patient });
  check('it does appear in the record list', all.body?.data?.total === 7);

  const pdf = await fetch(`${API}/api/records/summary.pdf`, { headers: patient });
  const bytes = Buffer.from(await pdf.arrayBuffer());
  const pages = bytes.toString('latin1').match(/\/Type \/Page\b/g)?.length;
  // One summary page, then one page for each of the five scored scans.
  check('the PDF export has no blank pages', pages === 6, `got ${pages} pages`);
  check('the PDF export includes the scan image', pdf.status === 200 && bytes.includes('/Subtype /Image'), `got ${pdf.status}`);

  console.log('\nRefused inputs');
  const asPdf = await upload(patient, Buffer.from('%PDF-1.4\n%%EOF\n'), 'scan.pdf', 'application/pdf');
  check('a PDF is refused', asPdf.status === 400, `got ${asPdf.status}`);
  const page = await upload(patient, whitePage, 'page.png', 'image/png');
  const pageRecord = await finished(patient, page.body?.data?.record?.id);
  check('a white page is not scored', pageRecord?.status === 'FAILED' && !pageRecord?.scan, pageRecord?.status);
  check('the reason is explained', /does not look like an ultrasound/.test(pageRecord?.processingError || ''));

  console.log('\nDeletion');
  check('the record can be deleted', (await json(`/api/records/${id}`, { method: 'DELETE', headers: patient })).status === 200);
  check('its heatmap is gone', (await heatmap(patient)).status === 404);

  console.log(`\n  ${passed} passed, ${failed} failed\n`);
  process.exit(failed ? 1 : 0);
}

main().catch((error) => {
  console.error('\nSmoke test crashed:', error?.message || error);
  process.exit(1);
});
