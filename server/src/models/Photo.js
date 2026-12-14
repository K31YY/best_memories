import mongoose from 'mongoose';

export const PHOTO_CATEGORIES = [
  'First Date',
  'Travel',
  'Birthday',
  'Anniversary',
  'Daily Memories',
  'Special Moments',
];

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    thumbUrl: { type: String },
    publicId: { type: String, required: true },
    width: { type: Number },
    height: { type: Number },
    format: { type: String },
    bytes: { type: Number },
    provider: { type: String, enum: ['cloudinary', 'local'], default: 'local' },
  },
  { _id: true }
);

const photoSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'A title is required'], trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    category: { type: String, enum: PHOTO_CATEGORIES, default: 'Daily Memories', index: true },
    takenAt: { type: Date, default: Date.now, index: true },
    location: { type: String, trim: true, maxlength: 140, default: '' },
    images: {
      type: [imageSchema],
      validate: {
        validator: (images) => Array.isArray(images) && images.length > 0,
        message: 'At least one image is required',
      },
    },
    favorite: { type: Boolean, default: false, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true }
);

photoSchema.index({ title: 'text', description: 'text', location: 'text' });

photoSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model('Photo', photoSchema);
