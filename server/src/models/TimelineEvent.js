import mongoose from 'mongoose';

export const TIMELINE_TYPES = [
  'Met',
  'First Date',
  'First Photo',
  'Trip',
  'Birthday',
  'Anniversary',
  'Milestone',
  'Just Because',
];

const timelineSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'A title is required'], trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    date: { type: Date, required: [true, 'A date is required'], index: true },
    location: { type: String, trim: true, maxlength: 140, default: '' },
    type: { type: String, enum: TIMELINE_TYPES, default: 'Milestone' },
    image: {
      url: { type: String },
      thumbUrl: { type: String },
      publicId: { type: String },
      width: { type: Number },
      height: { type: Number },
      format: { type: String },
      provider: { type: String, enum: ['cloudinary', 'local'] },
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true }
);

timelineSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model('TimelineEvent', timelineSchema);
