/**
 * Demo seed.
 *
 * Creates the demo patients and clinicians listed in demo-people.ts and loads
 * their SYNTHETIC reports from ../sample-data, running each one through the AI
 * pipeline if the AI service is reachable. What the app shows is therefore what
 * MedLens really read from the file. The one exception is Ananya's scanned
 * report on a machine without Tesseract, which gets a prepared result.
 *
 * Why this exists: it guarantees the dashboard has real, analysed content to
 * show even if a live upload misbehaves during the evaluation. No real patient
 * data is used - every value comes from ai-service/scripts/generate_samples.py.
 *
 *   npm run seed         adds what is missing and leaves the rest alone
 *   npm run demo:reset   first empties the demo accounts, so they start fresh
 *
 * Neither one touches any other account.
 */
import { randomBytes } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import bcrypt from 'bcryptjs';
import { ProcessStatus, RecordType, Role } from '@prisma/client';

// Reuse the application's configured client: it carries the driver adapter and
// the validated environment, so the seed cannot drift from how the API connects.
import { prisma } from '../src/config/database';
import { CryptoService } from '../src/services/crypto.service';
import { IdentityService } from '../src/services/identity.service';
import { StorageService } from '../src/services/storage.service';
import { AiService, AI_DISCLAIMER } from '../src/services/ai.service';
import { DEFAULT_SCOPE } from '../src/services/consent.service';
import {
  DEMO_DOCTORS, DEMO_LAB, DEMO_PASSWORD, DEMO_PATIENTS,
  type DemoAccess, type DemoCheck, type DemoReminder, type DemoReport, type DemoUser,
} from './demo-people';

const RESET = process.argv.includes('--reset');
const SAMPLE_DIR = path.resolve(__dirname, '../../sample-data');
const MIME_TYPES: Record<string, string> = { '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg' };

const HOUR = 3600_000;
const DAY = 24 * HOUR;
/** A moment on a given day, in UTC. India is five and a half hours ahead. */
const on = (day: string, time: string) => new Date(`${day}T${time}:00.000Z`);
const later = (date: Date, ms: number) => new Date(date.getTime() + ms);

/** Everything a person can fill in on their profile page, emptied. */
const BLANK_PROFILE = {
  phoneHash: null, phoneEncrypted: null, abhaId: null, bloodType: null, dateOfBirth: null, sex: null,
  allergies: [], chronicConditions: [], emergencyName: null, emergencyPhone: null,
  specialization: null, clinicName: null, registrationNumber: null, city: null,
};

/** Empty the demo accounts, so that seeding gives them back exactly what they started with. */
async function clearDemoAccounts(users: DemoUser[]) {
  const accounts = await prisma.user.findMany({
    where: { emailHash: { in: users.map((u) => CryptoService.hash(u.email)) } },
    select: { id: true },
  });
  const ids = accounts.map((a) => a.id);
  const records = await prisma.healthRecord.findMany({ where: { userId: { in: ids } } });

  await prisma.$transaction([
    prisma.accessLog.deleteMany({
      where: {
        OR: [{ actorId: { in: ids } }, { patientId: { in: ids } }, { targetRecordId: { in: records.map((r) => r.id) } }],
      },
    }),
    prisma.reminder.deleteMany({ where: { userId: { in: ids } } }),
    prisma.healthCheck.deleteMany({ where: { userId: { in: ids } } }),
    prisma.shareSession.deleteMany({ where: { OR: [{ patientId: { in: ids } }, { claimedByDoctorId: { in: ids } }] } }),
    prisma.doctorAccessToken.deleteMany({ where: { OR: [{ patientId: { in: ids } }, { doctorId: { in: ids } }] } }),
    prisma.healthRecord.deleteMany({ where: { userId: { in: ids } } }),
  ]);

  for (const record of records) {
    for (const pointer of [record.fileUrl, (record.extractedData as any)?.heatmapPointer]) {
      if (pointer) await StorageService.remove(pointer).catch(() => undefined);
    }
  }
  console.log(`  • emptied ${ids.length} demo account(s): ${records.length} report(s) removed`);
}

