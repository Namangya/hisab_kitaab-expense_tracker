import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../../theme/theme';
import { Button } from '../../components/Button';
import LogoSVG from '../assets/images/namangya_logo.svg';
import { useAuth } from '../context/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '../api/client';

export const LoginScreen = ({ navigation }: any) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  // OTP State
  const [isOtpMode, setIsOtpMode] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [isOtpSent, setIsOtpSent] = useState(false);
  
  const { login, loginWithOtp, loginWithGoogle, isLoading } = useAuth();
  
  const isEmail = identifier.includes('@');

  const handleLogin = async () => {
    if (isOtpMode) {
      if (!identifier || !otpCode) {
        setErrorMsg('Please enter your email and verification code');
        return;
      }
      setErrorMsg(null);
      try {
        await loginWithOtp(identifier, otpCode);
      } catch (err: any) {
        setErrorMsg(err.message || 'Login failed');
      }
      return;
    }

    if (!identifier || !password) {
      setErrorMsg('Please enter both email/username and password');
      return;
    }

    setErrorMsg(null);
    try {
      await login(identifier, password);
      // Success: AuthState changes, causing app redirect automatically
    } catch (err: any) {
      setErrorMsg(err.message || 'Login failed');
    }
  };

  const handleSendOtp = async () => {
    if (!identifier || !isEmail) {
      setErrorMsg('Please enter a valid email address');
      return;
    }
    setErrorMsg(null);
    try {
      await apiClient.post('/api/auth/send-verification-otp', { email: identifier, type: 'login' });
      setIsOtpSent(true);
      Alert.alert('Success', 'Verification code sent to your email.');
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error || 'Failed to send verification code');
    }
  };

  const handleGoogleLogin = async () => {
    Alert.alert(
      'Google Login Integration',
      'Google authentication will proceed with client credentials configured. Setting up native mock session...',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Proceed (Mock)', 
          onPress: async () => {
            try {
              setErrorMsg(null);
              // Sending mock ID token to verify backend handler is working
              await loginWithGoogle('mock_google_id_token', 'UPSC CSE');
            } catch (err: any) {
              setErrorMsg(err.message || 'Google authentication failed');
            }
          } 
        }
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView 
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
          {/* Header/Logo */}
          <View style={styles.headerContainer}>
            <TouchableOpacity onPress={() => navigation.navigate('Landing')} activeOpacity={0.7}>
              <LogoSVG width={80} height={80} style={styles.logoImage} />
            </TouchableOpacity>
            <Text style={styles.welcomeText}>Welcome Back</Text>
            <Text style={styles.subText}>Login to continue your preparation journey.</Text>
          </View>

          {/* Form */}
          <View style={styles.formContainer}>
            {errorMsg && (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            )}

            <Text style={styles.label}>Email or Username</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter email or username"
              placeholderTextColor={theme.colors.textSecondary}
              value={identifier}
              onChangeText={(text) => {
                setIdentifier(text);
                setIsOtpSent(false); // Reset OTP state if email changes
              }}
              autoCapitalize="none"
              editable={!isLoading && !isOtpSent}
            />

            {!isOtpMode ? (
              <>
                <Text style={styles.label}>Password</Text>
                <View style={styles.passwordContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Enter your password"
                    placeholderTextColor={theme.colors.textSecondary}
                    secureTextEntry={!isPasswordVisible}
                    value={password}
                    onChangeText={setPassword}
                    editable={!isLoading}
                  />
                  <TouchableOpacity onPress={() => setIsPasswordVisible(!isPasswordVisible)} style={styles.eyeIcon}>
                    <Ionicons name={isPasswordVisible ? "eye-off" : "eye"} size={20} color={theme.colors.textSecondary} />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity 
                  style={styles.forgotPassword}
                  onPress={() => navigation.navigate('ForgotPassword')}
                >
                  <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
                </TouchableOpacity>

                <Button
                  title={isLoading ? 'Logging in...' : 'Login with Password'}
                  onPress={handleLogin}
                  style={styles.loginButton}
                  disabled={isLoading}
                />
                
                {isEmail && (
                  <Button
                    title="Login with OTP"
                    variant="outline"
                    onPress={() => setIsOtpMode(true)}
                    style={styles.loginButton}
                    disabled={isLoading}
                  />
                )}
              </>
            ) : (
              <>
                {!isOtpSent ? (
                  <>
                    <Button
                      title="Send Verification Code"
                      onPress={handleSendOtp}
                      style={styles.loginButton}
                      disabled={isLoading}
                    />
                    <Button
                      title="Back to Password Login"
                      variant="outline"
                      onPress={() => setIsOtpMode(false)}
                      style={styles.loginButton}
                      disabled={isLoading}
                    />
                  </>
                ) : (
                  <>
                    <Text style={styles.label}>Verification Code</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Enter 6-digit code"
                      placeholderTextColor={theme.colors.textSecondary}
                      value={otpCode}
                      onChangeText={setOtpCode}
                      keyboardType="number-pad"
                      maxLength={6}
                      editable={!isLoading}
                    />
                    
                    <Button
                      title={isLoading ? 'Verifying...' : 'Verify & Login'}
                      onPress={handleLogin}
                      style={styles.loginButton}
                      disabled={isLoading}
                    />
                    
                    <TouchableOpacity 
                      style={styles.forgotPassword}
                      onPress={() => {
                        setIsOtpSent(false);
                        setIsOtpMode(false);
                      }}
                    >
                      <Text style={styles.forgotPasswordText}>Cancel</Text>
                    </TouchableOpacity>
                  </>
                )}
              </>
            )}

            <View style={styles.dividerContainer}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>OR</Text>
              <View style={styles.dividerLine} />
            </View>

            <Button
              title="Continue with Google"
              variant="outline"
              onPress={handleGoogleLogin}
              style={styles.googleButton}
              disabled={isLoading}
            />
          </View>

          {/* Footer Navigation */}
          <View style={styles.footerContainer}>
            <Text style={styles.footerText}>Don't have an account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Signup')}>
              <Text style={styles.footerLink}>Sign Up</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.xl,
    paddingBottom: theme.spacing.xxl,
  },
  headerContainer: {
    alignItems: 'center',
    marginBottom: theme.spacing.xxl,
  },
  logoImage: {
    width: 80,
    height: 80,
    marginBottom: theme.spacing.md,
  },
  welcomeText: {
    fontSize: theme.typography.sizes.xl,
    fontWeight: theme.typography.weights.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.xs,
  },
  subText: {
    fontSize: theme.typography.sizes.md,
    color: theme.colors.textSecondary,
    textAlign: 'center',
  },
  formContainer: {
    width: '100%',
  },
  label: {
    fontSize: theme.typography.sizes.sm,
    fontWeight: theme.typography.weights.medium,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.xs,
  },
  input: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    fontSize: theme.typography.sizes.md,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.md,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.xs,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    fontSize: theme.typography.sizes.md,
    color: theme.colors.textPrimary,
  },
  eyeIcon: {
    padding: theme.spacing.md,
  },
  forgotPassword: {
    alignSelf: 'flex-end',
    marginBottom: theme.spacing.xl,
  },
  forgotPasswordText: {
    fontSize: theme.typography.sizes.sm,
    color: theme.colors.primary,
    fontWeight: theme.typography.weights.medium,
  },
  loginButton: {
    width: '100%',
    marginBottom: theme.spacing.lg,
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: theme.colors.border,
  },
  dividerText: {
    paddingHorizontal: theme.spacing.md,
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.sm,
  },
  googleButton: {
    width: '100%',
    marginBottom: theme.spacing.xxl,
  },
  footerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 'auto',
  },
  footerText: {
    fontSize: theme.typography.sizes.md,
    color: theme.colors.textSecondary,
  },
  footerLink: {
    fontSize: theme.typography.sizes.md,
    color: theme.colors.primary,
    fontWeight: theme.typography.weights.bold,
  },
  errorContainer: {
    backgroundColor: '#FEE2E2',
    borderColor: '#EF4444',
    borderWidth: 1,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  errorText: {
    color: '#DC2626',
    fontSize: theme.typography.sizes.sm,
    fontWeight: theme.typography.weights.medium,
    textAlign: 'center',
  },
});
