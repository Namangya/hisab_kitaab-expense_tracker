import { Schema, model, Document } from 'mongoose';

export interface IOtp extends Document {
  email: string;
  otpHash: string;
  expiresAt: Date;
  attempts: number;
  used: boolean;
  createdAt: Date;
}

const OtpSchema = new Schema<IOtp>({
  email: { type: String, required: true, index: true },
  otpHash: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  attempts: { type: Number, default: 0 },
  used: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

// TTL index: expire documents after 24 hours (86400 seconds)
OtpSchema.index({ createdAt: 1 }, { expireAfterSeconds: 86400 });

export const Otp = model<IOtp>('Otp', OtpSchema);
export default Otp;
