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
  Modal,
  Pressable,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../../theme/theme';
import { Button } from '../../components/Button';
import LogoSVG from '../assets/images/namangya_logo.svg';
import { useAuth } from '../context/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { apiClient } from '../api/client';

const ASPIRING_OPTIONS = ['UPSC CSE', 'UPPSC', 'MPPSC', 'BPSC', 'Other State PCS'];

const MOCK_AVATARS = [
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&h=150&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&h=150&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&h=150&q=80',
];

export const SignupScreen = ({ navigation }: any) => {
  const [fullName, setFullName] = useState('');
  const [identifierType, setIdentifierType] = useState<'email' | 'username'>('email');
  const [identifier, setIdentifier] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isConfirmPasswordVisible, setIsConfirmPasswordVisible] = useState(false);
  const [profilePicUri, setProfilePicUri] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSuccessModalVisible, setIsSuccessModalVisible] = useState(false);
  const [registeredUser, setRegisteredUser] = useState<any>(null);
  
  // OTP Verification States
  const [optionalEmail, setOptionalEmail] = useState('');
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  
  const [aspiringFor, setAspiringFor] = useState('Select Exam');
  const [isDropdownVisible, setIsDropdownVisible] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { signup, completeSignup, loginWithGoogle, isLoading } = useAuth();

  const getPasswordCriteria = (pass: string) => {
    return {
      hasLength: pass.length >= 8,
      hasUpper: /[A-Z]/.test(pass),
      hasNumber: /[0-9]/.test(pass),
      hasSpecial: /[^A-Za-z0-9]/.test(pass),
    };
  };

  const getPasswordStrength = () => {
    const criteria = getPasswordCriteria(password);
    const score = Object.values(criteria).filter(Boolean).length;
    if (score === 0) return { label: '', color: '#E5E7EB', width: '0%' };
    if (score <= 2) return { label: 'Weak', color: '#EF4444', width: '33%' };
    if (score === 3) return { label: 'Medium', color: '#F59E0B', width: '66%' };
    return { label: 'Strong', color: '#10B981', width: '100%' };
  };

  const criteria = getPasswordCriteria(password);
  const strength = getPasswordStrength();

  const handleProfilePicPress = async () => {
    if (isUploading) return;

    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert('Permission Denied', 'Permission to access your camera roll is required to upload a profile picture.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (result.canceled) {
        return;
      }

      if (result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setIsUploading(true);

        const localUri = asset.uri;
        const filename = localUri.split('/').pop() || 'avatar.png';
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : 'image/png';

        const formData = new FormData();
        formData.append('avatar', {
          uri: localUri,
          name: filename,
          type,
        } as any);

        const response = await apiClient.post('/api/auth/upload-avatar', formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });

        if (response.data && response.data.imageUrl) {
          setProfilePicUri(response.data.imageUrl);
        } else {
          throw new Error('No image URL returned from server');
        }
      }
    } catch (error: any) {
      console.error('Image selection or upload failed:', error);
      const errMsg = error.response?.data?.error || error.message || 'Image upload failed. Please try again.';
      Alert.alert('Upload Failed', errMsg);
    } finally {
      setIsUploading(false);
    }
  };

  const getUserInitials = (name: string) => {
    if (!name.trim()) return '??';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + (parts[parts.length - 1][0] || '')).toUpperCase();
  };

  const handleSignup = async () => {
    if (!fullName.trim()) {
      setErrorMsg('Full Name is required');
      return;
    }
    if (!identifier.trim()) {
      setErrorMsg(`${identifierType === 'email' ? 'Email' : 'Username'} is required`);
      return;
    }
    
    // Password strength verification
    const score = Object.values(criteria).filter(Boolean).length;
    if (score < 4) {
      setErrorMsg('Password does not meet the strength requirements.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    if (aspiringFor === 'Select Exam') {
      setErrorMsg('Please select your target exam');
      return;
    }

    const activeEmail = identifierType === 'email' ? identifier.trim() : optionalEmail.trim();

    if (activeEmail && !isEmailVerified) {
      setErrorMsg('Please verify your email before creating an account.');
      return;
    }

    setErrorMsg(null);
    
    // Construct signup payload
    const signupData: any = {
      fullName,
      password,
      aspiringFor,
    };

    if (identifierType === 'email') {
      signupData.email = identifier.trim().toLowerCase();
    } else {
      signupData.username = identifier.trim();
      if (optionalEmail.trim()) {
        signupData.email = optionalEmail.trim().toLowerCase();
      }
    }

    if (activeEmail && verificationToken) {
      signupData.verificationToken = verificationToken;
    }

    if (phone.trim()) {
      signupData.phone = phone.trim();
    }

    if (profilePicUri) {
      signupData.profilePictureUrl = profilePicUri;
    }

    try {
      const profile = await signup(signupData);
      setRegisteredUser(profile);
      setIsSuccessModalVisible(true);
    } catch (err: any) {
      setErrorMsg(err.message || 'Signup failed');
    }
  };

  const handleGoogleSignup = () => {
    if (aspiringFor === 'Select Exam') {
      Alert.alert('Required Info Missing', 'Please select your target exam from the dropdown before continuing with Google.');
      return;
    }

    Alert.alert(
      'Google Signup Integration',
      `Google registration will proceed with selected target: ${aspiringFor}. Setting up native mock session...`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Proceed (Mock)', 
          onPress: async () => {
            try {
              setErrorMsg(null);
              await loginWithGoogle('mock_google_id_token', aspiringFor);
            } catch (err: any) {
              setErrorMsg(err.message || 'Google registration failed');
            }
          } 
        }
      ]
    );
  };

  const activeEmail = identifierType === 'email' ? identifier : optionalEmail;
  const isFormLocked = (identifierType === 'email' && !isEmailVerified) || (identifierType === 'username' && optionalEmail.trim().length > 0 && !isEmailVerified);

  const handleSendOtp = async () => {
    if (!activeEmail || !activeEmail.includes('@')) {
      setErrorMsg('Please enter a valid email address first.');
      return;
    }
    setErrorMsg(null);
    try {
      await apiClient.post('/api/auth/send-verification-otp', { email: activeEmail, type: 'signup' });
      setIsOtpSent(true);
      Alert.alert('Success', 'Verification code sent to your email.');
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error || 'Failed to send verification code');
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpCode || otpCode.length < 6) {
      setErrorMsg('Please enter the 6-digit verification code.');
      return;
    }
    setErrorMsg(null);
    try {
      const response = await apiClient.post('/api/auth/verify-signup-otp', { email: activeEmail, code: otpCode });
      setIsEmailVerified(true);
      setVerificationToken(response.data.verificationToken);
      setIsOtpSent(false);
      Alert.alert('Verified', 'Your email has been verified!');
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error || 'Failed to verify OTP');
    }
  };

  const resetVerification = () => {
    setIsEmailVerified(false);
    setIsOtpSent(false);
    setOtpCode('');
    setVerificationToken(null);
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
            <Text style={styles.welcomeText}>Create Account</Text>
            
            {/* Privacy/Data Collection Message */}
            <View style={styles.infoBanner}>
              <Text style={styles.infoBannerText}>
                Collecting this personal information will only be beneficial for you in the long run for personalized suggestions and guidance.
              </Text>
            </View>
          </View>

          {/* Form */}
          <View style={styles.formContainer}>
            {errorMsg && (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            )}
            
            {/* Profile Picture Selector */}
            <View style={styles.profilePicContainer}>
              <TouchableOpacity 
                onPress={handleProfilePicPress} 
                activeOpacity={0.8} 
                style={styles.profilePicButton}
                disabled={isUploading}
              >
                {isUploading ? (
                  <View style={[styles.profilePicPlaceholder, { backgroundColor: '#ECEFF1', borderColor: theme.colors.primary }]}>
                    <ActivityIndicator size="small" color={theme.colors.primary} />
                  </View>
                ) : profilePicUri ? (
                  <Image source={{ uri: profilePicUri }} style={styles.profilePic} />
                ) : (
                  <View style={styles.profilePicPlaceholder}>
                    <Text style={styles.profilePicPlaceholderText}>
                      {getUserInitials(fullName)}
                    </Text>
                  </View>
                )}
                <View style={styles.cameraBadge}>
                  <Ionicons name="camera" size={16} color="#FFF" />
                </View>
              </TouchableOpacity>
              <Text style={styles.profilePicLabel}>
                {isUploading ? 'Uploading image...' : 'Profile Photo (Optional)'}
              </Text>
            </View>

            <Text style={styles.label}>Full Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your full name"
              placeholderTextColor={theme.colors.textSecondary}
              value={fullName}
              onChangeText={setFullName}
              editable={!isLoading}
            />

            {/* Identifier Type Toggle */}
            <View style={styles.toggleContainer}>
              <TouchableOpacity 
                style={[styles.toggleButton, identifierType === 'email' && styles.toggleButtonActive]}
                onPress={() => { if (!isLoading) { setIdentifierType('email'); setIdentifier(''); resetVerification(); } }}
              >
                <Text style={[styles.toggleText, identifierType === 'email' && styles.toggleTextActive]}>Email</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.toggleButton, identifierType === 'username' && styles.toggleButtonActive]}
                onPress={() => { if (!isLoading) { setIdentifierType('username'); setIdentifier(''); setOptionalEmail(''); resetVerification(); } }}
              >
                <Text style={[styles.toggleText, identifierType === 'username' && styles.toggleTextActive]}>Username</Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={[styles.input, isEmailVerified && identifierType === 'email' && styles.inputVerified]}
              placeholder={identifierType === 'email' ? "Enter your email" : "Choose a username"}
              placeholderTextColor={theme.colors.textSecondary}
              value={identifier}
              onChangeText={(text) => {
                setIdentifier(text);
                if (identifierType === 'email') resetVerification();
              }}
              autoCapitalize="none"
              keyboardType={identifierType === 'email' ? "email-address" : "default"}
              editable={!isLoading && !(identifierType === 'email' && isEmailVerified)}
            />

            {identifierType === 'username' && (
              <>
                <Text style={styles.label}>Email (Optional)</Text>
                <TextInput
                  style={[styles.input, isEmailVerified && styles.inputVerified]}
                  placeholder="Enter your email"
                  placeholderTextColor={theme.colors.textSecondary}
                  value={optionalEmail}
                  onChangeText={(text) => {
                    setOptionalEmail(text);
                    resetVerification();
                  }}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  editable={!isLoading && !isEmailVerified}
                />
              </>
            )}

            {/* Email Verification Section */}
            {activeEmail.length > 0 && !isEmailVerified && (
              <View style={styles.verificationContainer}>
                {!isOtpSent ? (
                  <Button
                    title="Verify Email"
                    onPress={handleSendOtp}
                    style={{ marginBottom: theme.spacing.md }}
                    disabled={isLoading}
                  />
                ) : (
                  <View style={styles.otpContainer}>
                    <TextInput
                      style={[styles.input, { flex: 1, marginBottom: 0, marginRight: theme.spacing.sm }]}
                      placeholder="6-digit code"
                      placeholderTextColor={theme.colors.textSecondary}
                      value={otpCode}
                      onChangeText={setOtpCode}
                      keyboardType="number-pad"
                      maxLength={6}
                      editable={!isLoading}
                    />
                    <Button
                      title="Confirm"
                      onPress={handleVerifyOtp}
                      style={{ paddingHorizontal: theme.spacing.md }}
                      disabled={isLoading}
                    />
                  </View>
                )}
              </View>
            )}

            {isEmailVerified && (
              <View style={styles.verifiedBadge}>
                <Ionicons name="checkmark-circle" size={20} color="#10B981" />
                <Text style={styles.verifiedText}>Email Verified</Text>
              </View>
            )}

            {/* Lock the rest of the form if email needs verification */}
            {!isFormLocked && (
              <>
                <Text style={styles.label}>Phone Number (Optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your phone number"
              placeholderTextColor={theme.colors.textSecondary}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              editable={!isLoading}
            />

            <Text style={styles.label}>Password</Text>
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Create a strong password"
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

            {/* Password strength bar */}
            {password.length > 0 && (
              <View style={styles.strengthBarContainer}>
                <View style={styles.strengthBarBackground}>
                  <View style={[styles.strengthBarFill, { backgroundColor: strength.color, width: strength.width as any }]} />
                </View>
                <Text style={[styles.strengthLabel, { color: strength.color }]}>{strength.label}</Text>
              </View>
            )}

            {/* Password checklist rules */}
            {password.length > 0 && (
              <View style={styles.checklistContainer}>
                <View style={styles.checkRow}>
                  <Ionicons 
                    name={criteria.hasLength ? "checkmark-circle" : "close-circle"} 
                    size={16} 
                    color={criteria.hasLength ? '#10B981' : '#EF4444'} 
                  />
                  <Text style={[styles.checkText, criteria.hasLength && styles.checkTextActive]}>At least 8 characters</Text>
                </View>
                <View style={styles.checkRow}>
                  <Ionicons 
                    name={criteria.hasUpper ? "checkmark-circle" : "close-circle"} 
                    size={16} 
                    color={criteria.hasUpper ? '#10B981' : '#EF4444'} 
                  />
                  <Text style={[styles.checkText, criteria.hasUpper && styles.checkTextActive]}>At least 1 uppercase letter</Text>
                </View>
                <View style={styles.checkRow}>
                  <Ionicons 
                    name={criteria.hasNumber ? "checkmark-circle" : "close-circle"} 
                    size={16} 
                    color={criteria.hasNumber ? '#10B981' : '#EF4444'} 
                  />
                  <Text style={[styles.checkText, criteria.hasNumber && styles.checkTextActive]}>At least 1 number</Text>
                </View>
                <View style={styles.checkRow}>
                  <Ionicons 
                    name={criteria.hasSpecial ? "checkmark-circle" : "close-circle"} 
                    size={16} 
                    color={criteria.hasSpecial ? '#10B981' : '#EF4444'} 
                  />
                  <Text style={[styles.checkText, criteria.hasSpecial && styles.checkTextActive]}>At least 1 special character</Text>
                </View>
              </View>
            )}

            <Text style={[styles.label, { marginTop: theme.spacing.sm }]}>Confirm Password</Text>
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Confirm your password"
                placeholderTextColor={theme.colors.textSecondary}
                secureTextEntry={!isConfirmPasswordVisible}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                editable={!isLoading}
              />
              <TouchableOpacity onPress={() => setIsConfirmPasswordVisible(!isConfirmPasswordVisible)} style={styles.eyeIcon}>
                <Ionicons name={isConfirmPasswordVisible ? "eye-off" : "eye"} size={20} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Aspiring For</Text>
            <TouchableOpacity 
              style={styles.dropdownButton}
              onPress={() => { if (!isLoading) setIsDropdownVisible(true); }}
            >
              <Text style={[styles.dropdownButtonText, aspiringFor === 'Select Exam' && { color: theme.colors.textSecondary }]}>
                {aspiringFor}
              </Text>
            </TouchableOpacity>

            <Button
              title={isLoading ? 'Creating account...' : 'Create Account'}
              onPress={handleSignup}
              style={styles.signupButton}
              disabled={isLoading}
            />

            <View style={styles.dividerContainer}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>OR</Text>
              <View style={styles.dividerLine} />
            </View>

            <Button
              title="Continue with Google"
              variant="outline"
              onPress={handleGoogleSignup}
              style={styles.googleButton}
              disabled={isLoading}
            />
              </>
            )}
          </View>

          {/* Footer Navigation */}
          <View style={styles.footerContainer}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
              <Text style={styles.footerLink}>Login</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Congratulatory / Success Modal */}
      <Modal visible={isSuccessModalVisible} transparent animationType="fade">
        <View style={styles.successModalOverlay}>
          <View style={styles.successModalContent}>
            {/* Confetti simulation */}
            <View style={styles.confettiContainer}>
              <Text style={[styles.confettiEmoji, { top: -20, left: 10 }]}>🎉</Text>
              <Text style={[styles.confettiEmoji, { top: 0, right: 20 }]}>✨</Text>
              <Text style={[styles.confettiEmoji, { bottom: 20, left: 30 }]}>🥳</Text>
              <Text style={[styles.confettiEmoji, { top: 40, left: -10 }]}>🎁</Text>
              <Text style={[styles.confettiEmoji, { bottom: -10, right: 10 }]}>⚡</Text>
            </View>

            <View style={styles.successIconContainer}>
              {profilePicUri ? (
                <Image source={{ uri: profilePicUri }} style={styles.successProfilePic} />
              ) : (
                <View style={styles.successInitialsContainer}>
                  <Text style={styles.successInitialsText}>
                    {getUserInitials(fullName)}
                  </Text>
                </View>
              )}
              <View style={styles.successCheckBadge}>
                <Ionicons name="checkmark" size={16} color="#FFF" />
              </View>
            </View>

            <Text style={styles.successTitle}>Congratulations!</Text>
            <Text style={styles.successSubtitle}>Welcome to Namangya, {fullName}!</Text>
            <Text style={styles.successDescription}>
              Your account has been successfully created. We are excited to support you on your preparation journey for {aspiringFor}.
            </Text>

            <Button
              title="Continue to Landing Page"
              onPress={() => {
                setIsSuccessModalVisible(false);
                if (registeredUser) {
                  completeSignup(registeredUser);
                }
              }}
              style={styles.successButton}
            />
          </View>
        </View>
      </Modal>

      {/* Aspiring For Dropdown Modal */}
      <Modal visible={isDropdownVisible} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setIsDropdownVisible(false)}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Exam</Text>
            {ASPIRING_OPTIONS.map((option) => (
              <TouchableOpacity
                key={option}
                style={styles.modalOption}
                onPress={() => {
                  setAspiringFor(option);
                  setIsDropdownVisible(false);
                }}
              >
                <Text style={styles.modalOptionText}>{option}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>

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
    marginBottom: theme.spacing.xl,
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
    marginBottom: theme.spacing.md,
  },
  infoBanner: {
    backgroundColor: '#FFF3E0', // Light orange warning/info color
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.sm,
    borderLeftWidth: 4,
    borderLeftColor: theme.colors.primary,
  },
  infoBannerText: {
    fontSize: theme.typography.sizes.sm,
    color: theme.colors.textSecondary,
    lineHeight: 20,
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
    marginBottom: theme.spacing.md,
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
  toggleContainer: {
    flexDirection: 'row',
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    padding: 4,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: theme.spacing.sm,
    alignItems: 'center',
    borderRadius: theme.borderRadius.sm,
  },
  toggleButtonActive: {
    backgroundColor: theme.colors.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  toggleText: {
    fontSize: theme.typography.sizes.sm,
    color: theme.colors.textSecondary,
    fontWeight: theme.typography.weights.medium,
  },
  toggleTextActive: {
    color: theme.colors.textPrimary,
    fontWeight: theme.typography.weights.bold,
  },
  dropdownButton: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    marginBottom: theme.spacing.xl, // More margin before the button
  },
  dropdownButtonText: {
    fontSize: theme.typography.sizes.md,
    color: theme.colors.textPrimary,
  },
  signupButton: {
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
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.lg,
    width: '80%',
    maxWidth: 340,
  },
  modalTitle: {
    fontSize: theme.typography.sizes.lg,
    fontWeight: theme.typography.weights.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.md,
    textAlign: 'center',
  },
  modalOption: {
    paddingVertical: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  modalOptionText: {
    fontSize: theme.typography.sizes.md,
    color: theme.colors.textPrimary,
    textAlign: 'center',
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
  verificationContainer: {
    marginBottom: theme.spacing.md,
  },
  otpContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D1FAE5', // Light green
    padding: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.md,
  },
  verifiedText: {
    color: '#065F46', // Dark green
    fontWeight: 'bold',
    marginLeft: theme.spacing.sm,
  },
  inputVerified: {
    borderColor: '#10B981',
    backgroundColor: '#F0FDF4',
  },
  // Profile Picture Styles
  profilePicContainer: {
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  profilePicButton: {
    position: 'relative',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: theme.colors.surface,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  profilePic: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  profilePicPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#FFE0B2',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: theme.colors.primary,
  },
  profilePicPlaceholderText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: theme.colors.primary,
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: theme.colors.primary,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFF',
  },
  profilePicLabel: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    fontWeight: 'bold',
  },
  // Password Strength Styles
  strengthBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: -theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  strengthBarBackground: {
    flex: 1,
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    overflow: 'hidden',
    marginRight: theme.spacing.sm,
  },
  strengthBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  strengthLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    width: 50,
    textAlign: 'right',
  },
  checklistContainer: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  checkText: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginLeft: theme.spacing.xs,
  },
  checkTextActive: {
    color: theme.colors.textPrimary,
  },
  // Success Modal Styles
  successModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.lg,
  },
  successModalContent: {
    width: '90%',
    maxWidth: 380,
    backgroundColor: '#FFF',
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.xl,
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  confettiContainer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    pointerEvents: 'none',
  },
  confettiEmoji: {
    position: 'absolute',
    fontSize: 24,
  },
  successIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    position: 'relative',
    marginBottom: theme.spacing.md,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },
  successProfilePic: {
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  successInitialsContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#4CAF50',
  },
  successInitialsText: {
    fontSize: 38,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  successCheckBadge: {
    position: 'absolute',
    bottom: 5,
    right: 5,
    backgroundColor: '#4CAF50',
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFF',
  },
  successTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.xs,
    textAlign: 'center',
  },
  successSubtitle: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.colors.primary,
    marginBottom: theme.spacing.md,
    textAlign: 'center',
  },
  successDescription: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: theme.spacing.lg,
    paddingHorizontal: theme.spacing.xs,
  },
  successButton: {
    width: '100%',
  },
});
