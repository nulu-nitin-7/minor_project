/**
 * What Health Buddy already knows about someone, so a health check does not have
 * to ask for it again: facts from their profile and the newest lab values MedLens
 * read. The page always shows where a value came from, and it can be changed.
 */
import { ProcessStatus } from '@prisma/client';
import { prisma } from '../config/database';
import type { ExtractedParameter } from './ai.service';

export interface KnownAnswer {
  value: number;
  /** "your profile", or the name of the report. */
  from: string;
  date: Date | null;
}

function fullYears(birth: Date, today = new Date()): number {
  const hadBirthday =
    today.getUTCMonth() > birth.getUTCMonth() ||
    (today.getUTCMonth() === birth.getUTCMonth() && today.getUTCDate() >= birth.getUTCDate());
  return today.getUTCFullYear() - birth.getUTCFullYear() - (hadBirthday ? 0 : 1);
}

/** Keys are lab parameters such as CREATININE, and "age", "male", "diabetes", "high blood pressure". */
export async function knownAnswers(userId: string): Promise<Record<string, KnownAnswer>> {
  const [user, records] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { dateOfBirth: true, sex: true, chronicConditions: true },
    }),
    prisma.healthRecord.findMany({
      where: { userId, status: ProcessStatus.DONE },
      select: { fileName: true, reportDate: true, uploadedAt: true, extractedData: true },
    }),
  ]);

  const known: Record<string, KnownAnswer> = {};
  const fromProfile = (key: string, value: number) => {
    known[key] = { value, from: 'your profile', date: null };
  };
  if (user?.dateOfBirth) fromProfile('age', fullYears(user.dateOfBirth));
  if (user?.sex === 'female' || user?.sex === 'male') fromProfile('male', user.sex === 'male' ? 1 : 0);
  // Only a yes is certain. A condition that is not listed may simply not have been entered.
  const lists = (wanted: RegExp, except: RegExp) =>
    (user?.chronicConditions ?? []).some((c) => wanted.test(c) && !except.test(c));
  if (lists(/diabetes/i, /pre-?\s?diabetes|insipidus|gestational|risk|family/i)) fromProfile('diabetes', 1);
  if (lists(/high blood pressure|hypertension/i, /pulmonary|risk|family/i)) fromProfile('high blood pressure', 1);

  const day = (r: (typeof records)[number]) => r.reportDate ?? r.uploadedAt;
  for (const record of records.sort((a, b) => day(a).getTime() - day(b).getTime())) {
    const parameters = ((record.extractedData as any)?.parameters ?? []) as ExtractedParameter[];
    for (const p of parameters) {
      if (p.status === 'UNKNOWN' || p.ocrUncertain) continue;
      known[p.key] = { value: p.value, from: record.fileName, date: day(record) };
    }
  }
  return known;
}