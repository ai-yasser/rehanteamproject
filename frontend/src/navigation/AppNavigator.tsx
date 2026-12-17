import React from 'react';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { AuthScreen } from '../screens/AuthScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { MapScreen } from '../screens/MapScreen';
import { IncidentsScreen } from '../screens/IncidentsScreen';
import { CommunityScreen } from '../screens/CommunityScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { COLORS } from '../theme';

const Tab = createBottomTabNavigator();

export function AppNavigator() {
  const { user, loading, onboardingSeen, biometricLocked, unlockWithBiometrics, logout } = useAuth();

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.amber} />
      </View>
    );
  }

  if (!onboardingSeen && !user) {
    return <OnboardingScreen />;
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (biometricLocked) {
    return (
      <View style={styles.center}>
        <View style={styles.lockIcon}>
          <Ionicons name="finger-print" size={48} color={COLORS.amber} />
        </View>
        <Text style={styles.lockTitle}>SafeGuard Locked</Text>
        <Text style={styles.lockSub}>Verify biometrics to access your safety hub.</Text>
        <TouchableOpacity style={styles.unlockBtn} onPress={unlockWithBiometrics}>
          <Text style={styles.unlockText}>Unlock with Biometrics</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.switchBtn} onPress={logout}>
          <Text style={styles.switchText}>Sign Out & Use Password</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <NavigationContainer
      theme={{
        ...DarkTheme,
        colors: { ...DarkTheme.colors, background: COLORS.slateDark, card: COLORS.navy },
      }}
    >
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerStyle: { backgroundColor: COLORS.navy },
          headerTintColor: COLORS.textPrimary,
          tabBarStyle: {
            backgroundColor: COLORS.navy,
            borderTopColor: COLORS.border,
            height: 62,
            paddingBottom: 8,
            paddingTop: 6,
          },
          tabBarActiveTintColor: COLORS.amber,
          tabBarInactiveTintColor: COLORS.textSecondary,
          tabBarIcon: ({ color, size }) => {
            const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
              SOS: 'shield-checkmark',
              Map: 'map',
              Incidents: 'warning',
              Community: 'people',
              Profile: 'person-circle',
            };
            return <Ionicons name={icons[route.name] || 'ellipse'} size={size} color={color} />;
          },
        })}
      >
        <Tab.Screen name="SOS" component={HomeScreen} options={{ title: 'SafeGuard SOS' }} />
        <Tab.Screen name="Map" component={MapScreen} options={{ title: 'Safe Places' }} />
        <Tab.Screen name="Incidents" component={IncidentsScreen} options={{ title: 'Hazards' }} />
        <Tab.Screen name="Community" component={CommunityScreen} options={{ title: 'Community' }} />
        <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: COLORS.slateDark,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  lockIcon: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: COLORS.navy,
    borderWidth: 2,
    borderColor: COLORS.amber,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  lockTitle: { color: COLORS.textPrimary, fontSize: 22, fontWeight: '800' },
  lockSub: { color: COLORS.textSecondary, fontSize: 13, marginTop: 6, textAlign: 'center' },
  unlockBtn: {
    marginTop: 22,
    backgroundColor: COLORS.amber,
    borderRadius: 12,
    minHeight: 50,
    paddingHorizontal: 28,
    justifyContent: 'center',
  },
  unlockText: { color: COLORS.navy, fontWeight: '800', fontSize: 15 },
  switchBtn: { marginTop: 14, minHeight: 44, justifyContent: 'center' },
  switchText: { color: COLORS.sky, fontSize: 13, fontWeight: '600' },
});
