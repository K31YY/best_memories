import { Router } from 'express';
import { createEvent, deleteEvent, listEvents, updateEvent } from '../controllers/timelineController.js';
import { protect } from '../middleware/authMiddleware.js';
import { uploadSingleImage } from '../middleware/uploadMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { createTimelineSchema, updateTimelineSchema } from '../validators/timelineValidators.js';

const router = Router();

// Public reads, admin-only writes.
router
  .route('/')
  .get(listEvents)
  .post(protect, uploadSingleImage, validate(createTimelineSchema), createEvent);

router
  .route('/:id')
  .put(protect, uploadSingleImage, validate(updateTimelineSchema), updateEvent)
  .delete(protect, deleteEvent);

export default router;
