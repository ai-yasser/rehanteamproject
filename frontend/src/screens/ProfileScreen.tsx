import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../services/api';
import { PasswordField } from '../components/PasswordField';
import { COLORS } from '../theme';
import type { EmergencyContact, NotificationItem } from '../types';

export function ProfileScreen() {
  const { user, logout, refreshUser } = useAuth();
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const [cName, setCName] = useState('');
  const [cRel, setCRel] = useState('');
  const [cPhone, setCPhone] = useState('');

  const [safetyPin, setSafetyPin] = useState('');
  const [duressPin, setDuressPin] = useState('');

  const [editName, setEditName] = useState(user?.fullName || '');
  const [editPhone, setEditPhone] = useState(user?.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [rating, setRating] = useState(5);
  const [feedbackNote, setFeedbackNote] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [cRes, nRes] = await Promise.all([
        apiFetch<{ contacts: EmergencyContact[] }>('/api/contacts'),
        apiFetch<{ notifications: NotificationItem[] }>('/api/notifications'),
      ]);
      setContacts(cRes.contacts);
      setNotifications(nRes.notifications);
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadData(), refreshUser()]);
    setRefreshing(false);
  }, [loadData, refreshUser]);

  async function toggleBiometrics(nextVal: boolean) {
    if (nextVal) {
      const hasHw = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHw || !enrolled) {
        Alert.alert('Biometrics Unavailable', 'Set up fingerprint or face unlock in Android Settings first.');
        return;
      }
    }
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ biometricEnabled: nextVal }),
      });
      await refreshUser();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to update setting');
    }
  }

  async function saveSafetyPins() {
    if (!/^\d{4}$/.test(safetyPin)) {
      Alert.alert('Invalid PIN', 'Safety PIN must be exactly 4 digits.');
      return;
    }
    if (duressPin && !/^\d{4}$/.test(duressPin)) {
      Alert.alert('Invalid Duress PIN', 'Duress PIN must be exactly 4 digits.');
      return;
    }
    try {
      await apiFetch('/api/auth/safety-pin', {
        method: 'PUT',
        body: JSON.stringify({ safetyPin, duressPin }),
      });
      setSafetyPin('');
      setDuressPin('');
      await refreshUser();
      Alert.alert('PIN Armed', 'Your active SOS alerts are now protected by your 4-digit Safety PIN.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to save Safety PIN');
    }
  }

  async function addContact() {
    if (!cName.trim() || !cRel.trim() || !cPhone.trim()) {
      Alert.alert('Missing fields', 'Provide name, relationship, and phone.');
      return;
    }
    try {
      await apiFetch('/api/contacts', {
        method: 'POST',
        body: JSON.stringify({
          name: cName.trim(),
          relationship: cRel.trim(),
          phone: cPhone.trim(),
          isPrimary: contacts.length === 0,
        }),
      });
      setCName('');
      setCRel('');
      setCPhone('');
      loadData();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to add contact');
    }
  }

  async function deleteContact(id: string) {
    await apiFetch(`/api/contacts/${id}`, { method: 'DELETE' });
    loadData();
  }

  async function saveProfile() {
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName: editName.trim(), phone: editPhone.trim() }),
      });
      await refreshUser();
      Alert.alert('Saved', 'Profile updated.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Update failed');
    }
  }

  async function changePassword() {
    if (!currentPassword || newPassword.length < 8) {
      Alert.alert('Invalid Password', 'New password must be at least 8 characters.');
      return;
    }
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      Alert.alert('Updated', 'Password changed successfully.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Password change failed');
    }
  }

  async function submitFeedback() {
    try {
      await apiFetch('/api/community/feedback', {
        method: 'POST',
        body: JSON.stringify({ rating, comment: feedbackNote.trim() }),
      });
      setFeedbackNote('');
      Alert.alert('Thank You', 'Your feedback helps improve SafeGuard.');
    } catch {
      // Ignore
    }
  }

  function confirmDeleteAccount() {
    Alert.alert('Delete Account', 'This permanently removes your profile and safety history.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await apiFetch('/api/auth/account', { method: 'DELETE' });
          await logout();
        },
      },
    ]);
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.amber} />}
    >
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Trusted Emergency Contacts ({contacts.length}/5)</Text>
        {contacts.map((c) => (
          <View key={c._id} style={styles.itemRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>
                {c.name} {c.isPrimary ? '(Primary)' : ''}
              </Text>
              <Text style={styles.itemSub}>
                {c.relationship} • {c.phone}
              </Text>
            </View>
            <TouchableOpacity style={styles.iconBtn} onPress={() => deleteContact(c._id)}>
              <Ionicons name="trash-outline" size={20} color={COLORS.crimson} />
            </TouchableOpacity>
          </View>
        ))}

        <TextInput
          style={styles.input}
          placeholder="Contact Name"
          placeholderTextColor={COLORS.textSecondary}
          value={cName}
          onChangeText={setCName}
        />
        <TextInput
          style={styles.input}
          placeholder="Relationship (Mother, Sister, Friend)"
          placeholderTextColor={COLORS.textSecondary}
          value={cRel}
          onChangeText={setCRel}
        />
        <TextInput
          style={styles.input}
          placeholder="Phone (+923001234567)"
          placeholderTextColor={COLORS.textSecondary}
          keyboardType="phone-pad"
          value={cPhone}
          onChangeText={setCPhone}
        />
        <TouchableOpacity style={styles.primaryBtn} onPress={addContact}>
          <Text style={styles.primaryBtnText}>Add Emergency Contact</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>SOS Anti-Tamper & Biometric Security</Text>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.itemTitle}>Biometric App Lock</Text>
            <Text style={styles.itemSub}>Require fingerprint/face unlock when launching SafeGuard</Text>
          </View>
          <Switch
            value={Boolean(user?.biometricEnabled)}
            onValueChange={toggleBiometrics}
            trackColor={{ false: COLORS.border, true: COLORS.emerald }}
            thumbColor="#FFF"
          />
        </View>

        <Text style={styles.pinStatus}>
          Status: {user?.hasSafetyPin ? '4-Digit Safety PIN Active' : 'No Safety PIN Configured'}
        </Text>
        <TextInput
          style={styles.input}
          placeholder="4-Digit Safety PIN (to cancel SOS)"
          placeholderTextColor={COLORS.textSecondary}
          keyboardType="number-pad"
          maxLength={4}
          secureTextEntry
          value={safetyPin}
          onChangeText={setSafetyPin}
        />
        <TextInput
          style={styles.input}
          placeholder="Optional 4-Digit Silent Duress PIN"
          placeholderTextColor={COLORS.textSecondary}
          keyboardType="number-pad"
          maxLength={4}
          secureTextEntry
          value={duressPin}
          onChangeText={setDuressPin}
        />
        <TouchableOpacity style={styles.secondaryBtn} onPress={saveSafetyPins}>
          <Text style={styles.secondaryBtnText}>Save Safety & Duress PIN</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Safety Notifications ({notifications.length})</Text>
        {notifications.slice(0, 5).map((n) => (
          <View key={n._id} style={styles.notifBox}>
            <Text style={styles.itemTitle}>{n.title}</Text>
            <Text style={styles.itemSub}>{n.message}</Text>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Profile & Password</Text>
        <TextInput
          style={styles.input}
          placeholder="Full Name"
          placeholderTextColor={COLORS.textSecondary}
          value={editName}
          onChangeText={setEditName}
        />
        <TextInput
          style={styles.input}
          placeholder="Phone"
          placeholderTextColor={COLORS.textSecondary}
          value={editPhone}
          onChangeText={setEditPhone}
        />
        <TouchableOpacity style={styles.secondaryBtn} onPress={saveProfile}>
          <Text style={styles.secondaryBtnText}>Save Profile</Text>
        </TouchableOpacity>

        <View style={{ marginTop: 14 }}>
          <PasswordField
            label="Current Password"
            placeholder="Enter current password"
            value={currentPassword}
            onChangeText={setCurrentPassword}
          />
          <PasswordField
            label="New Password"
            placeholder="Minimum 8 characters"
            value={newPassword}
            onChangeText={setNewPassword}
            showStrength
          />
        </View>
        <TouchableOpacity style={styles.secondaryBtn} onPress={changePassword}>
          <Text style={styles.secondaryBtnText}>Change Password</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Rate SafeGuard</Text>
        <View style={styles.starRow}>
          {[1, 2, 3, 4, 5].map((star) => (
            <TouchableOpacity key={star} style={styles.iconBtn} onPress={() => setRating(star)}>
              <Ionicons
                name={star <= rating ? 'star' : 'star-outline'}
                size={24}
                color={COLORS.amber}
              />
            </TouchableOpacity>
          ))}
        </View>
        <TextInput
          style={styles.input}
          placeholder="Share feedback..."
          placeholderTextColor={COLORS.textSecondary}
          value={feedbackNote}
          onChangeText={setFeedbackNote}
        />
        <TouchableOpacity style={styles.secondaryBtn} onPress={submitFeedback}>
          <Text style={styles.secondaryBtnText}>Submit Feedback</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.deleteBtn} onPress={confirmDeleteAccount}>
        <Text style={styles.deleteText}>Delete My Account</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.slateDark },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  card: {
    backgroundColor: COLORS.navy,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  sectionTitle: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '700', marginBottom: 10 },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.slateDark,
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 54,
    marginBottom: 8,
  },
  iconBtn: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  itemTitle: { color: COLORS.textPrimary, fontWeight: '600', fontSize: 13 },
  itemSub: { color: COLORS.textSecondary, fontSize: 11, marginTop: 2 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  pinStatus: { color: COLORS.emerald, fontSize: 12, fontWeight: '700', marginBottom: 8 },
  notifBox: {
    backgroundColor: COLORS.slateDark,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  input: {
    backgroundColor: COLORS.slateDark,
    color: COLORS.textPrimary,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 8,
    fontSize: 13,
  },
  primaryBtn: {
    backgroundColor: COLORS.amber,
    borderRadius: 10,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryBtnText: { color: COLORS.navy, fontWeight: '800', fontSize: 13 },
  secondaryBtn: {
    backgroundColor: COLORS.navyLight,
    borderWidth: 1,
    borderColor: COLORS.amber,
    borderRadius: 10,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryBtnText: { color: COLORS.amber, fontWeight: '700', fontSize: 13 },
  starRow: { flexDirection: 'row', gap: 4, marginBottom: 10 },
  logoutBtn: {
    backgroundColor: COLORS.navyLight,
    borderRadius: 12,
    minHeight: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoutText: { color: COLORS.textPrimary, fontWeight: '700' },
  deleteBtn: { minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  deleteText: { color: COLORS.crimson, fontSize: 12, fontWeight: '600' },
});
