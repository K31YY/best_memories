import mongoose from 'mongoose';

export const SPECIAL_DATE_TYPES = ['anniversary', 'birthday', 'milestone', 'custom'];

const specialDateSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'A title is required'], trim: true, maxlength: 140 },
    date: { type: Date, required: [true, 'A date is required'], index: true },
    type: { type: String, enum: SPECIAL_DATE_TYPES, default: 'custom', index: true },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    emoji: { type: String, trim: true, maxlength: 8, default: '💖' },
    recurring: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true }
);

specialDateSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model('SpecialDate', specialDateSchema);
