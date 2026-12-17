import React, { useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { COLORS } from '../theme';

interface PinModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmitPin: (pin: string) => Promise<void>;
  errorText?: string;
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0', 'Del'];

export function PinModal({ visible, onClose, onSubmitPin, errorText }: PinModalProps) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleKey(key: string) {
    if (busy) return;
    Haptics.selectionAsync().catch(() => {});
    if (key === 'Clear') {
      setPin('');
      return;
    }
    if (key === 'Del') {
      setPin((p) => p.slice(0, -1));
      return;
    }
    const next = `${pin}${key}`;
    if (next.length > 4) return;
    setPin(next);
    if (next.length === 4) {
      setBusy(true);
      try {
        await onSubmitPin(next);
        setPin('');
      } finally {
        setBusy(false);
      }
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Enter 4-Digit Safety PIN</Text>
          <Text style={styles.subtitle}>
            Protects against unauthorized SOS cancellation.
          </Text>

          <View style={styles.dotsRow}>
            {[0, 1, 2, 3].map((idx) => (
              <View
                key={idx}
                style={[styles.dot, pin.length > idx ? styles.dotFilled : null]}
              />
            ))}
          </View>

          {errorText ? <Text style={styles.error}>{errorText}</Text> : null}

          <View style={styles.pad}>
            {DIGITS.map((d) => (
              <TouchableOpacity
                key={d}
                style={styles.key}
                onPress={() => handleKey(d)}
                disabled={busy}
              >
                <Text style={[styles.keyText, (d === 'Clear' || d === 'Del') && styles.keyMeta]}>
                  {d}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={styles.closeBtn}
            onPress={() => {
              setPin('');
              onClose();
            }}
          >
            <Text style={styles.closeText}>Keep SOS Active</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.85)',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: COLORS.navy,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 22,
    alignItems: 'center',
  },
  title: { color: COLORS.textPrimary, fontSize: 18, fontWeight: '800' },
  subtitle: { color: COLORS.textSecondary, fontSize: 12, textAlign: 'center', marginTop: 4 },
  dotsRow: { flexDirection: 'row', gap: 14, marginVertical: 20 },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: COLORS.amber,
  },
  dotFilled: { backgroundColor: COLORS.amber },
  error: { color: '#FCA5A5', fontSize: 12, marginBottom: 10 },
  pad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    width: 240,
  },
  key: {
    width: 68,
    height: 54,
    borderRadius: 14,
    backgroundColor: COLORS.slateDark,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: { color: COLORS.textPrimary, fontSize: 20, fontWeight: '700' },
  keyMeta: { fontSize: 12, color: COLORS.textSecondary },
  closeBtn: {
    marginTop: 18,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  closeText: { color: COLORS.sky, fontWeight: '700', fontSize: 13 },
});
