import React from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS } from '../theme';

export function SkeletonCard() {
  return (
    <View style={styles.card}>
      <View style={[styles.line, { width: '35%', height: 10 }]} />
      <View style={[styles.line, { width: '75%', height: 16, marginTop: 10 }]} />
      <View style={[styles.line, { width: '92%', height: 12, marginTop: 8 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.navy,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 12,
  },
  line: {
    backgroundColor: COLORS.navyLight,
    borderRadius: 6,
    opacity: 0.75,
  },
});
