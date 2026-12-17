import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme';

interface PasswordFieldProps {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
  showStrength?: boolean;
  error?: string;
}

function scorePassword(pwd: string): { label: string; color: string; ratio: number } {
  if (!pwd) return { label: '', color: COLORS.border, ratio: 0 };
  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/\d/.test(pwd)) score += 1;
  if (/[^A-Za-z0-9]/.test(pwd)) score += 1;
  if (score <= 1) return { label: 'Weak', color: COLORS.crimson, ratio: 0.25 };
  if (score === 2) return { label: 'Fair', color: COLORS.amber, ratio: 0.5 };
  if (score === 3) return { label: 'Good', color: COLORS.sky, ratio: 0.75 };
  return { label: 'Strong', color: COLORS.emerald, ratio: 1 };
}

export function PasswordField({
  label,
  placeholder,
  value,
  onChangeText,
  showStrength = false,
  error,
}: PasswordFieldProps) {
  const [hidden, setHidden] = useState(true);
  const strength = useMemo(() => scorePassword(value), [value]);

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputRow, error ? styles.inputError : null]}>
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={COLORS.textSecondary}
          secureTextEntry={hidden}
          autoCapitalize="none"
          value={value}
          onChangeText={onChangeText}
        />
        <TouchableOpacity
          accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          style={styles.eyeBtn}
          onPress={() => setHidden((h) => !h)}
        >
          <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={COLORS.textSecondary} />
        </TouchableOpacity>
      </View>

      {showStrength && value.length > 0 && (
        <View style={styles.strengthRow}>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${strength.ratio * 100}%`, backgroundColor: strength.color }]} />
          </View>
          <Text style={[styles.strengthText, { color: strength.color }]}>{strength.label}</Text>
        </View>
      )}

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 12 },
  label: { color: COLORS.textPrimary, fontSize: 12, fontWeight: '700', marginBottom: 6 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.slateDark,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  inputError: { borderColor: COLORS.crimson },
  input: {
    flex: 1,
    color: COLORS.textPrimary,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 14,
  },
  eyeBtn: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  track: { flex: 1, height: 5, backgroundColor: COLORS.slateDark, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  strengthText: { fontSize: 11, fontWeight: '700' },
  errorText: { color: '#FCA5A5', fontSize: 11, marginTop: 4 },
});
