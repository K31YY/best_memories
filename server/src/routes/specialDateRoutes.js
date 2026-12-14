import { Router } from 'express';
import {
  createSpecialDate,
  deleteSpecialDate,
  listSpecialDates,
  updateSpecialDate,
} from '../controllers/specialDateController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { createSpecialDateSchema, updateSpecialDateSchema } from '../validators/specialDateValidators.js';

const router = Router();

// Public reads, admin-only writes.
router.route('/').get(listSpecialDates).post(protect, validate(createSpecialDateSchema), createSpecialDate);
router
  .route('/:id')
  .put(protect, validate(updateSpecialDateSchema), updateSpecialDate)
  .delete(protect, deleteSpecialDate);

export default router;
