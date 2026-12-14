import { Router } from 'express';
import {
  createPhoto,
  deletePhoto,
  getPhoto,
  listPhotos,
  serveImage,
  updatePhoto,
} from '../controllers/photoController.js';
import { protect } from '../middleware/authMiddleware.js';
import { uploadImages } from '../middleware/uploadMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { createPhotoSchema, photoQuerySchema, updatePhotoSchema } from '../validators/photoValidators.js';

const router = Router();

// Reading the album is public — anyone with the link may browse it.
// Creating, editing and deleting stay behind the admin session.
router.get('/image/:filename', serveImage);

router
  .route('/')
  .get(validate(photoQuerySchema, 'query'), listPhotos)
  .post(protect, uploadImages, validate(createPhotoSchema), createPhoto);

router
  .route('/:id')
  .get(getPhoto)
  .put(protect, uploadImages, validate(updatePhotoSchema), updatePhoto)
  .delete(protect, deletePhoto);

export default router;
