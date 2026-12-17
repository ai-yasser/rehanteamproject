import React, { memo, useCallback, useEffect, useState } from 'react';
import { FlatList, Linking, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../services/api';
import { getCurrentFix, type CoordinatesFix } from '../services/locationService';
import { SkeletonCard } from '../components/SkeletonCard';
import { COLORS } from '../theme';
import type { IncidentReport, SafePlace } from '../types';

function buildLeafletHtml(
  userFix: CoordinatesFix,
  places: SafePlace[],
  hazards: IncidentReport[]
): string {
  const safeData = JSON.stringify(
    places.map((p) => ({
      name: p.name,
      category: p.category,
      contactNo: p.contactNo,
      lat: p.coordinates.coordinates[1],
      lng: p.coordinates.coordinates[0],
    }))
  );
  const hazardData = JSON.stringify(
    hazards.map((h) => ({
      title: h.title,
      type: h.incidentType,
      lat: h.coordinates.coordinates[1],
      lng: h.coordinates.coordinates[0],
    }))
  );

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>html, body, #map { margin:0; padding:0; width:100%; height:100%; background:#071324; }</style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const map = L.map('map').setView([${userFix.latitude}, ${userFix.longitude}], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
    L.circleMarker([${userFix.latitude}, ${userFix.longitude}], {
      radius: 9, color: '#ffffff', weight: 3, fillColor: '#38bdf8', fillOpacity: 1
    }).addTo(map).bindPopup('<b>Your Current Location</b>');

    const safePlaces = ${safeData};
    safePlaces.forEach(p => {
      L.circleMarker([p.lat, p.lng], {
        radius: 8, color: '#fff', weight: 2, fillColor: '#10b981', fillOpacity: 0.95
      }).addTo(map).bindPopup('<b>' + p.name + '</b><br/>' + p.category + '<br/>' + (p.contactNo || ''));
    });

    const hazards = ${hazardData};
    hazards.forEach(h => {
      L.circleMarker([h.lat, h.lng], {
        radius: 8, color: '#fff', weight: 2, fillColor: '#f59e0b', fillOpacity: 0.95
      }).addTo(map).bindPopup('<b>Hazard: ' + h.title + '</b><br/>' + h.type);
    });
  </script>
</body>
</html>`;
}

const SafePlaceItem = memo(({ place }: { place: SafePlace }) => (
  <View style={styles.placeCard}>
    <View style={{ flex: 1 }}>
      <Text style={styles.placeName}>{place.name}</Text>
      <Text style={styles.placeMeta}>
        {place.category.replace('_', ' ').toUpperCase()} • {place.address}
      </Text>
    </View>
    {place.contactNo ? (
      <TouchableOpacity
        accessibilityLabel={`Call ${place.name}`}
        style={styles.callBtn}
        onPress={() => Linking.openURL(`tel:${place.contactNo}`)}
      >
        <Ionicons name="call" size={18} color="#FFF" />
      </TouchableOpacity>
    ) : null}
  </View>
));

export function MapScreen() {
  const [fix, setFix] = useState<CoordinatesFix>({
    latitude: 24.8925,
    longitude: 67.0746,
    address: 'Karachi',
  });
  const [places, setPlaces] = useState<SafePlace[]>([]);
  const [hazards, setHazards] = useState<IncidentReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadMapData = useCallback(async () => {
    const current = await getCurrentFix();
    setFix(current);
    try {
      const [pRes, hRes] = await Promise.all([
        apiFetch<{ places: SafePlace[] }>(
          `/api/locations/nearby-safe-places?lat=${current.latitude}&lng=${current.longitude}&radius=35000`
        ),
        apiFetch<{ reports: IncidentReport[] }>('/api/incidents'),
      ]);
      if (pRes.places.length === 0) {
        const allRes = await apiFetch<{ places: SafePlace[] }>('/api/locations/nearby-safe-places');
        setPlaces(allRes.places);
      } else {
        setPlaces(pRes.places);
      }
      setHazards(hRes.reports);
    } catch {
      // Keep cached state if offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMapData();
  }, [loadMapData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadMapData();
    setRefreshing(false);
  }, [loadMapData]);

  const renderPlace = useCallback(({ item }: { item: SafePlace }) => <SafePlaceItem place={item} />, []);
  const keyExtractor = useCallback((item: SafePlace) => item._id, []);

  return (
    <View style={styles.root}>
      <View style={styles.mapContainer}>
        <WebView
          originWhitelist={['*']}
          source={{ html: buildLeafletHtml(fix, places, hazards) }}
          style={styles.webview}
        />
        <TouchableOpacity
          accessibilityLabel="Refresh Safe Places Map"
          style={styles.refreshBtn}
          onPress={loadMapData}
        >
          <Ionicons name="refresh" size={20} color="#FFF" />
        </TouchableOpacity>
      </View>

      <View style={styles.listHeader}>
        <Text style={styles.heading}>Nearby Safe Places ({places.length})</Text>
        <Text style={styles.legend}>Blue: You • Green: Safe Places • Amber: Verified Hazards</Text>
      </View>

      {loading && places.length === 0 ? (
        <View style={{ paddingHorizontal: 14 }}>
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : (
        <FlatList
          data={places}
          renderItem={renderPlace}
          keyExtractor={keyExtractor}
          contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 24 }}
          removeClippedSubviews
          maxToRenderPerBatch={10}
          windowSize={5}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.amber} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.slateDark },
  mapContainer: { height: 290, position: 'relative' },
  webview: { flex: 1, backgroundColor: COLORS.slateDark },
  refreshBtn: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    backgroundColor: COLORS.navy,
    borderRadius: 24,
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  listHeader: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8 },
  heading: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '700' },
  legend: { color: COLORS.textSecondary, fontSize: 11, marginTop: 2 },
  placeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.navy,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    marginBottom: 10,
    gap: 10,
  },
  placeName: { color: COLORS.textPrimary, fontWeight: '700', fontSize: 14 },
  placeMeta: { color: COLORS.textSecondary, fontSize: 11, marginTop: 3 },
  callBtn: {
    backgroundColor: COLORS.emerald,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
