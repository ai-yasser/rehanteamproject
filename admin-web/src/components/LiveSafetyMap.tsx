import { useEffect } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import type { IncidentReportRecord, SafePlaceRecord, SOSAlertRecord } from '../types';

// Fix default Leaflet marker asset URLs for Vite bundlers
const sosIcon = L.divIcon({
  className: 'custom-sos-marker',
  html: `<div style="width:20px;height:20px;border-radius:9999px;background:#ef4444;border:3px solid #fff;box-shadow:0 0 12px rgba(239,68,68,0.9);"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

const incidentIcon = L.divIcon({
  className: 'custom-incident-marker',
  html: `<div style="width:16px;height:16px;border-radius:9999px;background:#f59e0b;border:2px solid #fff;box-shadow:0 0 8px rgba(245,158,11,0.8);"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

const safePlaceIcon = L.divIcon({
  className: 'custom-safe-marker',
  html: `<div style="width:14px;height:14px;border-radius:4px;background:#10b981;border:2px solid #fff;"></div>`,
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

function MapAutoCenter({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
}

interface LiveSafetyMapProps {
  alerts: SOSAlertRecord[];
  incidents: IncidentReportRecord[];
  safePlaces: SafePlaceRecord[];
}

export function LiveSafetyMap({ alerts, incidents, safePlaces }: LiveSafetyMapProps) {
  const activeAlerts = alerts.filter((a) => a.status === 'active' || a.status === 'acknowledged');
  const firstActive = activeAlerts[0];
  const latestEntry = firstActive?.locationStream[firstActive.locationStream.length - 1];
  const center: [number, number] = latestEntry
    ? [latestEntry.latitude, latestEntry.longitude]
    : [24.8925, 67.0746]; // Karachi center default

  return (
    <div className="h-[420px] w-full overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
      <MapContainer center={center} zoom={12} scrollWheelZoom className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {firstActive && <MapAutoCenter center={center} />}

        {activeAlerts.map((alert) => {
          const trail: [number, number][] =
            alert.locationStream.length > 0
              ? alert.locationStream.map((pt) => [pt.latitude, pt.longitude])
              : [[alert.initialLocation.latitude, alert.initialLocation.longitude]];
          const current = trail[trail.length - 1];

          return (
            <div key={alert._id}>
              {trail.length > 1 && <Polyline positions={trail} color="#ef4444" weight={4} />}
              <Marker position={current} icon={sosIcon}>
                <Popup>
                  <div className="text-slate-900">
                    <p className="font-bold text-red-600">ACTIVE SOS ({alert.status.toUpperCase()})</p>
                    <p className="font-medium">{alert.userId?.fullName || 'User'}</p>
                    <p className="text-xs">{alert.userId?.phone}</p>
                    <p className="text-xs mt-1">
                      {current[0].toFixed(5)}, {current[1].toFixed(5)}
                    </p>
                  </div>
                </Popup>
              </Marker>
            </div>
          );
        })}

        {incidents
          .filter((i) => i.status === 'pending' || i.status === 'verified')
          .map((inc) => {
            const [lng, lat] = inc.coordinates.coordinates;
            return (
              <Marker key={inc._id} position={[lat, lng]} icon={incidentIcon}>
                <Popup>
                  <div className="text-slate-900">
                    <p className="font-bold text-amber-600">{inc.incidentType.toUpperCase()}</p>
                    <p className="font-medium">{inc.title}</p>
                    <p className="text-xs">{inc.locationAddress}</p>
                    <p className="text-xs mt-1">Status: {inc.status}</p>
                  </div>
                </Popup>
              </Marker>
            );
          })}

        {safePlaces.map((place) => {
          const [lng, lat] = place.coordinates.coordinates;
          return (
            <Marker key={place._id} position={[lat, lng]} icon={safePlaceIcon}>
              <Popup>
                <div className="text-slate-900">
                  <p className="font-bold text-emerald-700">{place.name}</p>
                  <p className="text-xs">{place.category.replace('_', ' ')}</p>
                  <p className="text-xs">{place.contactNo}</p>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
