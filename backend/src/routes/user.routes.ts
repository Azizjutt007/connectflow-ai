import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { userController } from '../controllers/user.controller';

const router = Router();

router.use(requireAuth);
router.get('/', userController.list);
router.get('/:id', userController.getById);

export default router;
