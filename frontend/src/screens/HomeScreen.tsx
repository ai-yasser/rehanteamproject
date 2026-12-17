import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../services/api';
import { getCurrentFix } from '../services/locationService';
import { enqueueOfflineSOS, flushOfflineSOSQueue, getQueuedSOS } from '../services/offlineQueue';
import { triggerSMSFallback } from '../services/smsFallback';
import { PinModal } from '../components/PinModal';
import { COLORS } from '../theme';
import type { EmergencyContact, ExternalService, SOSAlert } from '../types';

export function HomeScreen() {
  const { user } = useAuth();
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [services, setServices] = useState<ExternalService[]>([]);
  const [activeSOS, setActiveSOS] = useState<SOSAlert | null>(null);
  const [queuedCount, setQueuedCount] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [liveSharing, setLiveSharing] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinError, setPinError] = useState('');

  const streamIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeSOSIdRef = useRef<string | null>(null);
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    activeSOSIdRef.current = activeSOS?._id || null;
  }, [activeSOS]);

  // 60fps native-driver sonar pulse around the SOS button
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 1800,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  const loadDashboard = useCallback(async () => {
    try {
      const [cRes, sRes, hRes, q] = await Promise.all([
        apiFetch<{ contacts: EmergencyContact[] }>('/api/contacts'),
        apiFetch<{ services: ExternalService[] }>('/api/community/external-services'),
        apiFetch<{ alerts: SOSAlert[] }>('/api/sos/history'),
        getQueuedSOS(),
      ]);
      setContacts(cRes.contacts);
      setServices(sRes.services);
      setQueuedCount(q.length);

      const running = hRes.alerts.find((a) => a.status === 'active' || a.status === 'acknowledged');
      setActiveSOS(running || null);

      if (q.length > 0) {
        const synced = await flushOfflineSOSQueue();
        if (synced.synced > 0) {
          setStatusMessage(`Synced ${synced.synced} offline SOS payload(s) to Safety Command.`);
          setQueuedCount(synced.remaining);
          if (synced.lastAlert) setActiveSOS(synced.lastAlert);
        }
      }
    } catch {
      const q = await getQueuedSOS();
      setQueuedCount(q.length);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadDashboard();
    setRefreshing(false);
  }, [loadDashboard]);

  useEffect(() => {
    if (!activeSOS) {
      if (streamIntervalRef.current) {
        clearInterval(streamIntervalRef.current);
        streamIntervalRef.current = null;
      }
      return;
    }

    streamIntervalRef.current = setInterval(async () => {
      const currentId = activeSOS._id;
      try {
        const fix = await getCurrentFix();
        if (activeSOSIdRef.current !== currentId) return;
        await apiFetch(`/api/sos/${currentId}/location`, {
          method: 'POST',
          body: JSON.stringify(fix),
        });
        if (activeSOSIdRef.current === currentId) {
          setStatusMessage(`Live GPS streamed: ${fix.latitude.toFixed(4)}, ${fix.longitude.toFixed(4)}`);
        }
      } catch {
        // Retry next interval
      }
    }, 10000);

    return () => {
      if (streamIntervalRef.current) {
        clearInterval(streamIntervalRef.current);
        streamIntervalRef.current = null;
      }
    };
  }, [activeSOS]);

  const executeSOSDispatch = useCallback(async () => {
    setCountdown(null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    const fix = await getCurrentFix();
    try {
      const res = await apiFetch<{ alert: SOSAlert; notifiedCount: number }>('/api/sos/trigger', {
        method: 'POST',
        body: JSON.stringify({
          latitude: fix.latitude,
          longitude: fix.longitude,
          address: fix.address,
          triggerSource: 'button',
        }),
      });
      setActiveSOS(res.alert);
      setStatusMessage(`SOS Broadcast Sent! (${res.notifiedCount} contact(s) & Admin Console alerted)`);
    } catch {
      const total = await enqueueOfflineSOS({
        latitude: fix.latitude,
        longitude: fix.longitude,
        address: fix.address,
        offlineQueuedAt: new Date().toISOString(),
      });
      setQueuedCount(total);
      setStatusMessage('No network: SOS queued for auto-sync & launching SMS fallback...');
      await triggerSMSFallback(contacts, fix.latitude, fix.longitude, user?.fullName || 'SafeGuard User');
    }
  }, [contacts, user?.fullName]);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      executeSOSDispatch();
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const timer = setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(timer);
  }, [countdown, executeSOSDispatch]);

  async function submitCancelRequest(pin?: string) {
    if (!activeSOS) return;
    const targetId = activeSOS._id;
    try {
      const res = await apiFetch<{ duressSilent?: boolean }>(`/api/sos/${targetId}/cancel`, {
        method: 'PATCH',
        body: JSON.stringify(pin ? { pin } : {}),
      });
      activeSOSIdRef.current = null;
      setPinModalOpen(false);
      setPinError('');
      setActiveSOS(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setStatusMessage(
        res.duressSilent
          ? 'SOS Alert cancelled. Marked as safe.'
          : 'SOS Alert cancelled. Marked as safe.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to cancel SOS';
      if (msg.toLowerCase().includes('pin')) {
        setPinError(msg);
        setPinModalOpen(true);
      } else {
        Alert.alert('Error', msg);
      }
    }
  }

  function handleCancelTap() {
    if (user?.hasSafetyPin) {
      setPinError('');
      setPinModalOpen(true);
      return;
    }
    submitCancelRequest();
  }

  async function handleShareLocation() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      const fix = await getCurrentFix();
      const res = await apiFetch<{ mapsLink: string }>('/api/locations/share', {
        method: 'POST',
        body: JSON.stringify({ ...fix, locationType: 'live_share', durationMinutes: 60 }),
      });
      setLiveSharing(true);
      setStatusMessage(`Live Location Link Active: ${res.mapsLink}`);
    } catch (err) {
      Alert.alert('Location Share Error', err instanceof Error ? err.message : 'Failed to share');
    }
  }

  async function handleManualSMS() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const fix = await getCurrentFix();
    const res = await triggerSMSFallback(
      contacts,
      fix.latitude,
      fix.longitude,
      user?.fullName || 'SafeGuard User'
    );
    setStatusMessage(res.message);
  }

  const sonarScale = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.38] });
  const sonarOpacity = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] });

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.amber} />}
    >
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greeting}>Hello, {user?.fullName || 'Stay Safe'}</Text>
          <Text style={styles.subtext}>
            {contacts.length} Emergency Contact(s) • {user?.hasSafetyPin ? 'Safety PIN Armed' : 'GPS Ready'}
          </Text>
        </View>
        {queuedCount > 0 && (
          <TouchableOpacity onPress={loadDashboard} style={styles.queueBadge}>
            <Text style={styles.queueBadgeText}>{queuedCount} Queued</Text>
          </TouchableOpacity>
        )}
      </View>

      {statusMessage ? (
        <View style={styles.statusBox}>
          <Text style={styles.statusText}>{statusMessage}</Text>
        </View>
      ) : null}

      <View style={styles.sosCard}>
        {activeSOS ? (
          <>
            <Ionicons name="radio" size={46} color={COLORS.crimson} />
            <Text style={styles.sosActiveTitle}>SOS BROADCAST ACTIVE</Text>
            <Text style={styles.sosDesc}>
              Streaming AES-256-GCM encrypted GPS coordinates every 10s to Safety Command.
            </Text>
            <TouchableOpacity style={styles.safeBtn} onPress={handleCancelTap}>
              <Text style={styles.safeBtnText}>
                {user?.hasSafetyPin ? 'ENTER PIN TO CANCEL SOS' : 'I AM SAFE — CANCEL SOS'}
              </Text>
            </TouchableOpacity>
          </>
        ) : countdown !== null ? (
          <>
            <Text style={styles.countdownNum}>{countdown}</Text>
            <Text style={styles.sosDesc}>Triggering Emergency SOS Alert...</Text>
            <View style={styles.rowGap}>
              <TouchableOpacity style={styles.cancelCountdownBtn} onPress={() => setCountdown(null)}>
                <Text style={styles.cancelCountdownText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.instantBtn} onPress={executeSOSDispatch}>
                <Text style={styles.safeBtnText}>Send Now</Text>
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <>
            <View style={styles.sonarWrap}>
              <Animated.View
                style={[
                  styles.sonarRing,
                  { transform: [{ scale: sonarScale }], opacity: sonarOpacity },
                ]}
              />
              <TouchableOpacity
                accessibilityLabel="Trigger Emergency SOS"
                style={styles.sosButton}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
                  setCountdown(3);
                }}
                onLongPress={executeSOSDispatch}
              >
                <Text style={styles.sosBtnLabel}>SOS</Text>
                <Text style={styles.sosBtnHint}>TAP (3s) OR HOLD</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.sosDesc}>
              Alerts trusted contacts & authorities with live GPS. Auto-queues + SMS fallback if offline.
            </Text>
          </>
        )}
      </View>

      <View style={styles.quickGrid}>
        <TouchableOpacity style={styles.quickCard} onPress={handleShareLocation}>
          <Ionicons name="navigate-circle" size={26} color={liveSharing ? COLORS.emerald : COLORS.sky} />
          <Text style={styles.quickTitle}>{liveSharing ? 'Sharing Active' : 'Share Live GPS'}</Text>
          <Text style={styles.quickSub}>1-Hour encrypted link</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.quickCard} onPress={handleManualSMS}>
          <Ionicons name="chatbubble-ellipses" size={26} color={COLORS.amber} />
          <Text style={styles.quickTitle}>Offline SMS Alert</Text>
          <Text style={styles.quickSub}>Send GPS via cellular</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>One-Tap Emergency Helplines</Text>
      <View style={styles.helplineGrid}>
        {services.slice(0, 4).map((svc) => (
          <TouchableOpacity
            key={svc._id}
            style={styles.helplineCard}
            onPress={() => Linking.openURL(`tel:${svc.contactNo}`)}
          >
            <View style={styles.helplineTop}>
              <Ionicons name="call" size={18} color={COLORS.emerald} />
              <Text style={styles.helplineNumber}>{svc.contactNo}</Text>
            </View>
            <Text style={styles.helplineName} numberOfLines={1}>
              {svc.name}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <PinModal
        visible={pinModalOpen}
        onClose={() => setPinModalOpen(false)}
        onSubmitPin={submitCancelRequest}
        errorText={pinError}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.slateDark },
  content: { padding: 18, paddingBottom: 32 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  greeting: { fontSize: 22, fontWeight: '800', color: COLORS.textPrimary },
  subtext: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  queueBadge: {
    backgroundColor: '#78350F',
    paddingHorizontal: 12,
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: 20,
  },
  queueBadgeText: { color: '#FDE68A', fontSize: 11, fontWeight: '700' },
  statusBox: {
    backgroundColor: COLORS.navyLight,
    borderColor: COLORS.sky,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  statusText: { color: COLORS.textPrimary, fontSize: 12 },
  sosCard: {
    backgroundColor: COLORS.navy,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
  },
  sonarWrap: { width: 190, height: 190, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  sonarRing: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: COLORS.crimson,
  },
  sosButton: {
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: COLORS.crimson,
    borderWidth: 6,
    borderColor: '#FCA5A5',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 10,
  },
  sosBtnLabel: { color: '#FFF', fontSize: 42, fontWeight: '900', letterSpacing: 2 },
  sosBtnHint: { color: '#FEE2E2', fontSize: 10, fontWeight: '700', marginTop: 4 },
  sosActiveTitle: { color: COLORS.crimson, fontSize: 20, fontWeight: '900', marginTop: 10, marginBottom: 6 },
  countdownNum: { color: COLORS.crimson, fontSize: 58, fontWeight: '900' },
  sosDesc: { color: COLORS.textSecondary, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  rowGap: { flexDirection: 'row', gap: 12, marginTop: 16 },
  cancelCountdownBtn: {
    backgroundColor: COLORS.slateDark,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 22,
    minHeight: 48,
    justifyContent: 'center',
    borderRadius: 12,
  },
  cancelCountdownText: { color: COLORS.textPrimary, fontWeight: '700' },
  instantBtn: {
    backgroundColor: COLORS.crimson,
    paddingHorizontal: 22,
    minHeight: 48,
    justifyContent: 'center',
    borderRadius: 12,
  },
  safeBtn: {
    marginTop: 16,
    backgroundColor: COLORS.emerald,
    paddingHorizontal: 24,
    minHeight: 50,
    justifyContent: 'center',
    borderRadius: 12,
  },
  safeBtnText: { color: '#FFF', fontWeight: '800', fontSize: 13 },
  quickGrid: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  quickCard: {
    flex: 1,
    minHeight: 92,
    backgroundColor: COLORS.navy,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  quickTitle: { color: COLORS.textPrimary, fontWeight: '700', fontSize: 14, marginTop: 8 },
  quickSub: { color: COLORS.textSecondary, fontSize: 11, marginTop: 2 },
  sectionTitle: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '700', marginBottom: 10 },
  helplineGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  helplineCard: {
    width: '48%',
    minHeight: 74,
    backgroundColor: COLORS.navy,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
  },
  helplineTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  helplineNumber: { color: COLORS.amber, fontWeight: '800', fontSize: 18 },
  helplineName: { color: COLORS.textPrimary, fontSize: 12, fontWeight: '600', marginTop: 6 },
});
