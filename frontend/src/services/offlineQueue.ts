import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiFetch } from './api';
import type { SOSAlert } from '../types';

const QUEUE_KEY = 'safeguard_offline_sos_queue';

export interface QueuedSOSPayload {
  latitude: number;
  longitude: number;
  address: string;
  offlineQueuedAt: string;
  notes?: string;
}

export async function getQueuedSOS(): Promise<QueuedSOSPayload[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as QueuedSOSPayload[]) : [];
  } catch {
    return [];
  }
}

export async function enqueueOfflineSOS(payload: QueuedSOSPayload): Promise<number> {
  const existing = await getQueuedSOS();
  existing.push(payload);
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(existing));
  return existing.length;
}

export async function flushOfflineSOSQueue(): Promise<{ synced: number; remaining: number; lastAlert?: SOSAlert }> {
  const queue = await getQueuedSOS();
  if (queue.length === 0) return { synced: 0, remaining: 0 };

  const remaining: QueuedSOSPayload[] = [];
  let synced = 0;
  let lastAlert: SOSAlert | undefined;

  for (const item of queue) {
    try {
      const res = await apiFetch<{ alert: SOSAlert }>('/api/sos/trigger', {
        method: 'POST',
        body: JSON.stringify({
          latitude: item.latitude,
          longitude: item.longitude,
          address: item.address,
          triggerSource: 'offline_sync',
          offlineQueuedAt: item.offlineQueuedAt,
          notes: item.notes || 'Synced from offline retry queue',
        }),
      });
      synced += 1;
      lastAlert = res.alert;
    } catch {
      remaining.push(item);
    }
  }

  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length, lastAlert };
}
