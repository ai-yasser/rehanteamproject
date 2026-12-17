import { AlertTriangle, CheckCircle2, FileWarning, Users } from 'lucide-react';
import { LiveSafetyMap } from '../components/LiveSafetyMap';
import type {
  AnalyticsSummary,
  IncidentReportRecord,
  SafePlaceRecord,
  SOSAlertRecord,
} from '../types';

interface DashboardPageProps {
  analytics: AnalyticsSummary | null;
  alerts: SOSAlertRecord[];
  incidents: IncidentReportRecord[];
  safePlaces: SafePlaceRecord[];
  onSelectTab: (tab: 'sos' | 'incidents') => void;
}

export function DashboardPage({
  analytics,
  alerts,
  incidents,
  safePlaces,
  onSelectTab,
}: DashboardPageProps) {
  const activeAlerts = alerts.filter((a) => a.status === 'active' || a.status === 'acknowledged');

  const cards = [
    {
      label: 'Active SOS Alerts',
      value: analytics?.activeSOS ?? activeAlerts.length,
      icon: AlertTriangle,
      accent: 'text-red-400 bg-red-500/15 border-red-500/30',
    },
    {
      label: 'Pending Incidents',
      value: analytics?.pendingIncidents ?? 0,
      icon: FileWarning,
      accent: 'text-amber-400 bg-amber-500/15 border-amber-500/30',
    },
    {
      label: 'Registered Users',
      value: analytics?.totalUsers ?? 0,
      icon: Users,
      accent: 'text-sky-400 bg-sky-500/15 border-sky-500/30',
    },
    {
      label: 'Verified Hazards',
      value: analytics?.verifiedIncidents ?? 0,
      icon: CheckCircle2,
      accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="rounded-xl border border-slate-800 bg-slate-900 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">{c.label}</span>
                <div className={`p-2 rounded-lg border ${c.accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-white">{c.value}</p>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">Live Operations Telemetry Map</h2>
            <p className="text-xs text-slate-400">
              Red: Active SOS & GPS Trails | Amber: Reported Hazards | Green: Verified Safe Places
            </p>
          </div>
          {activeAlerts.length > 0 && (
            <button
              onClick={() => onSelectTab('sos')}
              className="rounded-lg bg-red-600 hover:bg-red-500 px-3 py-1.5 text-xs font-semibold text-white animate-pulse"
            >
              {activeAlerts.length} Active SOS — Inspect Now
            </button>
          )}
        </div>

        <LiveSafetyMap alerts={alerts} incidents={incidents} safePlaces={safePlaces} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-white">Recent SOS Dispatches</h3>
            <button onClick={() => onSelectTab('sos')} className="text-xs text-amber-400 hover:underline">
              View All
            </button>
          </div>
          <div className="space-y-2">
            {alerts.slice(0, 4).map((a) => (
              <div
                key={a._id}
                className="flex items-center justify-between rounded-lg bg-slate-950 px-3 py-2 text-xs border border-slate-800"
              >
                <div>
                  <p className="font-semibold text-slate-200">{a.userId?.fullName || 'Unknown User'}</p>
                  <p className="text-slate-400">{a.initialLocation.address || 'GPS Coordinates Logged'}</p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full font-semibold ${
                    a.status === 'active'
                      ? 'bg-red-500/20 text-red-400'
                      : a.status === 'acknowledged'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-emerald-500/20 text-emerald-400'
                  }`}
                >
                  {a.status}
                </span>
              </div>
            ))}
            {alerts.length === 0 && <p className="text-xs text-slate-500">No SOS alerts recorded yet.</p>}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-white">Pending Hazard Moderation</h3>
            <button
              onClick={() => onSelectTab('incidents')}
              className="text-xs text-amber-400 hover:underline"
            >
              Moderate Queue
            </button>
          </div>
          <div className="space-y-2">
            {incidents.slice(0, 4).map((inc) => (
              <div
                key={inc._id}
                className="flex items-center justify-between rounded-lg bg-slate-950 px-3 py-2 text-xs border border-slate-800"
              >
                <div>
                  <p className="font-semibold text-slate-200">{inc.title}</p>
                  <p className="text-slate-400">{inc.locationAddress || inc.incidentType}</p>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-medium">
                  {inc.status}
                </span>
              </div>
            ))}
            {incidents.length === 0 && <p className="text-xs text-slate-500">No incident reports yet.</p>}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <h3 className="text-sm font-semibold text-white mb-3">Hazard Categories Breakdown</h3>
          <div className="space-y-2.5">
            {(analytics?.incidentsByType || []).map((item) => {
              const total = Math.max(analytics?.totalIncidents || 1, 1);
              const pct = Math.round((item.count / total) * 100);
              return (
                <div key={item._id} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300 capitalize">{item._id.replace('_', ' ')}</span>
                    <span className="text-amber-400 font-semibold">{item.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-950 overflow-hidden">
                    <div className="h-full bg-amber-500 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
            {(analytics?.incidentsByType || []).length === 0 && (
              <p className="text-xs text-slate-500">No incident categories recorded yet.</p>
            )}
          </div>
          <div className="mt-4 pt-3 border-t border-slate-800 flex justify-between text-xs text-slate-400">
            <span>App Rating: {analytics?.averageRating ?? 0} / 5</span>
            <span>Total SOS: {analytics?.totalSOS ?? 0}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
