import { z } from 'zod';

export const signupSchema = z.object({
  email: z.string().email('Invalid email address').optional(),
  username: z.string().min(3, 'Username must be at least 3 characters long').max(20).optional(),
  password: z.string()
    .min(8, 'Password must be at least 8 characters long')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number')
    .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character'),
  fullName: z.string().min(2, 'Name must be at least 2 characters long').max(50),
  phone: z.string().regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number format').optional(),
  aspiringFor: z.string().min(2, 'Please select an exam target'),
}).refine(data => data.email || data.username, {
  message: "Either email or username must be provided",
  path: ["email"]
});

export const loginSchema = z.object({
  identifier: z.string().min(3, 'Identifier (Email or Username) must be at least 3 characters'),
  password: z.string().min(1, 'Password is required'),
});

export const googleAuthSchema = z.object({
  idToken: z.string().min(1, 'Google ID Token is required'),
  fullName: z.string().optional(),
  aspiringFor: z.string().optional(), // For new users registering via Google
});