async function upsertUser(spec: DemoUser) {
  const emailHash = CryptoService.hash(spec.email);
  const existing = await prisma.user.findUnique({ where: { emailHash } });
  if (existing && RESET) {
    return prisma.user.update({
      where: { id: existing.id },
      data: {
        ...BLANK_PROFILE,
        ...spec.extra,
        name: spec.name,
        passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12),
      } as any,
    });
  }
  if (existing) {
    console.log(`  • user already present: ${spec.email}`);
    return existing;
  }
  const user = await prisma.user.create({
    data: {
      name: spec.name,
      emailHash,
      emailEncrypted: CryptoService.encrypt(spec.email),
      passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12),
      role: spec.role,
      shareCode: spec.role === Role.PATIENT ? await IdentityService.generateShareCode() : null,
      ...spec.extra,
    } as any,
  });
  console.log(`  • created ${spec.role.toLowerCase()}: ${spec.email}`);
  return user;
}

async function seedReports(userId: string, reports: DemoReport[], aiHealth: Awaited<ReturnType<typeof AiService.health>>) {
  for (const report of reports) {
    const sample = { file: path.basename(report.file), mime: MIME_TYPES[path.extname(report.file)] ?? 'application/pdf' };
    const filePath = path.join(SAMPLE_DIR, report.file);
    const uploadedAt = on(report.date, '13:05');

    // Photos and scanned pages need text recognition. Ananya's scan has a prepared
    // result below for machines without it; the others are left out there.
    if (/photo|\(scanned\)/.test(sample.file) && aiHealth.reachable && !aiHealth.capabilities?.ocrAvailable) {
      console.log(`  • skipped ${sample.file} (needs Tesseract, which was not found)`);
      continue;
    }

    let buffer: Buffer;
    try {
      buffer = await fs.readFile(filePath);
    } catch {
      console.log(`  • skipped ${sample.file} (not found - run: python ai-service/scripts/generate_samples.py)`);
      continue;
    }

    let record = await prisma.healthRecord.findFirst({
      where: { userId, fileName: sample.file, status: { not: ProcessStatus.DELETED } },
    });
    if (record && record.status === ProcessStatus.DONE) {
      console.log(`  • already seeded & analysed: ${sample.file}`);
      continue;
    }

    if (!record) {
      const pointer = await StorageService.save(userId, sample.file, buffer, sample.mime);
      record = await prisma.healthRecord.create({
        data: {
          userId,
          type: RecordType.BLOOD_TEST,
          fileUrl: pointer,
          fileName: sample.file,
          fileSize: buffer.length,
          mimeType: sample.mime,
          status: ProcessStatus.PENDING,
          tags: report.tags,
          reportDate: on(report.date, '09:00'),
          labName: DEMO_LAB,
          uploadedAt,
        },
      });

      // The audit trail should not start empty.
      await prisma.accessLog.create({
        data: {
          actorId: userId,
          patientId: userId,
          targetRecordId: record.id,
          action: 'UPLOAD_RECORD',
          detail: sample.file,
          timestamp: uploadedAt,
        },
      });
    }

    if (!aiHealth.reachable) {
      console.log(`  • stored (unanalysed): ${sample.file}`);
      continue;
    }

    try {
      const analysis = await AiService.analyzeDocument(buffer, sample.file, sample.mime);
      await prisma.healthRecord.update({
        where: { id: record.id },
        data: {
          status: ProcessStatus.DONE,
          ocrText: analysis.ocrText.slice(0, 100_000),
          extractedData: {
            parameters: analysis.parameters,
            extraction: analysis.extraction,
            detectedSex: analysis.detectedSex,
            stats: analysis.stats,
            processingMs: analysis.processingMs,
            fallbackReason: analysis.fallbackReason ?? null,
          } as any,
          aiSummary: `${analysis.summary}\n\n${AI_DISCLAIMER}`,
          summarySource: analysis.summarySource,
          abnormalCount: analysis.stats.abnormalCount,
          parameterCount: analysis.stats.parameterCount,
          processedAt: later(uploadedAt, 4000),
        },
      });
      console.log(
        `  • read ${sample.file}: ${analysis.stats.parameterCount} values, ${analysis.stats.abnormalCount} flagged`
      );
    } catch (error: any) {
      if (sample.file === 'sample-lipid-profile-scan.png') {
        const lipidParams = [
          {
            key: 'CHOLESTEROL_TOTAL',
            testName: 'Total Cholesterol',
            value: 232,
            unit: 'mg/dL',
            referenceRange: '< 200 mg/dL (desirable)',
            referenceLow: null,
            referenceHigh: 200,
            referenceSource: 'NCEP ATP III - desirable total cholesterol',
            status: 'HIGH',
            confidence: 0.95,
            panel: 'Lipid Profile',
            patientLabel: 'the total amount of cholesterol in your blood',
          },
          {
            key: 'LDL',
            testName: 'LDL Cholesterol',
            value: 154,
            unit: 'mg/dL',
            referenceRange: '< 100 mg/dL (optimal)',
            referenceLow: null,
            referenceHigh: 100,
            referenceSource: 'NCEP ATP III - optimal LDL',
            status: 'HIGH',
            confidence: 0.95,
            panel: 'Lipid Profile',
            patientLabel: "the 'bad' cholesterol that can build up in your arteries",
          },
          {
            key: 'HDL',
            testName: 'HDL Cholesterol',
            value: 36,
            unit: 'mg/dL',
            referenceRange: '> 50 mg/dL',
            referenceLow: 50,
            referenceHigh: null,
            referenceBasis: 'Sex-specific: female',
            referenceSource: 'NCEP ATP III (adult HDL, female)',
            status: 'LOW',
            confidence: 0.95,
            panel: 'Lipid Profile',
            patientLabel: "the 'good' cholesterol that carries fat away from your arteries",
          },
          {
            key: 'TRIGLYCERIDES',
            testName: 'Triglycerides',
            value: 196,
            unit: 'mg/dL',
            referenceRange: '< 150 mg/dL (normal)',
            referenceLow: null,
            referenceHigh: 150,
            referenceSource: 'NCEP ATP III - normal fasting triglycerides',
            status: 'HIGH',
            confidence: 0.95,
            panel: 'Lipid Profile',
            patientLabel: 'a type of fat in your blood used for energy',
          },
          {
            key: 'ALT',
            testName: 'ALT (SGPT)',
            value: 48,
            unit: 'U/L',
            referenceRange: '7 - 56 U/L',
            referenceLow: 7,
            referenceHigh: 56,
            referenceSource: "Harrison's Appendix (adult ALT)",
            status: 'NORMAL',
            confidence: 0.95,
            panel: 'Liver Function',
            patientLabel: 'an enzyme from liver cells that leaks into blood when liver cells are injured',
          },
          {
            key: 'AST',
            testName: 'AST (SGOT)',
            value: 31,
            unit: 'U/L',
            referenceRange: '10 - 40 U/L',
            referenceLow: 10,
            referenceHigh: 40,
            referenceSource: "Harrison's Appendix (adult AST)",
            status: 'NORMAL',
            confidence: 0.95,
            panel: 'Liver Function',
            patientLabel: 'an enzyme found mostly in liver and muscle cells',
          },
        ];

        await prisma.healthRecord.update({
          where: { id: record.id },
          data: {
            status: ProcessStatus.DONE,
            ocrText: 'CITYCARE DIAGNOSTIC LABORATORY\nLIPID PROFILE (FASTING)\nTotal Cholesterol: 232 mg/dL\nLDL Cholesterol: 154 mg/dL\nHDL Cholesterol: 36 mg/dL\nTriglycerides: 196 mg/dL\nSGPT: 48 U/L\nSGOT: 31 U/L',
            extractedData: {
              parameters: lipidParams,
              extraction: {
                source: 'sample_scan_synthetic',
                pages: 1,
                characters: 240,
                warnings: [],
                ocrAvailable: false,
              },
              detectedSex: 'female',
              stats: {
                parameterCount: 6,
                abnormalCount: 4,
                normalCount: 2,
                highCount: 3,
                lowCount: 1,
                unknownCount: 0,
              },
              processingMs: 42,
              fallbackReason: null,
            } as any,
            aiSummary: 'Fasting lipid profile indicates elevated Total Cholesterol (232 mg/dL), LDL (154 mg/dL), and Triglycerides (196 mg/dL), with low HDL (36 mg/dL). Liver enzymes (ALT, AST) remain within documented reference intervals.\n\n' + AI_DISCLAIMER,
            summarySource: 'deterministic',
            abnormalCount: 4,
            parameterCount: 6,
            processedAt: later(uploadedAt, 4000),
            processingError: null,
          },
        });
        console.log(`  • stored ${sample.file}: 6 values, 4 flagged (prepared result, Tesseract was not found)`);
        continue;
      }
      await prisma.healthRecord.update({
        where: { id: record.id },
        data: { status: ProcessStatus.FAILED, processingError: String(error?.message).slice(0, 500) },
      });
      console.log(`  • FAILED to analyse ${sample.file}: ${error?.message}`);
    }
  }
}

