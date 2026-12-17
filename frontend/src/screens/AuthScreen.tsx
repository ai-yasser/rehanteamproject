import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../services/api';
import { PasswordField } from '../components/PasswordField';
import { COLORS } from '../theme';

type AuthMode = 'login' | 'register' | 'forgot';

export function AuthScreen() {
  const { login, register, serverAwake } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState('');
  const [errorText, setErrorText] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit() {
    setErrorText('');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) {
      setErrorText('Please enter a valid email address.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        if (!password) throw new Error('Password is required.');
        await login(cleanEmail, password);
      } else if (mode === 'register') {
        if (fullName.trim().length < 2) throw new Error('Enter your full name.');
        if (phone.trim().length < 7) throw new Error('Enter a valid phone number.');
        if (password.length < 8) throw new Error('Password must be at least 8 characters.');
        await register(fullName.trim(), cleanEmail, phone.trim(), password);
      } else if (!otpSent) {
        const res = await apiFetch<{ message: string; devOtpPreview?: string }>(
          '/api/auth/forgot-password',
          { method: 'POST', body: JSON.stringify({ email: cleanEmail }) }
        );
        setOtpSent(true);
        if (res.devOtpPreview) setDevOtpHint(`Dev OTP Preview: ${res.devOtpPreview}`);
        Alert.alert('Code Sent', res.message);
      } else {
        if (otp.trim().length !== 6) throw new Error('Enter the 6-digit verification code.');
        if (password.length < 8) throw new Error('New password must be at least 8 characters.');
        const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ email: cleanEmail, otp: otp.trim(), newPassword: password }),
        });
        Alert.alert('Password Reset', res.message);
        setMode('login');
        setOtpSent(false);
        setOtp('');
        setPassword('');
        setDevOtpHint('');
      }
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  }

  function fillDevDemo() {
    setMode('login');
    setErrorText('');
    setEmail('ayesha@safeguard.pk');
    setPassword('SafeUser@2026');
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.brandBox}>
          <View style={styles.shieldCircle}>
            <Ionicons name="shield-checkmark" size={40} color={COLORS.amber} />
          </View>
          <Text style={styles.title}>SafeGuard</Text>
          <Text style={styles.subtitle}>Personal Safety & Real-Time Emergency Network</Text>
        </View>

        {!serverAwake && (
          <View style={styles.banner}>
            <Text style={styles.bannerText}>
              Waking SafeGuard Cloud Hub... Free tier cold starts take ~30 seconds.
            </Text>
          </View>
        )}

        <View style={styles.card}>
          {mode !== 'forgot' ? (
            <View style={styles.tabs}>
              <TouchableOpacity
                style={[styles.tab, mode === 'login' && styles.tabActive]}
                onPress={() => {
                  setMode('login');
                  setErrorText('');
                }}
              >
                <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>
                  Sign In
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tab, mode === 'register' && styles.tabActive]}
                onPress={() => {
                  setMode('register');
                  setErrorText('');
                }}
              >
                <Text style={[styles.tabText, mode === 'register' && styles.tabTextActive]}>
                  Create Account
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.forgotHeader}>
              <Text style={styles.forgotTitle}>Reset Password via 6-Digit OTP</Text>
              <TouchableOpacity
                onPress={() => {
                  setMode('login');
                  setOtpSent(false);
                  setErrorText('');
                }}
              >
                <Text style={styles.linkText}>Back to Sign In</Text>
              </TouchableOpacity>
            </View>
          )}

          {mode === 'register' && (
            <>
              <Text style={styles.label}>Full Name</Text>
              <TextInput
                style={styles.input}
                placeholder="Ayesha Khan"
                placeholderTextColor={COLORS.textSecondary}
                value={fullName}
                onChangeText={setFullName}
              />
              <Text style={styles.label}>Mobile Number</Text>
              <TextInput
                style={styles.input}
                placeholder="+923001234567"
                placeholderTextColor={COLORS.textSecondary}
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />
            </>
          )}

          <Text style={styles.label}>Email Address</Text>
          <TextInput
            style={styles.input}
            placeholder="you@example.com"
            placeholderTextColor={COLORS.textSecondary}
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />

          {mode === 'forgot' && otpSent && (
            <>
              <Text style={styles.label}>6-Digit Verification Code</Text>
              <TextInput
                style={styles.input}
                placeholder="123456"
                placeholderTextColor={COLORS.textSecondary}
                keyboardType="number-pad"
                maxLength={6}
                value={otp}
                onChangeText={setOtp}
              />
              {devOtpHint ? <Text style={styles.hintText}>{devOtpHint}</Text> : null}
            </>
          )}

          {(mode !== 'forgot' || otpSent) && (
            <PasswordField
              label={mode === 'forgot' ? 'New Password' : 'Password'}
              placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
              value={password}
              onChangeText={setPassword}
              showStrength={mode === 'register' || (mode === 'forgot' && otpSent)}
            />
          )}

          {errorText ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorText}</Text>
            </View>
          ) : null}

          <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} disabled={busy}>
            {busy ? (
              <ActivityIndicator color={COLORS.navy} />
            ) : (
              <Text style={styles.submitText}>
                {mode === 'login'
                  ? 'Sign In to SafeGuard'
                  : mode === 'register'
                  ? 'Create Safety Account'
                  : otpSent
                  ? 'Verify & Update Password'
                  : 'Send Reset Code'}
              </Text>
            )}
          </TouchableOpacity>

          {mode === 'login' && (
            <TouchableOpacity
              style={styles.forgotLink}
              onPress={() => {
                setMode('forgot');
                setOtpSent(false);
                setErrorText('');
              }}
            >
              <Text style={styles.linkText}>Forgot Password?</Text>
            </TouchableOpacity>
          )}

          {__DEV__ && mode === 'login' && (
            <TouchableOpacity style={styles.demoBtn} onPress={fillDevDemo}>
              <Text style={styles.demoText}>DEV: Fill Demo Student (ayesha@safeguard.pk)</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.slateDark },
  container: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  brandBox: { alignItems: 'center', marginBottom: 22 },
  shieldCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: COLORS.navyLight,
    borderWidth: 2,
    borderColor: COLORS.amber,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: { fontSize: 30, fontWeight: '800', color: COLORS.textPrimary },
  subtitle: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4, textAlign: 'center' },
  banner: { backgroundColor: '#78350F', padding: 10, borderRadius: 10, marginBottom: 14 },
  bannerText: { color: '#FDE68A', fontSize: 12, textAlign: 'center' },
  card: {
    backgroundColor: COLORS.navy,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabs: {
    flexDirection: 'row',
    marginBottom: 16,
    backgroundColor: COLORS.slateDark,
    borderRadius: 12,
    padding: 4,
  },
  tab: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 10 },
  tabActive: { backgroundColor: COLORS.navyLight },
  tabText: { color: COLORS.textSecondary, fontWeight: '600' },
  tabTextActive: { color: COLORS.amber, fontWeight: '700' },
  forgotHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  forgotTitle: { color: COLORS.textPrimary, fontWeight: '700', fontSize: 14 },
  label: { color: COLORS.textPrimary, fontSize: 12, fontWeight: '700', marginBottom: 6 },
  input: {
    backgroundColor: COLORS.slateDark,
    color: COLORS.textPrimary,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: 12,
    fontSize: 14,
  },
  hintText: { color: COLORS.emerald, fontSize: 12, marginBottom: 8, fontWeight: '700' },
  errorBox: {
    backgroundColor: 'rgba(230, 57, 70, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(230, 57, 70, 0.4)',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorText: { color: '#FCA5A5', fontSize: 12 },
  submitBtn: {
    backgroundColor: COLORS.amber,
    borderRadius: 12,
    minHeight: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  submitText: { color: COLORS.navy, fontWeight: '800', fontSize: 15 },
  forgotLink: { minHeight: 44, justifyContent: 'center', alignItems: 'center', marginTop: 6 },
  linkText: { color: COLORS.sky, fontSize: 13, fontWeight: '600' },
  demoBtn: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  demoText: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '600' },
});
