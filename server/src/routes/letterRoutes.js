import { Router } from 'express';
import {
  createLetter,
  deleteLetter,
  getLetter,
  listLetters,
  updateLetter,
} from '../controllers/letterController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { createLetterSchema, updateLetterSchema } from '../validators/letterValidators.js';

const router = Router();

// Public reads, admin-only writes.
router.route('/').get(listLetters).post(protect, validate(createLetterSchema), createLetter);
router
  .route('/:id')
  .get(getLetter)
  .put(protect, validate(updateLetterSchema), updateLetter)
  .delete(protect, deleteLetter);

export default router;
