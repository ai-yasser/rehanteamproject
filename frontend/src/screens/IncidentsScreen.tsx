import React, { memo, useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../services/api';
import { getCurrentFix } from '../services/locationService';
import { SkeletonCard } from '../components/SkeletonCard';
import { COLORS } from '../theme';
import type { IncidentReport } from '../types';

const TYPES = [
  { key: 'harassment', label: 'Harassment' },
  { key: 'poor_lighting', label: 'Poor Lighting' },
  { key: 'unsafe_area', label: 'Unsafe Area' },
  { key: 'stalking', label: 'Stalking' },
  { key: 'other', label: 'Other' },
];

const IncidentCard = memo(({ report }: { report: IncidentReport }) => (
  <View style={styles.card}>
    <View style={styles.rowBetween}>
      <Text style={styles.badge}>{report.incidentType.replace('_', ' ').toUpperCase()}</Text>
      <Text style={styles.statusTag}>{report.status.toUpperCase()}</Text>
    </View>
    <Text style={styles.reportTitle}>{report.title}</Text>
    <Text style={styles.reportAddr}>{report.locationAddress}</Text>
    <Text style={styles.reportDesc}>{report.description}</Text>
    {report.mediaUrl ? <Image source={{ uri: report.mediaUrl }} style={styles.preview} /> : null}
  </View>
));

export function IncidentsScreen() {
  const [tab, setTab] = useState<'report' | 'mine' | 'community'>('report');
  const [incidentType, setIncidentType] = useState('poor_lighting');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [locationAddress, setLocationAddress] = useState('');
  const [imageDataUri, setImageDataUri] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [myReports, setMyReports] = useState<IncidentReport[]>([]);
  const [communityReports, setCommunityReports] = useState<IncidentReport[]>([]);

  const loadReports = useCallback(async () => {
    try {
      const [mine, comm] = await Promise.all([
        apiFetch<{ reports: IncidentReport[] }>('/api/incidents?scope=mine'),
        apiFetch<{ reports: IncidentReport[] }>('/api/incidents'),
      ]);
      setMyReports(mine.reports);
      setCommunityReports(comm.reports);
    } catch {
      // Ignore transient errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
    getCurrentFix().then((f) => setLocationAddress(f.address));
  }, [loadReports]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadReports();
    setRefreshing(false);
  }, [loadReports]);

  async function pickEvidenceImage() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow photo library access to attach evidence.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.5,
      base64: true,
    });
    if (!result.canceled && result.assets[0]?.base64) {
      const asset = result.assets[0];
      const mime = asset.mimeType || 'image/jpeg';
      setImageDataUri(`data:${mime};base64,${asset.base64}`);
    }
  }

  async function handleSubmit() {
    if (!title.trim() || !description.trim()) {
      Alert.alert('Missing Details', 'Please enter both a title and description.');
      return;
    }
    setBusy(true);
    try {
      const fix = await getCurrentFix();
      await apiFetch('/api/incidents', {
        method: 'POST',
        body: JSON.stringify({
          incidentType,
          title: title.trim(),
          description: description.trim(),
          locationAddress: locationAddress.trim() || fix.address,
          latitude: fix.latitude,
          longitude: fix.longitude,
          mediaBase64: imageDataUri || undefined,
        }),
      });
      setTitle('');
      setDescription('');
      setImageDataUri('');
      await loadReports();
      setTab('mine');
      Alert.alert('Submitted', 'Incident logged for moderator verification.');
    } catch (err) {
      Alert.alert('Submission Failed', err instanceof Error ? err.message : 'Unable to submit');
    } finally {
      setBusy(false);
    }
  }

  const listToShow = tab === 'mine' ? myReports : communityReports;
  const renderReport = useCallback(({ item }: { item: IncidentReport }) => <IncidentCard report={item} />, []);
  const keyExtractor = useCallback((item: IncidentReport) => item._id, []);

  return (
    <View style={styles.root}>
      <View style={styles.tabRow}>
        {[
          { key: 'report', label: 'Report Hazard' },
          { key: 'mine', label: `My History (${myReports.length})` },
          { key: 'community', label: 'Verified Alerts' },
        ].map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tabBtn, tab === t.key && styles.tabBtnActive]}
            onPress={() => setTab(t.key as typeof tab)}
          >
            <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'report' ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.label}>Hazard Category</Text>
            <View style={styles.chipWrap}>
              {TYPES.map((t) => (
                <TouchableOpacity
                  key={t.key}
                  style={[styles.chip, incidentType === t.key && styles.chipActive]}
                  onPress={() => setIncidentType(t.key)}
                >
                  <Text style={[styles.chipText, incidentType === t.key && styles.chipTextActive]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Title</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Broken streetlight near bus stop"
              placeholderTextColor={COLORS.textSecondary}
              value={title}
              onChangeText={setTitle}
            />

            <Text style={styles.label}>Location (Auto-fetched GPS)</Text>
            <TextInput
              style={styles.input}
              placeholder="Street / Area"
              placeholderTextColor={COLORS.textSecondary}
              value={locationAddress}
              onChangeText={setLocationAddress}
            />

            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, { height: 90, textAlignVertical: 'top' }]}
              multiline
              placeholder="Describe the hazard clearly to warn others..."
              placeholderTextColor={COLORS.textSecondary}
              value={description}
              onChangeText={setDescription}
            />

            <TouchableOpacity style={styles.uploadBtn} onPress={pickEvidenceImage}>
              <Ionicons name="camera" size={18} color={COLORS.amber} />
              <Text style={styles.uploadText}>
                {imageDataUri ? 'Photo Attached (Tap to Change)' : 'Attach Photo Evidence (Optional)'}
              </Text>
            </TouchableOpacity>

            {imageDataUri ? (
              <Image source={{ uri: imageDataUri }} style={styles.preview} />
            ) : null}

            <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} disabled={busy}>
              {busy ? (
                <ActivityIndicator color={COLORS.navy} />
              ) : (
                <Text style={styles.submitText}>Submit Incident Report</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      ) : loading ? (
        <View style={styles.content}>
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : (
        <FlatList
          data={listToShow}
          renderItem={renderReport}
          keyExtractor={keyExtractor}
          contentContainerStyle={styles.content}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          removeClippedSubviews
          maxToRenderPerBatch={10}
          windowSize={5}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.amber} />}
          ListEmptyComponent={<Text style={styles.empty}>No incident reports in this view yet.</Text>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.slateDark },
  tabRow: { flexDirection: 'row', backgroundColor: COLORS.navy, padding: 6, gap: 6 },
  tabBtn: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 8 },
  tabBtnActive: { backgroundColor: COLORS.navyLight },
  tabText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  tabTextActive: { color: COLORS.amber },
  content: { padding: 16, paddingBottom: 32 },
  card: {
    backgroundColor: COLORS.navy,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  label: { color: COLORS.textPrimary, fontSize: 12, fontWeight: '700', marginBottom: 6, marginTop: 8 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  chip: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    minHeight: 38,
    justifyContent: 'center',
    backgroundColor: COLORS.slateDark,
  },
  chipActive: { borderColor: COLORS.amber, backgroundColor: '#78350F' },
  chipText: { color: COLORS.textSecondary, fontSize: 12 },
  chipTextActive: { color: '#FDE68A', fontWeight: '700' },
  input: {
    backgroundColor: COLORS.slateDark,
    color: COLORS.textPrimary,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 13,
    marginBottom: 8,
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.amber,
    borderRadius: 12,
    minHeight: 48,
    marginTop: 6,
  },
  uploadText: { color: COLORS.amber, fontSize: 12, fontWeight: '600' },
  preview: { width: '100%', height: 160, borderRadius: 10, marginTop: 10 },
  submitBtn: {
    backgroundColor: COLORS.amber,
    borderRadius: 12,
    minHeight: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 14,
  },
  submitText: { color: COLORS.navy, fontWeight: '800', fontSize: 14 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  badge: { color: COLORS.amber, fontSize: 11, fontWeight: '700' },
  statusTag: { color: COLORS.emerald, fontSize: 11, fontWeight: '700' },
  reportTitle: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '700' },
  reportAddr: { color: COLORS.sky, fontSize: 11, marginTop: 2, marginBottom: 6 },
  reportDesc: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 18 },
  empty: { color: COLORS.textSecondary, textAlign: 'center', marginTop: 30 },
});
