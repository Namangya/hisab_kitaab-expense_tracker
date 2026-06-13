import { Schema, model } from 'mongoose';

export interface IUser {
  email?: string;
  username?: string;
  passwordHash?: string;
  fullName?: string;
  phone?: string;
  aspiringFor?: string;
  
  // Google OAuth
  googleId?: string;

  // Phone OTP
  otpCode?: string;
  otpExpiresAt?: Date;

  // Multi-Factor Auth (MFA)
  mfaSecret?: string;
  isMfaEnabled: boolean;

  // Profile Picture
  profilePictureUrl?: string;

  // Roles
  roles: string[];

  // Password Recovery
  resetCode?: string;
  resetExpires?: Date;

  // Metadata
  subscriptionStatus: 'inactive' | 'active';
  createdAt: Date;
}

const UserSchema = new Schema<IUser>({
  email: {
    type: String,
    unique: true,
    sparse: true, // Allows multiple null/undefined values for users registering via phone only
    trim: true,
    lowercase: true,
  },
  username: {
    type: String,
    unique: true,
    sparse: true,
    trim: true,
  },
  passwordHash: {
    type: String,
  },
  fullName: {
    type: String,
    trim: true,
  },
  phone: {
    type: String,
    unique: true,
    sparse: true,
  },
  aspiringFor: {
    type: String,
    trim: true,
  },

  // Google Sign-In
  googleId: {
    type: String,
    unique: true,
    sparse: true,
  },

  // Phone OTP properties for future implementation
  otpCode: {
    type: String,
  },
  otpExpiresAt: {
    type: Date,
  },

  // Multi-Factor Auth properties for future implementation
  mfaSecret: {
    type: String,
  },
  isMfaEnabled: {
    type: Boolean,
    default: false,
  },

  // Profile Picture
  profilePictureUrl: {
    type: String,
  },

  // Roles
  roles: {
    type: [String],
    default: ['user'],
  },

  // Password Recovery
  resetCode: {
    type: String,
  },
  resetExpires: {
    type: Date,
  },

  // Subscriptions & Metadata
  subscriptionStatus: {
    type: String,
    enum: ['inactive', 'active'],
    default: 'inactive',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export const User = model<IUser>('User', UserSchema);
export default User;
