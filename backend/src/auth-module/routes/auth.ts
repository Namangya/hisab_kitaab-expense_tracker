import { Router, Response } from 'express';
import argon2 from 'argon2';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import multer from 'multer';
import { User } from '../models/User';
import { Session } from '../models/Session';
import { Otp } from '../models/Otp';
import { SystemConfig } from '../../models/SystemConfig';
import { signupSchema, loginSchema, googleAuthSchema } from '../utils/validation';
import { protect, AuthRequest } from '../middleware/auth';
import { sendTemplatedEmail } from '../utils/email';
import { uploadAvatarBuffer } from '../../utils/supabase';

const router = Router();

// Initialize Google OAuth2 client
const googleClient = new OAuth2Client();

const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY_DAYS = 30;

// Helper to get Argon2 options from environment variables
const getArgonConfig = () => {
  return {
    memoryCost: Number(process.env.ARGON_MEMORY_COST || 65536),
    timeCost: Number(process.env.ARGON_TIME_COST || 3),
    parallelism: Number(process.env.ARGON_PARALLELISM || 4),
    type: argon2.argon2id,
  };
};

// Helper to hash token before saving to database (SHA-256)
const hashToken = (token: string): string => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

// Helper to generate access token (no PII in payload!)
const generateAccessToken = (userId: string, sessionId: string): string => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not configured');
  
  return jwt.sign(
    { userId, sessionId },
    secret,
    { expiresIn: ACCESS_TOKEN_EXPIRY }
  );
};

// Helper to generate a random cryptographically secure refresh token
const generateRefreshToken = (): string => {
  return crypto.randomBytes(40).toString('hex');
};

/**
 * @route   POST /api/auth/signup
 * @desc    Register a new user
 * @access  Public
 */
router.post('/signup', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { verificationToken } = req.body;
    // Validate inputs
    const validationResult = signupSchema.safeParse(req.body);
    if (!validationResult.success) {
      res.status(400).json({ error: validationResult.error.issues[0].message });
      return;
    }

    const { email, username, password, fullName, phone, aspiringFor } = validationResult.data;

    // Check if user already exists
    if (email) {
      const emailExists = await User.findOne({ email });
      if (emailExists) {
        res.status(400).json({ error: 'Email is already registered' });
        return;
      }
    }

    if (username) {
      const usernameExists = await User.findOne({ username });
      if (usernameExists) {
        res.status(400).json({ error: 'Username is already taken' });
        return;
      }
    }

    if (phone) {
      const phoneExists = await User.findOne({ phone });
      if (phoneExists) {
        res.status(400).json({ error: 'Phone number is already registered' });
        return;
      }
    }

    // Verify the email using verificationToken if email is provided
    if (email) {
      if (!verificationToken) {
        res.status(400).json({ error: 'Email verification is required. Please verify your email first.' });
        return;
      }
      
      try {
        const secret = process.env.JWT_SECRET;
        if (!secret) throw new Error('JWT_SECRET is not configured');
        
        const decoded = jwt.verify(verificationToken, secret) as { email: string };
        if (decoded.email.toLowerCase() !== email.toLowerCase()) {
          res.status(400).json({ error: 'Verification token does not match the provided email.' });
          return;
        }
      } catch (err) {
        res.status(400).json({ error: 'Invalid or expired verification token. Please verify your email again.' });
        return;
      }
    }

    // Hash password securely via Argon2id
    const passwordHash = await argon2.hash(password, getArgonConfig());

    // Create user
    const newUser = await User.create({
      email,
      username,
      passwordHash,
      fullName,
      phone,
      aspiringFor,
    });

    // Create active session & tokens
    const refreshToken = generateRefreshToken();
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    const session = await Session.create({
      userId: newUser._id,
      token: hashToken(refreshToken), // Hash the refresh token in the DB!
      expiresAt,
      ipAddress: req.ip || req.socket.remoteAddress,
      userAgent: req.headers['user-agent'],
      lastActive: new Date(),
    });

    const accessToken = generateAccessToken(newUser._id.toString(), session._id.toString());

    res.status(201).json({
      accessToken,
      refreshToken, // Return raw token to mobile client
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Server error during signup' });
  }
});

/**
 * @route   POST /api/auth/login
 * @desc    Authenticate user & get tokens
 * @access  Public
 */
