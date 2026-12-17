import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../theme';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.root}>
          <Text style={styles.title}>Something went wrong</Text>
          <Text style={styles.sub}>
            SafeGuard recovered from an unexpected UI error. Tap below to reload the screen.
          </Text>
          <TouchableOpacity
            style={styles.btn}
            onPress={() => this.setState({ hasError: false })}
          >
            <Text style={styles.btnText}>Reload SafeGuard</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.slateDark,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: { color: COLORS.textPrimary, fontSize: 20, fontWeight: '800' },
  sub: { color: COLORS.textSecondary, fontSize: 13, textAlign: 'center', marginTop: 8 },
  btn: {
    marginTop: 20,
    backgroundColor: COLORS.amber,
    borderRadius: 12,
    minHeight: 48,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  btnText: { color: COLORS.navy, fontWeight: '800', fontSize: 14 },
});