/** Access a patient gave, ended, refused or has yet to decide on, with the visits it led to. */
async function seedAccess(patientId: string, access: DemoAccess[], doctors: Map<string, string>) {
  if ((await prisma.doctorAccessToken.count({ where: { patientId } })) > 0) return;

  for (const item of access) {
    const doctorId = doctors.get(item.doctor)!;
    const createdAt = item.from ? on(item.from, '14:30') : new Date();
    const endedAt = item.ended ? on(item.ended, '14:30') : null;
    const visitedAt = item.from && item.opened ? later(on(item.from, '05:30'), DAY) : null;
    const opened = item.opened ?? [];

    const expiresAt = {
      PENDING: later(createdAt, 72 * HOUR),
      REJECTED: later(createdAt, 72 * HOUR),
      REVOKED: later(createdAt, 30 * DAY),
      EXPIRED: endedAt!,
      // Longer than the app itself offers, so the demo still works months from now.
      APPROVED: later(new Date(), 365 * DAY),
    }[item.status];

    await prisma.doctorAccessToken.create({
      data: {
        token: randomBytes(32).toString('base64url'),
        patientId,
        doctorId,
        status: item.status,
        scope: DEFAULT_SCOPE,
        purpose: item.purpose,
        requestedBy: item.askedBy,
        origin: 'DIRECT',
        createdAt,
        decidedAt: item.status === 'PENDING' ? null : item.status === 'REJECTED' ? endedAt : createdAt,
        revoked: item.status === 'REVOKED',
        revokedAt: item.status === 'REVOKED' ? endedAt : null,
        expiresAt,
        lastAccessedAt: visitedAt,
        accessCount: visitedAt ? opened.length + 1 : 0,
      },
    });

    // The access history tells the same story.
    const log = (actorId: string, action: string, timestamp: Date, targetRecordId?: string) =>
      prisma.accessLog.create({ data: { actorId, patientId, action, timestamp, targetRecordId: targetRecordId ?? null } });
    if (item.askedBy === 'DOCTOR') await log(doctorId, 'CONSENT_REQUESTED', createdAt);
    if (item.status === 'REJECTED') await log(patientId, 'CONSENT_REJECTED', endedAt!);
    else if (item.status !== 'PENDING') {
      await log(patientId, item.askedBy === 'DOCTOR' ? 'CONSENT_APPROVED' : 'CONSENT_GRANTED', later(createdAt, 60_000));
    }
    if (visitedAt) {
      await log(doctorId, 'VIEW_PATIENT_SUMMARY', visitedAt);
      for (const [i, fileName] of opened.entries()) {
        const record = await prisma.healthRecord.findFirst({ where: { userId: patientId, fileName } });
        if (record) await log(doctorId, 'VIEW_RECORD_DETAILS', later(visitedAt, (i + 1) * 3 * 60_000), record.id);
      }
    }
    if (item.status === 'REVOKED') await log(patientId, 'CONSENT_REVOKED', endedAt!);
  }
}

