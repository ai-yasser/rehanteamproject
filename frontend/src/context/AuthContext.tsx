import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import {
  apiFetch,
  getAuthToken,
  getRefreshToken,
  removeAuthTokens,
  saveTokenPair,
  wakeBackendHub,
} from '../services/api';
import type { MobileUser } from '../types';

const ONBOARDING_KEY = 'safeguard_onboarding_seen_v1';

interface AuthContextValue {
  user: MobileUser | null;
  loading: boolean;
  serverAwake: boolean;
  onboardingSeen: boolean;
  biometricLocked: boolean;
  completeOnboarding: () => Promise<void>;
  unlockWithBiometrics: () => Promise<boolean>;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, phone: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<MobileUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<MobileUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [serverAwake, setServerAwake] = useState(true);
  const [onboardingSeen, setOnboardingSeen] = useState(false);
  const [biometricLocked, setBiometricLocked] = useState(false);

  const refreshUser = useCallback(async () => {
    const token = await getAuthToken();
    if (!token) {
      setUser(null);
      return null;
    }
    try {
      const res = await apiFetch<{ user: MobileUser }>('/api/auth/me');
      setUser(res.user);
      return res.user;
    } catch {
      await removeAuthTokens();
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    (async () => {
      const [seen, awake] = await Promise.all([
        AsyncStorage.getItem(ONBOARDING_KEY),
        wakeBackendHub(),
      ]);
      setOnboardingSeen(seen === '1');
      setServerAwake(awake);
      const loadedUser = await refreshUser();
      if (loadedUser?.biometricEnabled) {
        const hasHardware = await LocalAuthentication.hasHardwareAsync();
        const enrolled = await LocalAuthentication.isEnrolledAsync();
        if (hasHardware && enrolled) {
          setBiometricLocked(true);
        }
      }
      setLoading(false);
    })();
  }, [refreshUser]);

  const completeOnboarding = async () => {
    await AsyncStorage.setItem(ONBOARDING_KEY, '1');
    setOnboardingSeen(true);
  };

  const unlockWithBiometrics = async () => {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock SafeGuard Safety Profile',
      fallbackLabel: 'Use Passcode',
      cancelLabel: 'Cancel',
    });
    if (result.success) {
      setBiometricLocked(false);
      return true;
    }
    return false;
  };

  const login = async (email: string, password: string) => {
    const res = await apiFetch<{ token: string; refreshToken?: string; user: MobileUser }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password, deviceInfo: 'android-app' }),
      }
    );
    await saveTokenPair(res.token, res.refreshToken);
    setBiometricLocked(false);
    setUser(res.user);
  };

  const register = async (fullName: string, email: string, phone: string, password: string) => {
    const res = await apiFetch<{ token: string; refreshToken?: string; user: MobileUser }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify({ fullName, email, phone, password }),
      }
    );
    await saveTokenPair(res.token, res.refreshToken);
    setBiometricLocked(false);
    setUser(res.user);
  };

  const logout = async () => {
    try {
      const refreshToken = await getRefreshToken();
      await apiFetch('/api/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      // Ignore network errors on logout
    }
    await removeAuthTokens();
    setBiometricLocked(false);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        serverAwake,
        onboardingSeen,
        biometricLocked,
        completeOnboarding,
        unlockWithBiometrics,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
