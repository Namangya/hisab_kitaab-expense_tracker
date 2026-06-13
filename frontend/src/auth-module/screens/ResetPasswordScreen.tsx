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
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../../theme/theme';
import { useAuth } from '../context/AuthContext';
import { Button } from '../../components/Button';
import { Ionicons } from '@expo/vector-icons';

export const ResetPasswordScreen = ({ route, navigation }: any) => {
  const { identifier } = route.params || { identifier: '' };
  const { resetPassword, isLoading } = useAuth();

  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Password strength validation helper
  const getPasswordCriteria = (pass: string) => {
    return {
      hasLength: pass.length >= 8,
      hasUpper: /[A-Z]/.test(pass),
      hasNumber: /[0-9]/.test(pass),
      hasSpecial: /[^A-Za-z0-9]/.test(pass),
    };
  };

  const getPasswordStrength = () => {
    const criteria = getPasswordCriteria(newPassword);
    const score = Object.values(criteria).filter(Boolean).length;
    if (score === 0) return { label: '', color: '#E5E7EB', width: '0%' };
    if (score <= 2) return { label: 'Weak', color: '#EF4444', width: '33%' };
    if (score === 3) return { label: 'Medium', color: '#F59E0B', width: '66%' };
    return { label: 'Strong', color: '#10B981', width: '100%' };
  };

  const strength = getPasswordStrength();
  const criteria = getPasswordCriteria(newPassword);

  const handleReset = async () => {
    if (!code.trim() || code.trim().length !== 6) {
      setErrorMsg('Please enter the 6-digit verification code.');
      return;
    }

    if (!newPassword) {
      setErrorMsg('Please enter your new password.');
      return;
    }

    const score = Object.values(criteria).filter(Boolean).length;
    if (score < 4) {
      setErrorMsg('Password does not meet the strength requirements.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      await resetPassword(identifier, code.trim(), newPassword);
      setSuccessMsg('Password reset successfully!');
      
      // Navigate back to login page
      setTimeout(() => {
        navigation.navigate('Login');
      }, 2000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Verification failed. Please check the code.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
          <TouchableOpacity 
            style={styles.backButton} 
            onPress={() => navigation.goBack()}
            disabled={isLoading}
          >
            <Ionicons name="arrow-back" size={24} color={theme.colors.textPrimary} />
          </TouchableOpacity>

          <View style={styles.headerContainer}>
            <Text style={styles.title}>Reset Password</Text>
            <Text style={styles.subtitle}>
              Enter the 6-digit verification code sent to {identifier} and create your new secure password.
            </Text>
          </View>

          {/* Error Message */}
          {errorMsg && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          )}

          {/* Success Message */}
          {successMsg && (
            <View style={styles.successContainer}>
              <Text style={styles.successText}>{successMsg}</Text>
            </View>
          )}

          <View style={styles.formContainer}>
            {/* 6-Digit Code */}
            <Text style={styles.label}>6-Digit Verification Code</Text>
            <TextInput
              style={styles.codeInput}
              placeholder="000000"
              placeholderTextColor={theme.colors.textSecondary}
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              maxLength={6}
              editable={!isLoading}
            />

            {/* New Password */}
            <Text style={styles.label}>New Password</Text>
            <TextInput
              style={styles.input}
              placeholder="Minimum 8 characters"
              placeholderTextColor={theme.colors.textSecondary}
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              autoCapitalize="none"
              editable={!isLoading}
            />

            {/* Password strength bar */}
            {newPassword.length > 0 && (
              <View style={styles.strengthBarContainer}>
                <View style={styles.strengthBarBackground}>
                  <View style={[styles.strengthBarFill, { backgroundColor: strength.color, width: strength.width as any }]} />
                </View>
                <Text style={[styles.strengthLabel, { color: strength.color }]}>{strength.label}</Text>
              </View>
            )}

            {/* Password checklist rules */}
            {newPassword.length > 0 && (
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

            {/* Confirm Password */}
            <Text style={styles.label}>Confirm New Password</Text>
            <TextInput
              style={[styles.input, { marginTop: theme.spacing.sm }]}
              placeholder="Re-enter new password"
              placeholderTextColor={theme.colors.textSecondary}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              autoCapitalize="none"
              editable={!isLoading}
            />

            <Button
              title={isLoading ? 'Resetting Password...' : 'Reset Password'}
              onPress={handleReset}
              style={styles.submitButton}
              disabled={isLoading}
            />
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
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.xl,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  headerContainer: {
    alignItems: 'center',
    marginBottom: theme.spacing.xl,
  },
  title: {
    fontSize: theme.typography.sizes.xl,
    fontWeight: theme.typography.weights.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.sm,
  },
  subtitle: {
    fontSize: theme.typography.sizes.sm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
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
  codeInput: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    fontSize: 24,
    fontWeight: 'bold',
    color: theme.colors.textPrimary,
    textAlign: 'center',
    letterSpacing: 8,
    marginBottom: theme.spacing.lg,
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
  },
  strengthBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: theme.spacing.xs,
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
  submitButton: {
    width: '100%',
    marginTop: theme.spacing.lg,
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
  successContainer: {
    backgroundColor: '#DEF7EC',
    borderColor: '#31C48D',
    borderWidth: 1,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  successText: {
    color: '#03543F',
    fontSize: theme.typography.sizes.sm,
    fontWeight: theme.typography.weights.medium,
    textAlign: 'center',
  },
});