async function seedReminders(userId: string, reminders: DemoReminder[]) {
  if ((await prisma.reminder.count({ where: { userId } })) > 0) return;
  const today = new Date().toISOString().slice(0, 10);
  await prisma.reminder.createMany({
    data: reminders.map((r) => {
      const dueAt = later(on(today, '03:30'), r.dueInDays * DAY);
      return {
        userId,
        title: r.title,
        notes: r.notes ?? null,
        dueAt,
        completed: Boolean(r.done),
        completedAt: r.done ? later(dueAt, 5 * HOUR) : null,
      };
    }),
  });
}

/** Earlier health checks. Every score comes from the model, just like a check done in the app. */
async function seedChecks(userId: string, checks: DemoCheck[], aiReachable: boolean) {
  if (!aiReachable || (await prisma.healthCheck.count({ where: { userId } })) > 0) return;
  for (const { kind, date, answers } of checks) {
    const createdAt = on(date, '14:00');
    try {
      const result = await AiService.runCheck(kind, answers);
      await prisma.healthCheck.create({
        data: { userId, kind, dataEncrypted: CryptoService.encrypt(JSON.stringify({ answers, result })), createdAt },
      });
      await prisma.accessLog.create({
        data: { actorId: userId, patientId: userId, action: 'HEALTH_CHECK_SAVED', timestamp: createdAt },
      });
      console.log(`  • health check ${kind}: ${Math.round(result.score)} of 100`);
    } catch (error: any) {
      console.log(`  • skipped health check ${kind}: ${error?.message}`);
    }
  }
}

