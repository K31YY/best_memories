import { Router } from 'express';
import { getSettings, updateSettings } from '../controllers/settingsController.js';
import { protect } from '../middleware/authMiddleware.js';
import { uploadSingleImage } from '../middleware/uploadMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { updateSettingsSchema } from '../validators/settingsValidators.js';

const router = Router();

// Couple names, tagline and hero photo are painted on public pages,
// so the read is public while editing stays admin-only.
router
  .route('/')
  .get(getSettings)
  .put(protect, uploadSingleImage, validate(updateSettingsSchema), updateSettings);

export default router;