router.post('/login', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // If request contains 'otpCode', redirect logic to OTP login
    if (req.body.otpCode) {
      return handleOtpLogin(req, res);
    }
    // Validate inputs
    const validationResult = loginSchema.safeParse(req.body);
    if (!validationResult.success) {
      res.status(400).json({ error: validationResult.error.issues[0].message });
      return;
    }

    const { identifier, password } = validationResult.data;

    // Find user by email OR username
    const user = await User.findOne({
      $or: [
        { email: identifier.toLowerCase() },
        { username: identifier }
      ]
    });

    if (!user || !user.passwordHash) {
      res.status(400).json({ error: 'Invalid credentials' });
      return;
    }

    // Verify password hash via Argon2id
    const isMatch = await argon2.verify(user.passwordHash, password);
    if (!isMatch) {
      res.status(400).json({ error: 'Invalid credentials' });
      return;
    }

    // Create active session & tokens
    const refreshToken = generateRefreshToken();
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    const session = await Session.create({
      userId: user._id,
      token: hashToken(refreshToken), // Hash the refresh token in the DB!
      expiresAt,
      ipAddress: req.ip || req.socket.remoteAddress,
      userAgent: req.headers['user-agent'],
      lastActive: new Date(),
    });

    const accessToken = generateAccessToken(user._id.toString(), session._id.toString());

    res.status(200).json({
      accessToken,
      refreshToken, // Return raw token to mobile client
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error during login' });
  }
});

// Helper for OTP-based login
const handleOtpLogin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { identifier, otpCode } = req.body;
    if (!identifier || !otpCode) {
      res.status(400).json({ error: 'Email and OTP code are required' });
      return;
    }

    const email = identifier.toLowerCase();
    const user = await User.findOne({ email });

    if (!user) {
      res.status(400).json({ error: 'No account found with this email' });
      return;
    }

    // Find latest active OTP for this email
    const activeOtp = await Otp.findOne({ email, used: false }).sort({ createdAt: -1 });
    if (!activeOtp) {
      res.status(400).json({ error: 'Invalid or expired verification code' });
      return;
    }

    if (activeOtp.expiresAt < new Date()) {
      res.status(400).json({ error: 'Verification code has expired' });
      return;
    }

    const maxAttemptsConfig = await SystemConfig.findOne({ key: 'otpMaxAttempts' });
    const maxAttempts = maxAttemptsConfig ? Number(maxAttemptsConfig.value) : 5;
    
    if (activeOtp.attempts >= maxAttempts) {
      activeOtp.used = true;
      await activeOtp.save();
      res.status(400).json({ error: 'Verification code has exceeded max attempts' });
      return;
    }

    const inputHash = crypto.createHash('sha256').update(otpCode).digest('hex');
    if (inputHash !== activeOtp.otpHash) {
      activeOtp.attempts += 1;
      await activeOtp.save();
      res.status(400).json({ error: 'Invalid verification code' });
      return;
    }

    activeOtp.used = true;
    await activeOtp.save();

    // Create session & tokens
    const refreshToken = generateRefreshToken();
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    const session = await Session.create({
      userId: user._id,
      token: hashToken(refreshToken),
      expiresAt,
      ipAddress: req.ip || req.socket.remoteAddress,
      userAgent: req.headers['user-agent'],
      lastActive: new Date(),
    });

    const accessToken = generateAccessToken(user._id.toString(), session._id.toString());

    res.status(200).json({
      accessToken,
      refreshToken,
    });
  } catch (error) {
    console.error('OTP Login error:', error);
    res.status(500).json({ error: 'Server error during OTP login' });
  }
};

/**
 * @route   POST /api/auth/google
 * @desc    Authenticate with Google OAuth
 * @access  Public
 */
