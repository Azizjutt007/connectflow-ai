import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { messageController } from '../controllers/message.controller';

const router = Router();

router.use(requireAuth);
router.get('/:otherUserId', messageController.history);
router.post('/:otherUserId/seen', messageController.markSeen);

export default router;
