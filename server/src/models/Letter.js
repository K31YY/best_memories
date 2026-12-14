import mongoose from 'mongoose';

const letterSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'A title is required'], trim: true, maxlength: 140 },
    body: { type: String, required: [true, 'A letter body is required'], maxlength: 20000 },
    from: { type: String, trim: true, maxlength: 80, default: '' },
    to: { type: String, trim: true, maxlength: 80, default: '' },
    writtenAt: { type: Date, default: Date.now, index: true },
    isSealed: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true }
);

letterSchema.index({ title: 'text', body: 'text' });

letterSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model('Letter', letterSchema);
