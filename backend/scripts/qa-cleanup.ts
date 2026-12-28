/**
 * Health Buddy — remove throwaway test accounts left behind by QA and smoke runs.
 *
 * What it matches: users whose (decrypted) email ends in one of TEST_DOMAINS
 * below — the addresses created by scripts/smoke-test*.js (@healthbuddy.test) and
 * by manual QA (@example.test). The demo accounts (@healthbuddy.ai) are never
 * matched.
 *
 *   npm run qa:cleanup            # DRY RUN: lists what would be removed, changes nothing
 *   npm run qa:cleanup -- --apply # actually deletes them
 *
 * Deleting is permanent. For each matched user it removes, in dependency order:
 * audit-log rows about them, their reminders, share sessions, consent rows,
 * records (and the files on local disk), and finally the user. Consent rows
 * and audit entries that connect a test account to a REAL account are removed
 * too, because they would otherwise dangle.
 */
import fs from 'fs/promises';
import path from 'path';
import { prisma } from '../src/config/database';
import { CryptoService } from '../src/services/crypto.service';

const TEST_DOMAINS = ['@healthbuddy.test', '@example.test'];
const APPLY = process.argv.includes('--apply');

async function main() {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, role: true, emailEncrypted: true, createdAt: true },
  });

  const matched = users.filter((u) => {
    try {
      const email = CryptoService.decrypt(u.emailEncrypted).toLowerCase();
      return TEST_DOMAINS.some((d) => email.endsWith(d));
    } catch {
      return false; // undecryptable rows are never touched
    }
  });

  console.log(`\n${users.length} users in the database; ${matched.length} are test accounts.`);
  if (matched.length === 0) return;

  const ids = matched.map((u) => u.id);
  const records = await prisma.healthRecord.findMany({ where: { userId: { in: ids } }, select: { id: true } });
  const recordIds = records.map((r) => r.id);

  const counts = {
    auditLogs: await prisma.accessLog.count({
      where: { OR: [{ actorId: { in: ids } }, { patientId: { in: ids } }, { targetRecordId: { in: recordIds } }] },
    }),
    reminders: await prisma.reminder.count({ where: { userId: { in: ids } } }),
    shareSessions: await prisma.shareSession.count({
      where: { OR: [{ patientId: { in: ids } }, { claimedByDoctorId: { in: ids } }] },
    }),
    consents: await prisma.doctorAccessToken.count({
      where: { OR: [{ patientId: { in: ids } }, { doctorId: { in: ids } }] },
    }),
    records: recordIds.length,
    users: ids.length,
  };

  const byRole = matched.reduce<Record<string, number>>((acc, u) => ((acc[u.role] = (acc[u.role] ?? 0) + 1), acc), {});
  console.log('By role:', byRole);
  console.log('Would remove:', counts);

  if (!APPLY) {
    console.log('\nDRY RUN — nothing was changed. Re-run with --apply to delete these rows.\n');
    return;
  }

  await prisma.$transaction([
    prisma.accessLog.deleteMany({
      where: { OR: [{ actorId: { in: ids } }, { patientId: { in: ids } }, { targetRecordId: { in: recordIds } }] },
    }),
    prisma.reminder.deleteMany({ where: { userId: { in: ids } } }),
    prisma.shareSession.deleteMany({
      where: { OR: [{ patientId: { in: ids } }, { claimedByDoctorId: { in: ids } }] },
    }),
    prisma.doctorAccessToken.deleteMany({
      where: { OR: [{ patientId: { in: ids } }, { doctorId: { in: ids } }] },
    }),
    prisma.healthRecord.deleteMany({ where: { userId: { in: ids } } }),
    prisma.user.deleteMany({ where: { id: { in: ids } } }),
  ]);

  // Uploaded files for the removed users (local storage driver only).
  const root = path.resolve(process.cwd(), process.env.LOCAL_STORAGE_PATH ?? 'storage', 'records');
  let files = 0;
  for (const id of ids) {
    try {
      await fs.rm(path.join(root, id), { recursive: true, force: true });
      files += 1;
    } catch {
      /* nothing on disk for this user */
    }
  }

  console.log(`\nDone. Removed ${ids.length} users and their data (${files} storage folders checked).\n`);
}

main()
  .catch((error) => {
    console.error('Cleanup failed:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