router.post('/google', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const validationResult = googleAuthSchema.safeParse(req.body);
    if (!validationResult.success) {
      res.status(400).json({ error: validationResult.error.issues[0].message });
      return;
    }

    const { idToken, fullName, aspiringFor } = validationResult.data;

    // Verify Google ID Token
    const audienceList = [
      process.env.GOOGLE_WEB_CLIENT_ID,
      process.env.GOOGLE_ANDROID_CLIENT_ID,
      process.env.GOOGLE_IOS_CLIENT_ID
    ].filter(Boolean) as string[];

    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: audienceList,
    });

    const payload = ticket.getPayload();
    if (!payload || !payload.sub) {
      res.status(400).json({ error: 'Invalid Google token payload' });
      return;
    }

    const googleId = payload.sub;
    const email = payload.email?.toLowerCase();
    const googleName = payload.name;

    // Check if user exists by Google ID or Email
    let user = await User.findOne({
      $or: [
        { googleId },
        ...(email ? [{ email }] : [])
      ]
    });

    if (user) {
      // If user exists but googleId wasn't linked yet, link it
      if (!user.googleId) {
        user.googleId = googleId;
        await user.save();
      }
    } else {
      // Create new user (Google registration)
      // Must supply aspiringFor from app request body
      if (!aspiringFor) {
        res.status(400).json({ error: 'Please select an exam target to complete registration' });
        return;
      }

      user = await User.create({
        googleId,
        email,
        fullName: fullName || googleName || 'Google User',
        aspiringFor,
      });
    }

    // Create session & tokens
    const refreshToken = generateRefreshToken();
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    const session = await Session.create({
      userId: user._id,
      token: hashToken(refreshToken), // Hash refresh token in DB!
      expiresAt,
      ipAddress: req.ip || req.socket.remoteAddress,
      userAgent: req.headers['user-agent'],
      lastActive: new Date(),
    });

    const accessToken = generateAccessToken(user._id.toString(), session._id.toString());

    res.status(200).json({
      accessToken,
      refreshToken, // Return raw token to client
    });
  } catch (error) {
    console.error('Google Auth error:', error);
    res.status(400).json({ error: 'Failed to verify Google authentication token' });
  }
});

/**
 * @route   POST /api/auth/refresh
 * @desc    Get new access token using a refresh token
 * @access  Public
 */
router.post('/refresh', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      res.status(400).json({ error: 'Refresh token is required' });
      return;
    }

    // Find the session in MongoDB using the hashed token representation
    const hashedInputToken = hashToken(refreshToken);
    const session = await Session.findOne({ token: hashedInputToken });
    if (!session) {
      res.status(401).json({ error: 'Invalid or expired session' });
      return;
    }

    // Check if session has expired
    if (session.expiresAt < new Date()) {
      await session.deleteOne();
      res.status(401).json({ error: 'Session has expired' });
      return;
    }

    // Rotate refresh token (Generate new tokens, delete old session)
    const newRefreshToken = generateRefreshToken();
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    // Create new session
    const newSession = await Session.create({
      userId: session.userId,
      token: hashToken(newRefreshToken), // Store hashed token
      expiresAt,
      ipAddress: req.ip || req.socket.remoteAddress,
      userAgent: req.headers['user-agent'],
      lastActive: new Date(),
    });

    // Delete old session
    await session.deleteOne();

    const accessToken = generateAccessToken(newSession.userId.toString(), newSession._id.toString());

    res.status(200).json({
      accessToken,
      refreshToken: newRefreshToken, // Return raw to client
    });
  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(500).json({ error: 'Server error during token refresh' });
  }
});

/**
 * @route   POST /api/auth/logout
 * @desc    Revoke session and log out
 * @access  Public (client sends token to delete)
 */
router.post('/logout', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      res.status(400).json({ error: 'Refresh token is required' });
      return;
    }

    // Delete the session from MongoDB using the hashed token representation
    await Session.deleteOne({ token: hashToken(refreshToken) });

    res.status(200).json({ message: 'Session successfully revoked' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Server error during logout' });
  }
});

/**
 * @route   GET /api/auth/me
 * @desc    Get current user profile (Protected route, fetches sensitive info securely over HTTPS)
 * @access  Private
 */
router.get('/me', protect, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user || !req.user.userId) {
      res.status(401).json({ error: 'User context not found' });
      return;
    }

    const user = await User.findById(req.user.userId).select('-passwordHash -mfaSecret');
    if (!user) {
      res.status(404).json({ error: 'User profile not found' });
      return;
    }

    res.status(200).json(user);
  } catch (error) {
    console.error('Fetch profile error:', error);
    res.status(500).json({ error: 'Server error fetching user profile' });
  }
});

// Multer configuration for memory storage (max 5MB, images only)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!') as any);
    }
  }
});

