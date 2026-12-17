import * as Location from 'expo-location';

export interface CoordinatesFix {
  latitude: number;
  longitude: number;
  address: string;
}

const KARACHI_FALLBACK: CoordinatesFix = {
  latitude: 24.8925,
  longitude: 67.0746,
  address: 'Stadium Road, Karachi (GPS Fallback)',
};

export async function getCurrentFix(): Promise<CoordinatesFix> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return KARACHI_FALLBACK;
    }
    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    const { latitude, longitude } = pos.coords;

    let address = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
    try {
      const geo = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (geo[0]) {
        const parts = [geo[0].street, geo[0].district, geo[0].city].filter(Boolean);
        if (parts.length > 0) address = parts.join(', ');
      }
    } catch {
      // Reverse geocode is best-effort
    }

    return { latitude, longitude, address };
  } catch {
    return KARACHI_FALLBACK;
  }
}
