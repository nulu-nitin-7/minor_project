import { Router } from 'express';
import { Role } from '@prisma/client';
import { ChecksController } from '../controllers/checks.controller';
import { verifyToken } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/rbac.middleware';
import { rateLimit } from '../middleware/rate-limit.middleware';

const router = Router();
router.use(verifyToken, requireRole([Role.PATIENT]));

const runLimiter = rateLimit(60, 300, 'rl:checks', (req: any) => req.user?.userId || req.ip);

router.get('/', ChecksController.list);
router.get('/results/:id', ChecksController.result);
router.delete('/results/:id', ChecksController.remove);
router.post('/:kind', runLimiter, ChecksController.run);

export default router;