// Multer error handling wrapper
const uploadMiddleware = (req: any, res: any, next: any) => {
  upload.single('avatar')(req, res, (err: any) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'File size too large. Maximum size allowed is 5MB.' });
      }
      return res.status(400).json({ error: err.message });
    } else if (err) {
      return res.status(400).json({ error: err.message });
    }
    next();
  });
};

/**
 * @route   POST /api/auth/forgot-password
 * @desc    Generate password reset verification code
 * @access  Public
 */
router.post('/forgot-password', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { identifier } = req.body;
    if (!identifier) {
      res.status(400).json({ error: 'Email or Phone is required' });
      return;
    }

    // Generic response message to avoid account enumeration
    const genericResponse = { message: 'If an account matches this identifier, a verification code was sent.' };

    // Search user by email or phone
    const user = await User.findOne({
      $or: [
        { email: identifier.toLowerCase() },
        { phone: identifier }
      ]
    });

    if (!user || !user.email) {
      // Return success anyway so attacker cannot enumerate usernames/emails
      res.status(200).json(genericResponse);
      return;
    }

    // Cooldown verification (fetch from SystemConfig or fallback to 60s)
    const cooldownConfig = await SystemConfig.findOne({ key: 'otpCooldownSeconds' });
    const cooldownSeconds = cooldownConfig ? Number(cooldownConfig.value) : 60;
    
    const existingOtp = await Otp.findOne({ email: user.email }).sort({ createdAt: -1 });
    if (existingOtp) {
      const secondsSinceLastOtp = Math.floor((Date.now() - existingOtp.createdAt.getTime()) / 1000);
      if (secondsSinceLastOtp < cooldownSeconds) {
        res.status(429).json({
          error: `Please wait ${cooldownSeconds - secondsSinceLastOtp} seconds before requesting another code.`
        });
        return;
      }
    }

    // Generate 6-digit numeric verification code
    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    const otpHash = crypto.createHash('sha256').update(resetCode).digest('hex');

    // Expiry duration (fetch from SystemConfig or fallback to 5m)
    const expiryConfig = await SystemConfig.findOne({ key: 'otpExpiryMinutes' });
    const expiryMinutes = expiryConfig ? Number(expiryConfig.value) : 5;
    const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);

    // Save in Otp collection
    await Otp.create({
      email: user.email,
      otpHash,
      expiresAt,
      attempts: 0,
      used: false,
    });

    // Send real email via Resend
    await sendTemplatedEmail(user.email, 'forgot_password', {
      name: user.fullName || 'User',
      otpCode: resetCode,
    });

    // Log simulated verification code on backend console for debugging/testing
    console.log(`\n=================================================`);
    console.log(`🔑 [OTP EMAIL SENT]`);
    console.log(`Sent code [ ${resetCode} ] to ${user.email}`);
    console.log(`=================================================\n`);

    res.status(200).json(genericResponse);
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ error: 'Server error during password recovery' });
  }
});

/**
 * @route   POST /api/auth/reset-password
 * @desc    Verify code and reset password
 * @access  Public
 */
