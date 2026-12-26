import { Router } from 'express';
import {
  register,
  login,
  logout,
  getMe,
  refresh,
  desktopVerify,
  desktopSync,
  syncSubscription,
  updateProfile,
  getConsentPolicy,
  recordConsent,
} from '../controllers/auth.controller.js';
import { validate } from '../middleware/validate.middleware.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { registerSchema, loginSchema } from '../validations/auth.validation.js';

const router = Router();

router.get('/consent-policy', getConsentPolicy);
router.post('/consent', recordConsent);
router.post('/register', validate(registerSchema), register);
router.post('/login', validate(loginSchema), login);
router.post('/desktop-verify', desktopVerify);
router.post('/desktop-sync', desktopSync);
router.post('/sync-subscription', authenticate, syncSubscription);
router.post('/logout', logout);
router.get('/me', authenticate, getMe);
router.patch('/profile', authenticate, updateProfile);
router.post('/refresh', refresh);

export default router;

