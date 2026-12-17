import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === 'android' ? 'http://10.0.2.2:5000' : 'http://localhost:5000')
).replace(/\/$/, '');

const TOKEN_KEY = 'safeguard_mobile_jwt';
const REFRESH_KEY = 'safeguard_mobile_refresh';

async function readSecret(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return await AsyncStorage.getItem(key);
    return await SecureStore.getItemAsync(key);
  } catch {
    return await AsyncStorage.getItem(key);
  }
}

async function writeSecret(key: string, value: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      await AsyncStorage.setItem(key, value);
      return;
    }
    await SecureStore.setItemAsync(key, value);
  } catch {
    await AsyncStorage.setItem(key, value);
  }
}

async function deleteSecret(key: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      await AsyncStorage.removeItem(key);
      return;
    }
    await SecureStore.deleteItemAsync(key);
  } catch {
    await AsyncStorage.removeItem(key);
  }
}

export const getAuthToken = () => readSecret(TOKEN_KEY);
export const getRefreshToken = () => readSecret(REFRESH_KEY);

export async function saveTokenPair(token: string, refreshToken?: string): Promise<void> {
  await writeSecret(TOKEN_KEY, token);
  if (refreshToken) {
    await writeSecret(REFRESH_KEY, refreshToken);
  }
}

export async function removeAuthTokens(): Promise<void> {
  await Promise.all([deleteSecret(TOKEN_KEY), deleteSecret(REFRESH_KEY)]);
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const rt = await getRefreshToken();
      if (!rt) return null;
      const res = await fetch(`${API_URL}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: rt }),
      });
      if (!res.ok) {
        await removeAuthTokens();
        return null;
      }
      const data = (await res.json()) as { token?: string; refreshToken?: string };
      if (data.token) {
        await saveTokenPair(data.token, data.refreshToken);
        return data.token;
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const execute = async (overrideToken?: string | null) => {
    const token = overrideToken ?? (await getAuthToken());
    const headers: Record<string, string> = {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers as Record<string, string> | undefined),
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(`${API_URL}${path}`, { ...options, headers });
  };

  let res = await execute();
  if (res.status === 401 && !path.includes('/auth/')) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      res = await execute(nextToken);
    }
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function wakeBackendHub(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/health`);
    return res.ok;
  } catch {
    return false;
  }
}
