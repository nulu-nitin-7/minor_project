#!/usr/bin/env node
/**
 * Health Buddy - smoke test for the health checks.
 *
 *   list with questions and sample people -> every sample person scored
 *   -> saving, reading and deleting a result -> nobody else can see it
 *   -> known answers from the profile and a report -> refused inputs
 *
 * Usage:  node scripts/smoke-test-checks.js  [apiBaseUrl]
 */
const fs = require('fs');
const path = require('path');

const API = process.argv[2] || process.env.API_URL || 'http://127.0.0.1:3001';
const REPORT = path.resolve(__dirname, '../sample-data/sample-blood-report-abnormal.pdf');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let passed = 0;
let failed = 0;
function check(label, condition, detail = '') {
  if (condition) { passed++; console.log(`  PASS  ${label}`); }
  else { failed++; console.log(`  FAIL  ${label}${detail ? ` - ${detail}` : ''}`); }
}

async function json(route, options) {
  const res = await fetch(`${API}${route}`, options);
  let body = null;
  try { body = await res.json(); } catch { /* not json */ }
  return { status: res.status, body };
}

async function register(name, extra = {}) {
  const email = `checks_${Date.now()}_${Math.floor(Math.random() * 1e6)}@healthbuddy.test`;
  const send = () => json('/api/auth/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password: 'CheckTest@12345', ...extra }),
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

const send = (headers, method, body) => ({
  method, headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});
const run = (headers, kind, answers, save) => json(`/api/checks/${kind}`, send(headers, 'POST', { answers, save }));

async function main() {
  console.log(`\nHealth Buddy health check smoke test against ${API}\n`);
  const patient = await register('Check Patient');
  const other = await register('Other Patient');
  const doctor = await register('Check Doctor', {
    role: 'DOCTOR', specialization: 'General Medicine', clinicName: 'Test Clinic', registrationNumber: 'TEST-2',
  });

  console.log('The list');
  const list = await json('/api/checks', { headers: patient });
  const checks = list.body?.data?.checks ?? [];
  const ids = checks.map((c) => c.id).sort().join();
  check('all seven checks are there', ids === 'anxiety,depression,diabetes,heart,kidney,ocd,parkinsons', ids);
  check('every one can run', checks.every((c) => c.available), checks.find((c) => !c.available)?.reason);
  check('a new account has no known answers and no results',
    Object.keys(list.body?.data?.known ?? { x: 1 }).length === 0 && list.body?.data?.results?.length === 0);

  console.log('\nSample people');
  for (const c of checks) {
    const replies = await Promise.all(c.samples.map((s) => run(patient, c.id, s.answers, false)));
    const right = replies.filter((r, i) => r.status === 200 && r.body.data.result.above === c.samples[i].hasCondition);
    check(`${c.title}: ${c.samples.length} people score as in the study`, right.length === c.samples.length && c.samples.length >= 5,
      replies.find((r) => r.status !== 200)?.body?.message ?? `${right.length} right`);
    const result = replies[0].body?.data?.result;
    const total = result?.average + result?.reasons.reduce((sum, r) => sum + r.points, 0);
    check(`${c.title}: the reasons add up to the score`, Math.abs(total - result?.score) < 0.05 * (result?.reasons.length + 2), `${total} and ${result?.score}`);
  }
  const untouched = await json('/api/checks', { headers: patient });
  check('trying a sample person saves nothing', untouched.body?.data?.results?.length === 0);

  console.log('\nSaving');
  const kidney = checks.find((c) => c.id === 'kidney');
  const saved = await run(patient, 'kidney', kidney.samples[0].answers);
  const id = saved.body?.data?.saved?.id;
  check('a finished check is saved', saved.status === 201 && Boolean(id), JSON.stringify(saved.body).slice(0, 200));
  const again = await json(`/api/checks/results/${id}`, { headers: patient });
  check('the owner can open it again with the same answers',
    again.status === 200 && again.body.data.result.score === saved.body.data.result.score && again.body.data.answers.sc === kidney.samples[0].answers.sc);
  const mine = await json('/api/checks', { headers: patient });
  check('it is in the list of earlier results', mine.body?.data?.results?.[0]?.id === id);

  console.log('\nPrivacy');
  check('it needs a sign-in', (await json('/api/checks')).status === 401);
  check('another patient cannot open it', (await json(`/api/checks/results/${id}`, { headers: other })).status === 404);
  check('another patient cannot delete it', (await json(`/api/checks/results/${id}`, { method: 'DELETE', headers: other })).status === 404);
  check('a doctor cannot use or read health checks',
    (await json('/api/checks', { headers: doctor })).status === 403 && (await json(`/api/checks/results/${id}`, { headers: doctor })).status === 403);
  const activity = await json('/api/records/activity', { headers: patient });
  const entry = activity.body?.data?.activity?.find((a) => a.action === 'HEALTH_CHECK_SAVED');
  check('the history says that a check was done, not which one', Boolean(entry) && !/kidney/i.test(JSON.stringify(entry)), JSON.stringify(entry));

  console.log('\nKnown answers');
  const profile = await json('/api/users/me/profile', send(patient, 'PATCH', { dateOfBirth: '1960-01-15', sex: 'male', chronicConditions: ['Type 2 diabetes', 'Family history of hypertension'] }));
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(REPORT)], { type: 'application/pdf' }), 'report.pdf');
  form.append('type', 'BLOOD_TEST');
  const up = await json('/api/records/upload', { method: 'POST', headers: patient, body: form });
  for (let i = 0; i < 40; i++) {
    const { body } = await json(`/api/records/${up.body?.data?.record?.id}`, { headers: patient });
    if (!['PENDING', 'PROCESSING'].includes(body?.data?.record?.status)) break;
    await sleep(500);
  }
  const known = (await json('/api/checks', { headers: patient })).body?.data?.known ?? {};
  check('the profile was saved', profile.status === 200, JSON.stringify(profile.body).slice(0, 200));
  check('age, sex and diabetes come from the profile', known.age?.value >= 66 && known.male?.value === 1 && known.diabetes?.value === 1 && known.age?.from === 'your profile');
  check('a family history does not count as a condition', !known['high blood pressure']);
  check('lab values come from the report, with its name', known.CREATININE?.from === 'report.pdf' && known.CREATININE?.value > 0, JSON.stringify(known.CREATININE));

  console.log('\nRefused inputs');
  const heart = checks.find((c) => c.id === 'heart').samples[0].answers;
  const tooOld = await run(patient, 'heart', { ...heart, age: 400 });
  check('an impossible age is refused with a reason', tooOld.status === 400 && /Age must be between/.test(tooOld.body?.message), tooOld.body?.message);
  const empty = await run(patient, 'heart', {});
  check('an empty form is refused with a reason', empty.status === 400 && /at least 8 of the 16/.test(empty.body?.message), empty.body?.message);
  check('text instead of a number is refused', (await run(patient, 'heart', { ...heart, age: 'old' })).status === 400);
  check('an unknown check is refused', (await run(patient, 'flat-feet', { a: 1 })).status === 400);
  check('refused checks are not saved', (await json('/api/checks', { headers: patient })).body?.data?.results?.length === 1);

  console.log('\nDeletion');
  check('the owner can delete a result', (await json(`/api/checks/results/${id}`, { method: 'DELETE', headers: patient })).status === 200);
  check('it is gone', (await json(`/api/checks/results/${id}`, { headers: patient })).status === 404);

  console.log(`\n  ${passed} passed, ${failed} failed\n`);
  process.exit(failed ? 1 : 0);
}

main().catch((error) => {
  console.error('\nSmoke test crashed:', error?.message || error);
  process.exit(1);
});
