import * as SMS from 'expo-sms';
import { Linking } from 'react-native';
import type { EmergencyContact } from '../types';

export async function triggerSMSFallback(
  contacts: EmergencyContact[],
  latitude: number,
  longitude: number,
  userName: string
): Promise<{ sentOrOpened: boolean; message: string }> {
  const recipients = contacts.map((c) => c.phone).filter(Boolean);
  const mapLink = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`;
  const text = `EMERGENCY SOS from ${userName} via SafeGuard! My live GPS: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}. Map: ${mapLink}`;

  try {
    const isAvailable = await SMS.isAvailableAsync();
    if (isAvailable && recipients.length > 0) {
      await SMS.sendSMSAsync(recipients, text);
      return { sentOrOpened: true, message: 'Emergency SMS composer opened.' };
    }
  } catch {
    // Fall back to standard tel/sms URI
  }

  const target = recipients[0] || '';
  const url = `sms:${target}?body=${encodeURIComponent(text)}`;
  const canOpen = await Linking.canOpenURL(url);
  if (canOpen) {
    await Linking.openURL(url);
    return { sentOrOpened: true, message: 'SMS intent launched.' };
  }

  return { sentOrOpened: false, message: 'SMS service unavailable on this device.' };
}
