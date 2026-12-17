import { useState } from 'react';
import { apiFetch } from '../services/api';
import type { UserRecord } from '../types';

interface UsersPageProps {
  users: UserRecord[];
  onRefresh: () => void;
}

export function UsersPage({ users, onRefresh }: UsersPageProps) {
  const [busyId, setBusyId] = useState<string | null>(null);

  async function toggleStatus(user: UserRecord) {
    setBusyId(user._id);
    try {
      const next = user.status === 'active' ? 'suspended' : 'active';
      await apiFetch(`/api/admin/users/${user._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-white">User Account Management</h2>
        <p className="text-xs text-slate-400">Monitor registered SafeGuard users and account status</p>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400 uppercase">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {users.map((u) => (
              <tr key={u._id} className="hover:bg-slate-800/40">
                <td className="px-4 py-3 font-medium text-white">{u.fullName}</td>
                <td className="px-4 py-3 text-slate-300">{u.email}</td>
                <td className="px-4 py-3 text-slate-300">{u.phone}</td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 rounded-full font-medium ${
                      u.status === 'active'
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : 'bg-red-500/20 text-red-400'
                    }`}
                  >
                    {u.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    disabled={busyId === u._id}
                    onClick={() => toggleStatus(u)}
                    className="rounded-lg border border-slate-700 px-3 py-1 text-slate-200 hover:bg-slate-800"
                  >
                    {u.status === 'active' ? 'Suspend' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
