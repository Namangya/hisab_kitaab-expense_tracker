import React, { createContext, useState, useEffect, useContext, ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import { apiClient } from '../api/client';

export interface UserProfile {
  _id: string;
  email?: string;
  username?: string;
  fullName: string;
  phone?: string;
  aspiringFor: string;
  subscriptionStatus: 'inactive' | 'active';
  profilePictureUrl?: string;
  roles?: string[];
  createdAt: string;
}

export interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialLoading: boolean;
  isGuestMode: boolean;
  setGuestMode: (value: boolean) => void;
  login: (identifier: string, password: string) => Promise<void>;
  loginWithOtp: (identifier: string, otpCode: string) => Promise<void>;
  signup: (data: {
    fullName: string;
    email?: string;
    username?: string;
    phone?: string;
    password?: string;
    aspiringFor: string;
    profilePictureUrl?: string;
  }) => Promise<UserProfile>;
  completeSignup: (profile: UserProfile) => void;
  loginWithGoogle: (idToken: string, aspiringFor?: string) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  forgotPassword: (identifier: string) => Promise<void>;
  resetPassword: (identifier: string, code: string, newPassword: string) => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isGuestMode, setGuestMode] = useState<boolean>(false);

  // Load saved session on app startup
  const checkAuth = async () => {
    try {
      const token = await SecureStore.getItemAsync('accessToken');
      if (token) {
        // Fetch user profile from Express
        const response = await apiClient.get('/api/auth/me');
        setUser(response.data);
        setIsAuthenticated(true);
      }
    } catch (error) {
      console.log('Session restore failed or expired', error);
      // Clean up invalid session if exists
      await SecureStore.deleteItemAsync('accessToken');
      await SecureStore.deleteItemAsync('refreshToken');
      setUser(null);
      setIsAuthenticated(false);
    } finally {
      setIsInitialLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  // Email/Username Login
  const login = async (identifier: string, password: string) => {
    setIsLoading(true);
    try {
      const response = await apiClient.post('/api/auth/login', {
        identifier,
        password,
      });

      const { accessToken, refreshToken } = response.data;

      // Save tokens securely on device
      await SecureStore.setItemAsync('accessToken', accessToken);
      await SecureStore.setItemAsync('refreshToken', refreshToken);

      // Fetch user profile
      const profileResponse = await apiClient.get('/api/auth/me');
      setUser(profileResponse.data);
      setIsAuthenticated(true);
    } catch (error: any) {
      const errMsg = error.response?.data?.error || 'Failed to login. Please try again.';
      throw new Error(errMsg);
    } finally {
      setIsLoading(false);
    }
  };

  // OTP Login
  const loginWithOtp = async (identifier: string, otpCode: string) => {
    setIsLoading(true);
    try {
      const response = await apiClient.post('/api/auth/login', {
        identifier,
        otpCode,
      });

      const { accessToken, refreshToken } = response.data;

      // Save tokens securely on device
      await SecureStore.setItemAsync('accessToken', accessToken);
      await SecureStore.setItemAsync('refreshToken', refreshToken);

      // Fetch user profile
      const profileResponse = await apiClient.get('/api/auth/me');
      setUser(profileResponse.data);
      setIsAuthenticated(true);
    } catch (error: any) {
      const errMsg = error.response?.data?.error || 'Failed to login with OTP. Please try again.';
      throw new Error(errMsg);
    } finally {
      setIsLoading(false);
    }
  };

  // Signup
  const signup = async (data: {
    fullName: string;
    email?: string;
    username?: string;
    phone?: string;
    password?: string;
    aspiringFor: string;
    profilePictureUrl?: string;
  }): Promise<UserProfile> => {
    setIsLoading(true);
    try {
      const response = await apiClient.post('/api/auth/signup', data);
      const { accessToken, refreshToken } = response.data;

      // Save tokens securely
      await SecureStore.setItemAsync('accessToken', accessToken);
      await SecureStore.setItemAsync('refreshToken', refreshToken);

      // Fetch user profile
      const profileResponse = await apiClient.get('/api/auth/me');
      return profileResponse.data;
    } catch (error: any) {
      const errMsg = error.response?.data?.error || 'Failed to create account.';
      throw new Error(errMsg);
    } finally {
      setIsLoading(false);
    }
  };

  // Complete Signup
  const completeSignup = (profileData: UserProfile) => {
    setUser(profileData);
    setIsAuthenticated(true);
  };

  // Google Login
  const loginWithGoogle = async (idToken: string, aspiringFor?: string) => {
    setIsLoading(true);
    try {
      const response = await apiClient.post('/api/auth/google', {
        idToken,
        aspiringFor,
      });

      const { accessToken, refreshToken } = response.data;

      // Save tokens securely
      await SecureStore.setItemAsync('accessToken', accessToken);
      await SecureStore.setItemAsync('refreshToken', refreshToken);

      // Fetch profile
      const profileResponse = await apiClient.get('/api/auth/me');
      setUser(profileResponse.data);
      setIsAuthenticated(true);
    } catch (error: any) {
      const errMsg = error.response?.data?.error || 'Google login failed.';
      throw new Error(errMsg);
    } finally {
      setIsLoading(false);
    }
  };

  // Logout
  const logout = async () => {
    setIsLoading(true);
    try {
      const refreshToken = await SecureStore.getItemAsync('refreshToken');
      if (refreshToken) {
        // Send request to revoke session on server
        await apiClient.post('/api/auth/logout', { refreshToken });
      }
    } catch (error) {
      console.warn('Logout session revocation failed on server', error);
    } finally {
      // Always clear local keys regardless of network success
      await SecureStore.deleteItemAsync('accessToken');
      await SecureStore.deleteItemAsync('refreshToken');
      setUser(null);
      setIsAuthenticated(false);
      setIsLoading(false);
    }
  };

  // Forgot Password
  const forgotPassword = async (identifier: string) => {
    setIsLoading(true);
    try {
      await apiClient.post('/api/auth/forgot-password', { identifier });
    } catch (error: any) {
      const errMsg = error.response?.data?.error || 'Failed to initiate password reset.';
      throw new Error(errMsg);
    } finally {
      setIsLoading(false);
    }
  };

  // Reset Password
  const resetPassword = async (identifier: string, code: string, newPassword: string) => {
    setIsLoading(true);
    try {
      await apiClient.post('/api/auth/reset-password', { identifier, code, newPassword });
    } catch (error: any) {
      const errMsg = error.response?.data?.error || 'Failed to reset password.';
      throw new Error(errMsg);
    } finally {
      setIsLoading(false);
    }
  };

  // Update Profile (e.g. after uploading a new profile picture)
  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (user) {
      setUser({ ...user, ...updates });
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isLoading,
        isInitialLoading,
        isGuestMode,
        setGuestMode,
        login,
        loginWithOtp,
        signup,
        completeSignup,
        loginWithGoogle,
        logout,
        checkAuth,
        forgotPassword,
        resetPassword,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