router.post('/reset-password', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { identifier, code, newPassword } = req.body;
    if (!identifier || !code || !newPassword) {
      res.status(400).json({ error: 'Identifier, code, and new password are required' });
      return;
    }

    // Find user by email or phone
    const user = await User.findOne({
      $or: [
        { email: identifier.toLowerCase() },
        { phone: identifier }
      ]
    });

    if (!user || !user.email) {
      res.status(400).json({ error: 'Invalid or expired verification code' });
      return;
    }

    // Find latest active OTP for this email
    const activeOtp = await Otp.findOne({ email: user.email, used: false }).sort({ createdAt: -1 });
    if (!activeOtp) {
      res.status(400).json({ error: 'Invalid or expired verification code' });
      return;
    }

    // Check expiration
    if (activeOtp.expiresAt < new Date()) {
      res.status(400).json({ error: 'Invalid or expired verification code' });
      return;
    }

    // Check max attempts
    const maxAttemptsConfig = await SystemConfig.findOne({ key: 'otpMaxAttempts' });
    const maxAttempts = maxAttemptsConfig ? Number(maxAttemptsConfig.value) : 5;
    
    if (activeOtp.attempts >= maxAttempts) {
      activeOtp.used = true;
      await activeOtp.save();
      res.status(400).json({ error: 'Verification code has expired or exceeded max attempts' });
      return;
    }

    // Validate the OTP
    const inputHash = crypto.createHash('sha256').update(code).digest('hex');
    if (inputHash !== activeOtp.otpHash) {
      activeOtp.attempts += 1;
      await activeOtp.save();
      res.status(400).json({ error: 'Invalid or expired verification code' });
      return;
    }

    // Enforce strength checks on backend just in case client is bypassed
    if (newPassword.length < 8 || !/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword) || !/[^A-Za-z0-9]/.test(newPassword)) {
      res.status(400).json({ error: 'New password does not meet strength requirements' });
      return;
    }

    // Mark OTP as used
    activeOtp.used = true;
    await activeOtp.save();

    // Hash the new password with Argon2id
    const newPasswordHash = await argon2.hash(newPassword, getArgonConfig());

    user.passwordHash = newPasswordHash;
    user.resetCode = undefined;
    user.resetExpires = undefined;
    await user.save();

    // Revoke all active sessions for this user on all devices (security precaution)
    await Session.deleteMany({ userId: user._id });

    // Send password reset confirmation email
    await sendTemplatedEmail(user.email, 'password_reset', {
      name: user.fullName || 'User',
      dateTime: new Date().toUTCString(),
      ipAddress: req.ip || req.socket.remoteAddress || 'Unknown',
    });

    res.status(200).json({ message: 'Password has been reset successfully. Please log in with your new password.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Server error during password reset' });
  }
});

/**
 * @route   POST /api/auth/upload-avatar
 * @desc    Upload avatar image to Supabase Storage
 * @access  Public
 */
router.post('/upload-avatar', uploadMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'Please upload a file' });
      return;
    }

    const fileExtension = req.file.originalname.split('.').pop() || 'png';
    const filename = `avatars/${Date.now()}-${Math.random().toString(36).substring(2, 15)}.${fileExtension}`;

    // Upload to Supabase Storage using the utility helper
    const imageUrl = await uploadAvatarBuffer(
      req.file.buffer,
      filename,
      req.file.mimetype
    );

    res.status(200).json({ imageUrl });
  } catch (error: any) {
    console.error('Avatar upload error:', error);
    res.status(500).json({ error: error.message || 'Server error during avatar upload' });
  }
});

/**
 * @route   POST /api/auth/send-test-emails
 * @desc    Send test emails for the four dynamic templates to namangya.pcs@gmail.com
 * @access  Public
 */
router.post('/send-test-emails', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const testRecipient = 'namangya.pcs@gmail.com';
    const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    console.log(`✉️ Triggering Phase 6 Test Emails for ${testRecipient}...`);

    // 1. Send verify_email
    await sendTemplatedEmail(testRecipient, 'verify_email', {
      name: 'Namangya Tester',
      otpCode: '184920'
    });

    await delay(1200);

    // 2. Send forgot_password
    await sendTemplatedEmail(testRecipient, 'forgot_password', {
      name: 'Namangya Tester',
      otpCode: '857302'
    });

    await delay(1200);

    // 3. Send password_reset
    await sendTemplatedEmail(testRecipient, 'password_reset', {
      name: 'Namangya Tester',
      dateTime: new Date().toUTCString(),
      ipAddress: req.ip || req.socket.remoteAddress || '127.0.0.1'
    });

    await delay(1200);

    // 4. Send subscription
    const oneYearFromNow = new Date();
    oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1);
    await sendTemplatedEmail(testRecipient, 'subscription', {
      name: 'Namangya Tester',
      expiryDate: oneYearFromNow.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    });

    console.log(`✅ Sent all 4 test templates to ${testRecipient}`);

    res.status(200).json({
      message: `Successfully sent 4 test emails (verify_email, forgot_password, password_reset, subscription) to ${testRecipient}!`
    });
  } catch (error: any) {
    console.error('Test emails sending failed:', error);
    res.status(500).json({ error: error.message || 'Failed to send test emails' });
  }
});

/**
 * @route   POST /api/auth/send-verification-otp
 * @desc    Send OTP to verify email during signup (or login)
 * @access  Public
 */
