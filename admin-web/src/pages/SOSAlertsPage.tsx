import { useState } from 'react';
import { Download, MapPin, Phone, Radio } from 'lucide-react';
import { apiFetch } from '../services/api';
import { downloadCsv } from '../utils/exportCsv';
import type { SOSAlertRecord } from '../types';

interface SOSAlertsPageProps {
  alerts: SOSAlertRecord[];
  onRefresh: () => void;
}

export function SOSAlertsPage({ alerts, onRefresh }: SOSAlertsPageProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const filtered = alerts.filter((a) => statusFilter === 'all' || a.status === statusFilter);

  function handleExport() {
    downloadCsv(
      'safeguard-sos-alerts.csv',
      ['Alert ID', 'User', 'Phone', 'Status', 'Source', 'Lat', 'Lng', 'Address', 'Time', 'Notes'],
      filtered.map((a) => [
        a._id,
        a.userId?.fullName || '',
        a.userId?.phone || '',
        a.status,
        a.triggerSource,
        a.initialLocation.latitude,
        a.initialLocation.longitude,
        a.initialLocation.address || '',
        a.alertTime,
        a.notes || '',
      ])
    );
  }

  async function updateStatus(id: string, status: SOSAlertRecord['status']) {
    setBusyId(id);
    try {
      await apiFetch(`/api/admin/sos-alerts/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, notes: noteMap[id] || undefined }),
      });
      onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-white">SOS Emergency Console</h2>
          <p className="text-xs text-slate-400">
            Real-time crisis dispatches with live GPS breadcrumb stream
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="resolved">Resolved</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <button
            onClick={handleExport}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            onClick={onRefresh}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {filtered.map((alert) => {
          const latest =
            alert.locationStream[alert.locationStream.length - 1] || alert.initialLocation;
          return (
            <div
              key={alert._id}
              className={`rounded-xl border p-4 bg-slate-900 ${
                alert.status === 'active' ? 'border-red-500/60' : 'border-slate-800'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Radio
                      className={`w-4 h-4 ${
                        alert.status === 'active' ? 'text-red-400 animate-pulse' : 'text-slate-400'
                      }`}
                    />
                    <span className="font-semibold text-white">
                      {alert.userId?.fullName || 'Unknown User'}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 uppercase">
                      {alert.status}
                    </span>
                    <span className="text-xs text-slate-500">via {alert.triggerSource}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-300">
                    <span className="flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-amber-400" />
                      {alert.userId?.phone || 'N/A'}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-sky-400" />
                      {latest.latitude.toFixed(5)}, {latest.longitude.toFixed(5)}{' '}
                      {latest.address ? `(${latest.address})` : ''}
                    </span>
                    <span className="text-slate-400">
                      GPS Points: {alert.locationStream.length} | Contacts Notified:{' '}
                      {alert.notifiedContacts.length}
                    </span>
                  </div>
                </div>

                <div className="text-xs text-slate-400">
                  {new Date(alert.alertTime).toLocaleString()}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  placeholder="Optional responder note..."
                  value={noteMap[alert._id] ?? alert.notes ?? ''}
                  onChange={(e) => setNoteMap((m) => ({ ...m, [alert._id]: e.target.value }))}
                  className="flex-1 min-w-[200px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
                />
                {alert.status === 'active' && (
                  <button
                    disabled={busyId === alert._id}
                    onClick={() => updateStatus(alert._id, 'acknowledged')}
                    className="rounded-lg bg-amber-500 hover:bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950"
                  >
                    Acknowledge
                  </button>
                )}
                {(alert.status === 'active' || alert.status === 'acknowledged') && (
                  <button
                    disabled={busyId === alert._id}
                    onClick={() => updateStatus(alert._id, 'resolved')}
                    className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Mark Resolved
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {alerts.length === 0 && (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-400">
            No SOS alerts recorded yet.
          </div>
        )}
      </div>
    </div>
  );
}
