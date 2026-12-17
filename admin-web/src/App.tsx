import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  FileWarning,
  Lock,
  LogOut,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  apiFetch,
  clearToken,
  createAdminSocket,
  getToken,
  playSosChime,
  wakeBackend,
} from './services/api';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { SOSAlertsPage } from './pages/SOSAlertsPage';
import { IncidentsPage } from './pages/IncidentsPage';
import { UsersPage } from './pages/UsersPage';
import { ContentPage } from './pages/ContentPage';
import { SecurityPage } from './pages/SecurityPage';
import type {
  AnalyticsSummary,
  ExternalServiceRecord,
  IncidentReportRecord,
  SafePlaceRecord,
  SafetyTipRecord,
  SOSAlertRecord,
  UserRecord,
} from './types';

type TabKey = 'dashboard' | 'sos' | 'incidents' | 'users' | 'content' | 'security';

export default function App() {
  const [token, setTokenState] = useState<string | null>(() => getToken());
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [socketConnected, setSocketConnected] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [liveBanner, setLiveBanner] = useState<string>('');

  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [alerts, setAlerts] = useState<SOSAlertRecord[]>([]);
  const [incidents, setIncidents] = useState<IncidentReportRecord[]>([]);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [tips, setTips] = useState<SafetyTipRecord[]>([]);
  const [safePlaces, setSafePlaces] = useState<SafePlaceRecord[]>([]);
  const [services, setServices] = useState<ExternalServiceRecord[]>([]);

  const loadAllData = useCallback(async () => {
    const activeToken = getToken();
    if (!activeToken) return;
    try {
      const [an, sos, inc, usr, tp, sp, svc] = await Promise.all([
        apiFetch<{ analytics: AnalyticsSummary }>('/api/admin/analytics'),
        apiFetch<{ alerts: SOSAlertRecord[] }>('/api/admin/sos-alerts'),
        apiFetch<{ reports: IncidentReportRecord[] }>('/api/admin/incidents'),
        apiFetch<{ users: UserRecord[] }>('/api/admin/users'),
        apiFetch<{ tips: SafetyTipRecord[] }>('/api/community/safety-tips'),
        apiFetch<{ places: SafePlaceRecord[] }>('/api/locations/nearby-safe-places'),
        apiFetch<{ services: ExternalServiceRecord[] }>('/api/community/external-services'),
      ]);
      setAnalytics(an.analytics);
      setAlerts(sos.alerts);
      setIncidents(inc.reports);
      setUsers(usr.users);
      setTips(tp.tips);
      setSafePlaces(sp.places);
      setServices(svc.services);
    } catch (err) {
      if (err instanceof Error && /401|token|Authentication/i.test(err.message)) {
        clearToken();
        setTokenState(null);
      }
    }
  }, []);

  useEffect(() => {
    wakeBackend();
  }, []);

  useEffect(() => {
    if (!token) return;
    loadAllData();

    const socket = createAdminSocket(token);
    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));

    socket.on('sos:new', (payload: { alert?: { user?: { fullName?: string } } }) => {
      const name = payload.alert?.user?.fullName || 'A SafeGuard User';
      setLiveBanner(`URGENT SOS TRIGGERED by ${name}!`);
      if (soundEnabled) playSosChime();
      loadAllData();
    });

    socket.on('sos:duress', () => {
      setLiveBanner('SILENT DURESS PIN USED — KEEP DISPATCH ACTIVE & VERIFY USER SAFETY!');
      if (soundEnabled) playSosChime();
      loadAllData();
    });

    socket.on('sos:location', () => {
      loadAllData();
    });

    socket.on('sos:status', () => {
      loadAllData();
    });

    socket.on('incident:new', () => {
      loadAllData();
    });

    return () => {
      socket.disconnect();
    };
  }, [token, soundEnabled, loadAllData]);

  if (!token) {
    return <LoginPage onLoginSuccess={() => setTokenState(getToken())} />;
  }

  const navItems: Array<{ key: TabKey; label: string; icon: typeof Activity }> = [
    { key: 'dashboard', label: 'Live Map & KPIs', icon: Activity },
    { key: 'sos', label: 'SOS Console', icon: Radio },
    { key: 'incidents', label: 'Incident Moderation', icon: FileWarning },
    { key: 'users', label: 'Users', icon: Users },
    { key: 'content', label: 'Safe Places & Tips', icon: ShieldCheck },
    { key: 'security', label: 'Security & 2FA', icon: Lock },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-red-500/15 text-red-400">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-white">SafeGuard Command Console</h1>
            <p className="text-[11px] text-slate-400">
              Real-Time Safety Monitoring & Moderation
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setSoundEnabled((s) => !s)}
            title="Toggle SOS audio chime"
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-amber-400" /> : <VolumeX className="w-3.5 h-3.5" />}
            {soundEnabled ? 'Sound On' : 'Muted'}
          </button>
          <span
            className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border ${
              socketConnected
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                socketConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
              }`}
            />
            {socketConnected ? 'Live Telemetry Connected' : 'Connecting...'}
          </span>
          <button
            onClick={() => {
              clearToken();
              setTokenState(null);
            }}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </header>

      {liveBanner && (
        <div className="bg-red-600 px-6 py-2 text-xs font-bold text-white flex items-center justify-between">
          <span>{liveBanner}</span>
          <button onClick={() => setLiveBanner('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      <nav className="border-b border-slate-800 bg-slate-900/50 px-6 flex gap-2 overflow-x-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              onClick={() => setActiveTab(item.key)}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition whitespace-nowrap ${
                active
                  ? 'border-amber-400 text-amber-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </nav>

      <main className="flex-1 max-w-7xl w-full mx-auto p-6">
        {activeTab === 'dashboard' && (
          <DashboardPage
            analytics={analytics}
            alerts={alerts}
            incidents={incidents}
            safePlaces={safePlaces}
            onSelectTab={(t) => setActiveTab(t)}
          />
        )}
        {activeTab === 'sos' && <SOSAlertsPage alerts={alerts} onRefresh={loadAllData} />}
        {activeTab === 'incidents' && (
          <IncidentsPage incidents={incidents} onRefresh={loadAllData} />
        )}
        {activeTab === 'users' && <UsersPage users={users} onRefresh={loadAllData} />}
        {activeTab === 'content' && (
          <ContentPage
            tips={tips}
            safePlaces={safePlaces}
            services={services}
            onRefresh={loadAllData}
          />
        )}
        {activeTab === 'security' && <SecurityPage />}
      </main>
    </div>
  );
}
