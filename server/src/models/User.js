import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['admin', 'member'], default: 'admin' },
    partnerName: { type: String, trim: true, maxlength: 80, default: '' },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.virtual('password').set(function setPassword(value) {
  if (typeof value !== 'string') return;
  const salt = bcrypt.genSaltSync(12);
  this.passwordHash = bcrypt.hashSync(value, salt);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  if (!this.passwordHash) return Promise.resolve(false);
  return bcrypt.compare(String(candidate), this.passwordHash);
};

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    _id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    partnerName: this.partnerName,
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt,
  };
};

userSchema.statics.hashPassword = function hashPassword(plain) {
  return bcrypt.hash(String(plain), 12);
};

export default mongoose.model('User', userSchema);
