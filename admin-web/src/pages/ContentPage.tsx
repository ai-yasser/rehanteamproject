import { useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { apiFetch } from '../services/api';
import type { ExternalServiceRecord, SafePlaceRecord, SafetyTipRecord } from '../types';

interface ContentPageProps {
  tips: SafetyTipRecord[];
  safePlaces: SafePlaceRecord[];
  services: ExternalServiceRecord[];
  onRefresh: () => void;
}

export function ContentPage({ tips, safePlaces, services, onRefresh }: ContentPageProps) {
  const [tipTitle, setTipTitle] = useState('');
  const [tipCategory, setTipCategory] = useState('Commute Safety');
  const [tipDescription, setTipDescription] = useState('');

  const [placeName, setPlaceName] = useState('');
  const [placeCategory, setPlaceCategory] = useState<'police_station' | 'hospital' | 'shelter' | 'campus_security'>('police_station');
  const [placeAddress, setPlaceAddress] = useState('');
  const [placeLat, setPlaceLat] = useState('24.8925');
  const [placeLng, setPlaceLng] = useState('67.0746');
  const [placePhone, setPlacePhone] = useState('');

  async function addTip(e: FormEvent) {
    e.preventDefault();
    await apiFetch('/api/admin/safety-tips', {
      method: 'POST',
      body: JSON.stringify({ title: tipTitle, category: tipCategory, description: tipDescription }),
    });
    setTipTitle('');
    setTipDescription('');
    onRefresh();
  }

  async function addSafePlace(e: FormEvent) {
    e.preventDefault();
    await apiFetch('/api/admin/safe-places', {
      method: 'POST',
      body: JSON.stringify({
        name: placeName,
        category: placeCategory,
        address: placeAddress,
        latitude: Number(placeLat),
        longitude: Number(placeLng),
        contactNo: placePhone,
      }),
    });
    setPlaceName('');
    setPlaceAddress('');
    setPlacePhone('');
    onRefresh();
  }

  async function removeItem(endpoint: string) {
    await apiFetch(endpoint, { method: 'DELETE' });
    onRefresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-white">Safety Content & Safe Places Directory</h2>
        <p className="text-xs text-slate-400">
          Manage Safety Tips, Verified Nearby Safe Places, and External Emergency Helplines
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-4">
          <h3 className="text-sm font-semibold text-white">Safety Tips ({tips.length})</h3>
          <form onSubmit={addTip} className="space-y-2">
            <input
              required
              placeholder="Tip title"
              value={tipTitle}
              onChange={(e) => setTipTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />
            <input
              required
              placeholder="Category"
              value={tipCategory}
              onChange={(e) => setTipCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />
            <textarea
              required
              rows={2}
              placeholder="Description"
              value={tipDescription}
              onChange={(e) => setTipDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />
            <button className="rounded-lg bg-amber-500 hover:bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950">
              Add Safety Tip
            </button>
          </form>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {tips.map((t) => (
              <div
                key={t._id}
                className="flex items-start justify-between gap-2 rounded-lg bg-slate-950 p-2.5 text-xs border border-slate-800"
              >
                <div>
                  <p className="font-semibold text-white">{t.title}</p>
                  <p className="text-slate-400">{t.category}</p>
                </div>
                <button
                  onClick={() => removeItem(`/api/admin/safety-tips/${t._id}`)}
                  className="text-slate-400 hover:text-red-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-4">
          <h3 className="text-sm font-semibold text-white">Nearby Safe Places ({safePlaces.length})</h3>
          <form onSubmit={addSafePlace} className="grid grid-cols-2 gap-2">
            <input
              required
              placeholder="Place Name"
              value={placeName}
              onChange={(e) => setPlaceName(e.target.value)}
              className="col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />
            <select
              value={placeCategory}
              onChange={(e) => setPlaceCategory(e.target.value as typeof placeCategory)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            >
              <option value="police_station">Police Station</option>
              <option value="hospital">Hospital</option>
              <option value="shelter">Shelter</option>
              <option value="campus_security">Campus Security</option>
            </select>
            <input
              placeholder="Contact No"
              value={placePhone}
              onChange={(e) => setPlacePhone(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />
            <input
              required
              placeholder="Address"
              value={placeAddress}
              onChange={(e) => setPlaceAddress(e.target.value)}
              className="col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />
            <input
              required
              placeholder="Latitude"
              value={placeLat}
              onChange={(e) => setPlaceLat(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />
            <input
              required
              placeholder="Longitude"
              value={placeLng}
              onChange={(e) => setPlaceLng(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />
            <button className="col-span-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white">
              Add Verified Safe Place
            </button>
          </form>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {safePlaces.map((p) => (
              <div
                key={p._id}
                className="flex items-start justify-between gap-2 rounded-lg bg-slate-950 p-2.5 text-xs border border-slate-800"
              >
                <div>
                  <p className="font-semibold text-white">{p.name}</p>
                  <p className="text-slate-400">
                    {p.category} • {p.contactNo || 'No phone'}
                  </p>
                </div>
                <button
                  onClick={() => removeItem(`/api/admin/safe-places/${p._id}`)}
                  className="text-slate-400 hover:text-red-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
        <h3 className="text-sm font-semibold text-white mb-2">
          External Emergency Services ({services.length})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {services.map((s) => (
            <div key={s._id} className="rounded-lg bg-slate-950 p-3 border border-slate-800 text-xs">
              <p className="font-semibold text-white">{s.name}</p>
              <p className="text-amber-400 font-bold text-sm">{s.contactNo}</p>
              <p className="text-slate-400 mt-1">{s.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