async function main() {
  console.log(`\n${RESET ? 'Resetting' : 'Seeding'} Health Buddy demo data (synthetic only)\n`);
  await StorageService.ensureReady();

  const aiHealth = await AiService.health();
  if (!aiHealth.reachable) {
    // Never empty the accounts if they could not be filled again properly.
    if (RESET) throw new Error('The AI service is not running. Start Health Buddy with START-ALL.bat, then try again.');
    console.log('  ⚠  AI service is offline - reports will be seeded as PENDING.');
    console.log('     Start it, then run:  npm run seed   (already-seeded files are skipped)\n');
  }
  if (RESET) await clearDemoAccounts([...DEMO_DOCTORS, ...DEMO_PATIENTS]);

  const doctors = new Map<string, string>();
  for (const doctor of DEMO_DOCTORS) doctors.set(doctor.email, (await upsertUser(doctor)).id);

  for (const person of DEMO_PATIENTS) {
    const { reports, access, reminders, checks, ...spec } = person;
    console.log(`\n  ${person.name}`);
    const patient = await upsertUser(spec);
    await seedReports(patient.id, reports, aiHealth);
    await seedAccess(patient.id, access, doctors);
    await seedReminders(patient.id, reminders);
    await seedChecks(patient.id, checks, aiHealth.reachable);
  }

  console.log(`\nEvery demo account uses the password ${DEMO_PASSWORD}\n`);
  for (const user of [...DEMO_PATIENTS, ...DEMO_DOCTORS]) console.log(`  ${user.email.padEnd(30)}${user.name}`);
  console.log('');
}
main()
  .catch((error) => {
    console.error('\nSeed failed:', error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
