/**
 * Health checks: answers go in, a score comes out with the part each answer played.
 *
 * The AI service does the scoring and keeps nothing. A finished check is stored here,
 * encrypted, and only its owner can read it: clinicians, the health summary and the
 * assistant never see it. The audit entry does not say which check it was.
 */
import { Response } from 'express';
import type { HealthCheck } from '@prisma/client';
import { z } from 'zod';
import { AuthRequest } from '../middleware/auth.middleware';
import { AiService, HealthCheckResult, InvalidRequest } from '../services/ai.service';
import { AuditService } from '../services/audit.service';
import { CryptoService } from '../services/crypto.service';
import { knownAnswers } from '../services/known-answers.service';
import { prisma } from '../config/database';
import { fail, guard, ok, zodMessage } from '../lib/http';

type Answers = Record<string, number | null>;

const runSchema = z.object({
  answers: z.record(z.string().max(60), z.number().nullable()),
  /** Off when someone tries a sample person, because that is not their own result. */
  save: z.boolean().default(true),
});

function open(row: HealthCheck): { answers: Answers; result: HealthCheckResult } | null {
  try {
    return JSON.parse(CryptoService.decrypt(row.dataEncrypted));
  } catch {
    return null; // stored with another encryption key
  }
}

function shape(row: HealthCheck, result: HealthCheckResult) {
  return {
    id: row.id,
    kind: row.kind,
    title: result.title,
    score: result.score,
    above: result.above,
    createdAt: row.createdAt,
  };
}

export class ChecksController {
  /** Every check with its questions, what is already known about this person, and their earlier results. */
  static list = guard(async (req: AuthRequest, res: Response) => {
    const userId = req.user.userId;
    let checks;
    try {
      checks = await AiService.listChecks();
    } catch (error: any) {
      return fail(res, 503, error.message);
    }
    const [everything, rows] = await Promise.all([
      knownAnswers(userId),
      prisma.healthCheck.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);

    const wanted = new Set(
      checks.flatMap((c) => c.sections.flatMap((s) => s.questions.flatMap((q) => [q.lab, q.profile])))
    );
    const known = Object.fromEntries(Object.entries(everything).filter(([key]) => wanted.has(key)));
    const results = rows.flatMap((row) => {
      const saved = open(row);
      return saved ? [shape(row, saved.result)] : [];
    });
    return ok(res, { checks, known, results });
  }, 'The health checks could not be loaded.');

  static run = guard(async (req: AuthRequest, res: Response) => {
    const parsed = runSchema.safeParse(req.body);
    if (!parsed.success) return fail(res, 400, zodMessage(parsed.error));
    const { answers, save } = parsed.data;

    let result: HealthCheckResult;
    try {
      result = await AiService.runCheck(String(req.params.kind), answers);
    } catch (error: any) {
      return fail(res, error instanceof InvalidRequest ? 400 : 503, error.message);
    }
    if (!save) return ok(res, { result, saved: null });

    const userId = req.user.userId;
    const row = await prisma.healthCheck.create({
      data: {
        userId,
        kind: result.id,
        dataEncrypted: CryptoService.encrypt(JSON.stringify({ answers, result })),
      },
    });
    await AuditService.record({ actorId: userId, action: 'HEALTH_CHECK_SAVED', ipAddress: req.ip });
    return ok(res, { result, saved: shape(row, result) }, 'Result saved.', 201);
  }, 'The check could not be finished.');

  /** One earlier result with the answers behind it. */
  static result = guard(async (req: AuthRequest, res: Response) => {
    const row = await prisma.healthCheck.findUnique({ where: { id: String(req.params.id) } });
    const saved = row && row.userId === req.user.userId ? open(row) : null;
    if (!row || !saved) return fail(res, 404, 'That result could not be found.');
    return ok(res, { result: saved.result, answers: saved.answers, saved: shape(row, saved.result) });
  }, 'That result could not be loaded.');

  static remove = guard(async (req: AuthRequest, res: Response) => {
    const { count } = await prisma.healthCheck.deleteMany({
      where: { id: String(req.params.id), userId: req.user.userId },
    });
    if (!count) return fail(res, 404, 'That result could not be found.');
    await AuditService.record({ actorId: req.user.userId, action: 'HEALTH_CHECK_DELETED', ipAddress: req.ip });
    return ok(res, null, 'Result deleted.');
  }, 'That result could not be deleted.');
}