router.post('/send-verification-otp', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { email, type = 'signup' } = req.body;
    if (!email) {
      res.status(400).json({ error: 'Email is required' });
      return;
    }

    const cleanEmail = email.toLowerCase();
    
    // Check user existence based on type
    const existingUser = await User.findOne({ email: cleanEmail });
    if (type === 'signup' && existingUser) {
      res.status(400).json({ error: 'This email is already registered. Please log in.' });
      return;
    } else if (type === 'login' && !existingUser) {
      res.status(400).json({ error: 'No account found with this email. Please sign up.' });
      return;
    }

    // Cooldown check
    const cooldownConfig = await SystemConfig.findOne({ key: 'otpCooldownSeconds' });
    const cooldownSeconds = cooldownConfig ? Number(cooldownConfig.value) : 60;
    
    const existingOtp = await Otp.findOne({ email: cleanEmail }).sort({ createdAt: -1 });
    if (existingOtp) {
      const secondsSinceLastOtp = Math.floor((Date.now() - existingOtp.createdAt.getTime()) / 1000);
      if (secondsSinceLastOtp < cooldownSeconds) {
        res.status(429).json({
          error: `Please wait ${cooldownSeconds - secondsSinceLastOtp} seconds before requesting another code.`
        });
        return;
      }
    }

    // Generate code
    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    const otpHash = crypto.createHash('sha256').update(resetCode).digest('hex');

    const expiryConfig = await SystemConfig.findOne({ key: 'otpExpiryMinutes' });
    const expiryMinutes = expiryConfig ? Number(expiryConfig.value) : 5;
    const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);

    await Otp.create({
      email: cleanEmail,
      otpHash,
      expiresAt,
      attempts: 0,
      used: false,
    });

    // Send email
    await sendTemplatedEmail(cleanEmail, 'verify_email', {
      name: existingUser?.fullName || 'User',
      otpCode: resetCode,
    });
    
    console.log(`\n=================================================`);
    console.log(`🔑 [OTP EMAIL SENT - ${type.toUpperCase()}]`);
    console.log(`Sent code [ ${resetCode} ] to ${cleanEmail}`);
    console.log(`=================================================\n`);

    res.status(200).json({ message: 'Verification code sent successfully.' });
  } catch (error) {
    console.error('Send verification OTP error:', error);
    res.status(500).json({ error: 'Server error while sending OTP' });
  }
});

/**
 * @route   POST /api/auth/verify-signup-otp
 * @desc    Verify OTP during signup and return a short-lived verificationToken
 * @access  Public
 */
router.post('/verify-signup-otp', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { email, code } = req.body;
    if (!email || !code) {
      res.status(400).json({ error: 'Email and code are required' });
      return;
    }

    const cleanEmail = email.toLowerCase();
    
    const activeOtp = await Otp.findOne({ email: cleanEmail, used: false }).sort({ createdAt: -1 });
    if (!activeOtp) {
      res.status(400).json({ error: 'Invalid or expired verification code' });
      return;
    }

    if (activeOtp.expiresAt < new Date()) {
      res.status(400).json({ error: 'Verification code has expired' });
      return;
    }

    const maxAttemptsConfig = await SystemConfig.findOne({ key: 'otpMaxAttempts' });
    const maxAttempts = maxAttemptsConfig ? Number(maxAttemptsConfig.value) : 5;
    
    if (activeOtp.attempts >= maxAttempts) {
      activeOtp.used = true;
      await activeOtp.save();
      res.status(400).json({ error: 'Verification code has exceeded max attempts' });
      return;
    }

    const inputHash = crypto.createHash('sha256').update(code).digest('hex');
    if (inputHash !== activeOtp.otpHash) {
      activeOtp.attempts += 1;
      await activeOtp.save();
      res.status(400).json({ error: 'Invalid verification code' });
      return;
    }

    activeOtp.used = true;
    await activeOtp.save();

    // Generate a verification token (JWT) valid for 30 minutes
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('JWT_SECRET is not configured');
    
    const verificationToken = jwt.sign(
      { email: cleanEmail, verifiedAt: new Date().toISOString() },
      secret,
      { expiresIn: '30m' }
    );

    res.status(200).json({ 
      message: 'Email verified successfully',
      verificationToken
    });
  } catch (error) {
    console.error('Verify signup OTP error:', error);
    res.status(500).json({ error: 'Server error during OTP verification' });
  }
});

export default router;
