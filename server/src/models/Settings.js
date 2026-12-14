import mongoose from 'mongoose';

/**
 * Singleton document holding the couple's shared profile (names, anniversary,
 * hero photo). There is exactly one document with key = 'couple'.
 */
const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: 'couple' },
    yourName: { type: String, trim: true, maxlength: 80, default: 'Me' },
    partnerName: { type: String, trim: true, maxlength: 80, default: 'You' },
    anniversaryDate: { type: Date, default: () => new Date('2025-08-01T00:00:00.000Z') },
    tagline: {
      type: String,
      trim: true,
      maxlength: 200,
      default: 'Every Moment With You Is My Favorite Memory.',
    },
    heroImage: {
      url: { type: String },
      thumbUrl: { type: String },
      publicId: { type: String },
      width: { type: Number },
      height: { type: Number },
      format: { type: String },
      provider: { type: String, enum: ['cloudinary', 'local'] },
    },
  },
  { timestamps: true }
);

settingsSchema.statics.getSingleton = async function getSingleton() {
  let settings = await this.findOne({ key: 'couple' });
  if (!settings) settings = await this.create({ key: 'couple' });
  return settings;
};

settingsSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    delete ret.key;
    return ret;
  },
});

export default mongoose.model('Settings', settingsSchema);
