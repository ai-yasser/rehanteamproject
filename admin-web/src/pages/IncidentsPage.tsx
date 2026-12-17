import { useState } from 'react';
import { Download } from 'lucide-react';
import { apiFetch } from '../services/api';
import { downloadCsv } from '../utils/exportCsv';
import type { IncidentReportRecord } from '../types';

interface IncidentsPageProps {
  incidents: IncidentReportRecord[];
  onRefresh: () => void;
}

export function IncidentsPage({ incidents, onRefresh }: IncidentsPageProps) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const filtered = incidents.filter((inc) => {
    const matchesStatus = statusFilter === 'all' || inc.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      inc.title.toLowerCase().includes(q) ||
      inc.locationAddress.toLowerCase().includes(q) ||
      inc.incidentType.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  function handleExport() {
    downloadCsv(
      'safeguard-incidents.csv',
      ['ID', 'Type', 'Title', 'Address', 'Status', 'Reporter', 'Created At'],
      filtered.map((i) => [
        i._id,
        i.incidentType,
        i.title,
        i.locationAddress,
        i.status,
        i.userId?.fullName || 'Anonymous',
        i.createdAt,
      ])
    );
  }

  async function handleReview(id: string, status: IncidentReportRecord['status']) {
    setBusyId(id);
    try {
      const updateNote =
        notes[id]?.trim() || `Moderator marked report as ${status.toUpperCase()}.`;
      await apiFetch(`/api/admin/incidents/${id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ status, updateNote }),
      });
      onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Incident Report Moderation</h2>
          <p className="text-xs text-slate-400">
            Review community hazard submissions, inspect evidence photos, and publish alerts
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            placeholder="Search hazards..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="all">All</option>
            <option value="pending">Pending</option>
            <option value="verified">Verified</option>
            <option value="resolved">Resolved</option>
            <option value="rejected">Rejected</option>
          </select>
          <button
            onClick={handleExport}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filtered.map((inc) => (
          <div key={inc._id} className="rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-amber-400 font-semibold">
                  {inc.incidentType.replace('_', ' ')}
                </span>
                <h3 className="text-base font-semibold text-white">{inc.title}</h3>
                <p className="text-xs text-slate-400">
                  By {inc.userId?.fullName || 'Anonymous'} • {inc.locationAddress || 'GPS pinned'}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-full text-xs bg-slate-800 text-slate-200 uppercase">
                {inc.status}
              </span>
            </div>

            <p className="text-sm text-slate-300">{inc.description}</p>

            {inc.mediaUrl && (
              <img
                src={inc.mediaUrl}
                alt={inc.title}
                className="w-full max-h-48 object-cover rounded-lg border border-slate-800"
              />
            )}

            <div className="pt-2 border-t border-slate-800 space-y-2">
              <input
                type="text"
                placeholder="Moderator audit note (saved to ReportUpdate)..."
                value={notes[inc._id] || ''}
                onChange={(e) => setNotes((n) => ({ ...n, [inc._id]: e.target.value }))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  disabled={busyId === inc._id}
                  onClick={() => handleReview(inc._id, 'verified')}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Verify & Publish
                </button>
                <button
                  disabled={busyId === inc._id}
                  onClick={() => handleReview(inc._id, 'resolved')}
                  className="rounded-lg bg-sky-600 hover:bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Resolve
                </button>
                <button
                  disabled={busyId === inc._id}
                  onClick={() => handleReview(inc._id, 'rejected')}
                  className="rounded-lg bg-red-600/80 hover:bg-red-500 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Reject
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
