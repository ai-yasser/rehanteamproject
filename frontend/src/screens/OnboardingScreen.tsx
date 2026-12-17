import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme';

const SLIDES = [
  {
    icon: 'radio' as const,
    color: COLORS.crimson,
    title: 'Instant SOS Dispatch',
    body: 'Tap or hold SOS to alert trusted contacts and Safety Command with encrypted real-time GPS.',
  },
  {
    icon: 'chatbubble-ellipses' as const,
    color: COLORS.amber,
    title: 'Works Even Offline',
    body: 'Lost mobile data? SafeGuard queues your alert automatically and prepares a cellular SMS fallback.',
  },
  {
    icon: 'shield-checkmark' as const,
    color: COLORS.emerald,
    title: 'Safe Places & Community',
    body: 'Discover nearby hospitals, police desks, and verified hazard alerts along your route.',
  },
];

export function OnboardingScreen() {
  const { completeOnboarding } = useAuth();
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;

  return (
    <View style={styles.root}>
      <TouchableOpacity style={styles.skipBtn} onPress={completeOnboarding}>
        <Text style={styles.skipText}>Skip</Text>
      </TouchableOpacity>

      <View style={styles.center}>
        <View style={[styles.iconCircle, { borderColor: slide.color }]}>
          <Ionicons name={slide.icon} size={52} color={slide.color} />
        </View>
        <Text style={styles.title}>{slide.title}</Text>
        <Text style={styles.body}>{slide.body}</Text>
      </View>

      <View style={styles.footer}>
        <View style={styles.dots}>
          {SLIDES.map((s, idx) => (
            <View
              key={s.title}
              style={[styles.dot, idx === index ? styles.dotActive : null]}
            />
          ))}
        </View>

        <TouchableOpacity
          style={styles.cta}
          onPress={() => {
            if (isLast) {
              completeOnboarding();
            } else {
              setIndex((i) => i + 1);
            }
          }}
        >
          <Text style={styles.ctaText}>{isLast ? 'Get Started' : 'Next'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.slateDark, padding: 24, justifyContent: 'space-between' },
  skipBtn: { alignSelf: 'flex-end', minHeight: 48, justifyContent: 'center', paddingHorizontal: 10 },
  skipText: { color: COLORS.textSecondary, fontWeight: '700', fontSize: 14 },
  center: { alignItems: 'center', paddingHorizontal: 12 },
  iconCircle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: COLORS.navy,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  title: { color: COLORS.textPrimary, fontSize: 26, fontWeight: '800', textAlign: 'center' },
  body: {
    color: COLORS.textSecondary,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 12,
  },
  footer: { gap: 20, marginBottom: 12 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.border },
  dotActive: { width: 24, backgroundColor: COLORS.amber },
  cta: {
    backgroundColor: COLORS.amber,
    borderRadius: 14,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: { color: COLORS.navy, fontWeight: '800', fontSize: 16 },
});
