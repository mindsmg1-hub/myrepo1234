import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  FileSpreadsheet,
  Globe,
  Layers,
  LogOut,
  RefreshCw,
  Search,
  Send,
  Settings,
  Shield,
  Terminal,
  Upload,
  Users,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type {
  ApiMonitoringLog,
  AuditLogEntry,
  BiodiversityRecord,
  Campaign,
  EcoAction,
  EcoChallenge,
  EnvironmentalReport,
  Organisation,
  PartnerProfile,
  PickupRequest,
  RecyclingCentre,
  SupportTicket,
  SystemHealthSnapshot,
  TreeRecord,
  UserProfile,
  UserRole,
  VolunteerRecord,
  WaterRecord,
} from '../types.ts';
import { HolographicGlobe, type GlobeNode } from './HolographicGlobe.tsx';

interface AdminOverviewData {
  users: UserProfile[];
  organisations: Organisation[];
  partnerProfiles: PartnerProfile[];
  recyclingCentres: RecyclingCentre[];
  campaigns: Campaign[];
  ecoActions: EcoAction[];
  ecoChallenges: EcoChallenge[];
  volunteerRecords: VolunteerRecord[];
  pickupRequests: PickupRequest[];
  environmentalReports: EnvironmentalReport[];
  treeRegistry: TreeRecord[];
  waterRecords: WaterRecord[];
  biodiversityRecords: BiodiversityRecord[];
  supportTickets: SupportTicket[];
  auditLogs: AuditLogEntry[];
  apiMonitoringLogs: ApiMonitoringLog[];
  securityEvents: {
    id: string;
    eventType: string;
    actor: string;
    detail: string;
    severity: string;
    timestamp: string;
  }[];
  importHistory: {
    id: string;
    fileName: string;
    targetCollection: string;
    rowsProcessed: number;
    rowsFailed: number;
    importedBy: string;
    status: string;
    createdAt: string;
  }[];
  featureFlags: Record<string, boolean>;
}

interface AdminCommandCentreProps {
  currentUser: UserProfile;
  onNavigate: (view: string) => void;
  onLogout: () => void;
}

const COMMAND_MODULES = [
  { id: '01', code: 'users', title: '01. User Management', desc: 'Assign roles, inspect profiles, suspend or restore accounts.' },
  { id: '02', code: 'organisations', title: '02. Organisation Management', desc: 'Verify schools, RWAs, NGOs, and corporate partners.' },
  { id: '03', code: 'recycling', title: '03. Recycling Management', desc: 'Audit submitted recycling centres & pickup requests.' },
  { id: '04', code: 'campaigns', title: '04. Campaign Control', desc: 'Oversee community drives and capacity allocations.' },
  { id: '05', code: 'volunteers', title: '05. Volunteer Control', desc: 'Verify volunteer hours and attendance records.' },
  { id: '06', code: 'analytics', title: '06. Environmental Analytics', desc: 'Verified vs unverified material totals & CSV exports.' },
  { id: '07', code: 'ai', title: '07. AI Intelligence', desc: 'Admin AI Command Assistant & Eco Prediction Engine.' },
  { id: '08', code: 'verification', title: '08. Verification Centre', desc: 'Approve or reject eco actions, reports, and biodiversity.' },
  { id: '09', code: 'rewards', title: '09. Eco Rewards', desc: 'Inspect Eco Points ledger and duplicate blocks.' },
  { id: '10', code: 'moderation', title: '10. Community Moderation', desc: 'Review issue reports, support tickets, and flags.' },
  { id: '11', code: 'network', title: '11. Global Green Network', desc: 'Launch geospatial network & ecological radar.' },
  { id: '12', code: 'api', title: '12. API Management', desc: 'Inspect Gemini, Maps, Supabase, S3, & Open-Meteo status.' },
  { id: '13', code: 'database', title: '13. Database Management', desc: 'CSV data ingest centre, validation, & record counts.' },
  { id: '14', code: 'notifications', title: '14. Notifications & Support', desc: 'Respond to user tickets and broadcast updates.' },
  { id: '15', code: 'settings', title: '15. System Settings', desc: 'Toggle platform feature flags and audit trail.' },
];

export const AdminCommandCentre: React.FC<AdminCommandCentreProps> = ({
  currentUser,
  onNavigate,
  onLogout,
}) => {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [health, setHealth] = useState<SystemHealthSnapshot | null>(null);
  const [activeModule, setActiveModule] = useState<string>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [aiQuery, setAiQuery] = useState('');
  const [aiReply, setAiReply] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [csvTarget, setCsvTarget] = useState<'recycling_centres' | 'organisations'>('recycling_centres');
  const [csvText, setCsvText] = useState(
    'name,address,city,region,materials\nKoramangala Dry Waste Hub,4th Block Koramangala,Bengaluru,Karnataka,Paper|Plastic|Glass'
  );
  const [csvStatus, setCsvStatus] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [reviewerNote, setReviewerNote] = useState('');
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});
  const [prediction, setPrediction] = useState<{
    summary: string;
    assumptions: string[];
    limitations: string[];
    recommendations: string[];
  } | null>(null);
  const [predicting, setPredicting] = useState(false);

  const loadCommandData = async () => {
    try {
      const [overviewRes, healthRes] = await Promise.all([
        apiRequest<AdminOverviewData>('/api/admin/overview'),
        apiRequest<SystemHealthSnapshot>('/api/health'),
      ]);
      setData(overviewRes);
      setHealth(healthRes);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to load command data.');
    }
  };

  useEffect(() => {
    void loadCommandData();
  }, []);

  const handleRunAiCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiQuery.trim()) return;
    setAiLoading(true);
    setAiReply(null);
    try {
      const res = await apiRequest<{ reply: string }>('/api/ai/admin-command', {
        method: 'POST',
        body: JSON.stringify({ query: aiQuery }),
      });
      setAiReply(res.reply);
    } catch (err) {
      setAiReply(err instanceof Error ? err.message : 'AI command failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleVerifyAction = async (id: string, status: 'verified' | 'rejected') => {
    await apiRequest(`/api/eco-actions/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    setStatusMessage(`Eco action ${id} marked ${status}.`);
    await loadCommandData();
  };

  const handleVerifyOrg = async (id: string, status: 'verified' | 'rejected' | 'suspended') => {
    await apiRequest(`/api/organisations/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    setStatusMessage(`Organisation ${id} updated to ${status}.`);
    await loadCommandData();
  };

  const handleVerifyCentre = async (id: string, status: 'verified' | 'rejected') => {
    await apiRequest(`/api/recycling-centres/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    setStatusMessage(`Facility ${id} marked ${status}.`);
    await loadCommandData();
  };

  const handleUpdateUser = async (id: string, role: UserRole, isSuspended: boolean) => {
    await apiRequest(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ role, isSuspended }),
    });
    setStatusMessage(`Updated user ${id}.`);
    await loadCommandData();
  };

  const handleUpdateReportStatus = async (
    id: string,
    status: EnvironmentalReport['status']
  ) => {
    await apiRequest(`/api/reports/${id}/status`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    setStatusMessage(`Issue report ${id} updated to ${status}.`);
    await loadCommandData();
  };

  const handleToggleFlag = async (flag: string, enabled: boolean) => {
    await apiRequest('/api/admin/feature-flags', {
      method: 'POST',
      body: JSON.stringify({ flag, enabled }),
    });
    await loadCommandData();
  };

  const handleIngestCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{
        importRecord: { rowsProcessed: number; rowsFailed: number; fileName: string };
      }>('/api/admin/ingest-csv', {
        method: 'POST',
        body: JSON.stringify({
          fileName: `admin_ingest_${Date.now()}.csv`,
          targetCollection: csvTarget,
          csvText,
        }),
      });
      setCsvStatus(
        `Ingest complete: ${res.importRecord.rowsProcessed} rows imported, ${res.importRecord.rowsFailed} failed.`
      );
      await loadCommandData();
    } catch (err) {
      setCsvStatus(err instanceof Error ? err.message : 'CSV import failed.');
    }
  };

  const handleVerifyPartner = async (
    id: string,
    status: 'verified' | 'rejected' | 'needs_documents' | 'suspended'
  ) => {
    await apiRequest(`/api/partners/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ status, reviewerNotes: reviewerNote }),
    });
    setStatusMessage(`Partner profile ${id} set to ${status}.`);
    setReviewerNote('');
    await loadCommandData();
  };

  const handleRunPrediction = async () => {
    setPredicting(true);
    try {
      const res = await apiRequest<{
        prediction: {
          summary: string;
          assumptions: string[];
          limitations: string[];
          recommendations: string[];
        };
      }>('/api/ai/predict', { method: 'POST' });
      setPrediction(res.prediction);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Prediction failed.');
    } finally {
      setPredicting(false);
    }
  };

  const pendingVerifications =
    (data?.ecoActions.filter((a) => a.verificationStatus === 'pending').length || 0) +
    (data?.organisations.filter((o) => o.verificationStatus === 'pending').length || 0) +
    (data?.partnerProfiles?.filter((p) => p.verificationStatus === 'pending').length || 0) +
    (data?.recyclingCentres.filter((c) => c.verificationStatus === 'pending').length || 0) +
    (data?.environmentalReports.filter((r) => r.status === 'submitted').length || 0);

  return (
    <div className="min-h-screen cyber-grid-bg text-slate-100 flex flex-col">
      {/* Cyber Command Header */}
      <header className="sticky top-0 z-40 border-b border-fuchsia-500/30 bg-[#04060B]/95 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveModule('overview')}
              className="text-lg font-display font-bold tracking-tight text-white flex items-center gap-2 whitespace-nowrap"
            >
              <Shield className="w-5 h-5 text-[#FF35D3]" />
              <span>Green Connect Command Centre</span>
            </button>
            <span className="hidden sm:inline text-xs font-mono text-[#00F5FF]">
              Clearance: {currentUser.role.replace('_', ' ')} · {currentUser.email}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search users, orgs, centres..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-[#080D16] border border-cyan-500/30 text-xs text-white focus:outline-none focus:border-[#00F5FF] w-48 sm:w-64"
              />
            </div>
            <button
              type="button"
              onClick={() => void loadCommandData()}
              className="px-3 py-1.5 rounded-lg border border-cyan-500/30 text-xs font-mono text-cyan-300 hover:bg-cyan-500/10 flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Sync
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="px-3 py-1.5 rounded-lg border border-emerald-500/35 text-xs font-medium text-emerald-300 hover:bg-emerald-500/10"
            >
              User View
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="px-3 py-1.5 rounded-lg border border-rose-500/35 text-xs font-medium text-rose-300 hover:bg-rose-500/10 flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6 flex-1">
        {statusMessage && (
          <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-2.5 text-xs text-cyan-200 flex items-center justify-between">
            <span>{statusMessage}</span>
            <button type="button" onClick={() => setStatusMessage(null)} className="text-slate-400 hover:text-white">
              Dismiss
            </button>
          </div>
        )}

        {/* Top Breadcrumb Navigation Bar when inside a specific module */}
        {activeModule !== 'overview' && (
          <div className="flex flex-wrap items-center justify-between gap-3 holo-panel rounded-xl px-4 py-3">
            <div className="text-xs font-mono text-[#00F5FF]">
              Command Matrix / {COMMAND_MODULES.find((m) => m.code === activeModule)?.title || activeModule}
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('overview')}
              className="px-3 py-1.5 rounded bg-[#00F5FF] text-slate-950 text-xs font-semibold"
            >
              Return to Command Overview
            </button>
          </div>
        )}

        {/* OVERVIEW: Dense Multi-Panel Cybernetic Command Centre */}
        {activeModule === 'overview' && (
          <>
            {/* Row 1: System Resonance (B) + Threat Vectors (C) + Operational Telemetry (E) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Panel B: System Resonance */}
              <div className="lg:col-span-4 holo-panel rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-display font-bold text-white flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#00F5FF]" /> System Resonance
                  </h2>
                  <span className="text-xs font-mono text-emerald-400">
                    {health?.status?.toUpperCase() || 'CHECKING'}
                  </span>
                </div>
                <div className="space-y-2 text-xs font-mono">
                  <div className="flex justify-between border-b border-white/5 pb-1.5">
                    <span className="text-slate-400">Measured DB Latency</span>
                    <span className="text-[#00F5FF] tabular-nums">
                      {health ? `${health.dbLatencyMs} ms` : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-white/5 pb-1.5">
                    <span className="text-slate-400">Storage Backend</span>
                    <span className="text-slate-200">
                      {health?.supabaseConfigured ? 'Supabase Cloud' : 'Local Persistent Store'}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-white/5 pb-1.5">
                    <span className="text-slate-400">Gemini AI Engine</span>
                    <span className={health?.geminiConfigured ? 'text-emerald-400' : 'text-amber-300'}>
                      {health?.geminiConfigured ? 'Active (Server-side)' : 'Key Not Set'}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-white/5 pb-1.5">
                    <span className="text-slate-400">AQI & Weather Providers</span>
                    <span className="text-emerald-400">
                      {[
                        health?.iqAirConfigured ? 'IQAir' : null,
                        health?.waqiConfigured ? 'WAQI' : null,
                        health?.openWeatherConfigured ? 'OpenWeather' : null,
                        health?.weatherApiConfigured ? 'WeatherAPI' : null,
                        health?.openAqConfigured ? 'OpenAQ' : null,
                      ]
                        .filter(Boolean)
                        .join(', ') || 'Open-Meteo Free Live'}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-white/5 pb-1.5">
                    <span className="text-slate-400">Maps & Geocoding</span>
                    <span className="text-slate-200">
                      {health?.mapsConfigured
                        ? 'Google Maps'
                        : health?.alternativeGeoConfigured
                        ? 'LocationIQ / Geoapify'
                        : 'Canvas + Open-Meteo Geo'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Server Uptime</span>
                    <span className="text-slate-200 tabular-nums">
                      {health ? `${health.uptimeSeconds}s` : '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Panel C: Threat Vectors */}
              <div className="lg:col-span-4 holo-panel-magenta rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-display font-bold text-white flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#FF35D3]" /> Threat Vectors & Security
                  </h2>
                  <span className="text-xs font-mono text-[#FF35D3] tabular-nums">
                    {data?.securityEvents.length || 0} events
                  </span>
                </div>
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1 text-xs">
                  {data?.securityEvents.length ? (
                    data.securityEvents.slice(0, 8).map((ev) => (
                      <div key={ev.id} className="p-2 rounded bg-[#07050F] border border-fuchsia-500/20">
                        <div className="flex justify-between font-mono text-[11px]">
                          <span className="text-[#FF35D3]">{ev.eventType}</span>
                          <span className="text-slate-500">{new Date(ev.timestamp).toLocaleTimeString()}</span>
                        </div>
                        <div className="text-slate-300 mt-0.5">{ev.detail}</div>
                        <div className="text-slate-500 text-[11px]">Actor: {ev.actor}</div>
                      </div>
                    ))
                  ) : (
                    <div className="text-slate-400 py-6 text-center font-mono">
                      Zero security anomalies recorded. Duplicate checks & RBAC active.
                    </div>
                  )}
                </div>
              </div>

              {/* Panel E: Real-Time Operational Counters */}
              <div className="lg:col-span-4 holo-panel rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-display font-bold text-white flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-emerald-400" /> Operational Status
                  </h2>
                  <span className="text-xs font-mono text-amber-300 tabular-nums">
                    {pendingVerifications} pending review
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
                  <div className="p-2.5 rounded bg-[#060B14] border border-cyan-500/15">
                    <div className="text-slate-400">Users</div>
                    <div className="text-lg font-bold text-white tabular-nums">{data?.users.length || 0}</div>
                  </div>
                  <div className="p-2.5 rounded bg-[#060B14] border border-cyan-500/15">
                    <div className="text-slate-400">Organisations</div>
                    <div className="text-lg font-bold text-[#00F5FF] tabular-nums">{data?.organisations.length || 0}</div>
                  </div>
                  <div className="p-2.5 rounded bg-[#060B14] border border-cyan-500/15">
                    <div className="text-slate-400">Eco Actions</div>
                    <div className="text-lg font-bold text-emerald-400 tabular-nums">{data?.ecoActions.length || 0}</div>
                  </div>
                  <div className="p-2.5 rounded bg-[#060B14] border border-cyan-500/15">
                    <div className="text-slate-400">Issue Reports</div>
                    <div className="text-lg font-bold text-[#FF35D3] tabular-nums">{data?.environmentalReports.length || 0}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Panel D: Neural Network Matrix */}
            <section className="holo-panel rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-display font-bold text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#00F5FF]" /> Neural Network Processing Matrix
                </h2>
                <span className="text-xs font-mono text-slate-400">Select any pipeline node to inspect its live module</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
                {[
                  {
                    layer: 'INPUT LAYER',
                    color: 'border-cyan-500/35 text-[#00F5FF]',
                    nodes: [
                      { label: 'User Activity Feed', target: 'users' },
                      { label: 'Organisation Stream', target: 'organisations' },
                      { label: 'Recycling Data Feed', target: 'recycling' },
                      { label: 'Environmental Reports', target: 'moderation' },
                    ],
                  },
                  {
                    layer: 'PROCESSING LAYER',
                    color: 'border-fuchsia-500/35 text-[#FF35D3]',
                    nodes: [
                      { label: 'Verification Engine', target: 'verification' },
                      { label: 'Campaign Processor', target: 'campaigns' },
                      { label: 'Participation Processor', target: 'volunteers' },
                      { label: 'Material Classification', target: 'ai' },
                    ],
                  },
                  {
                    layer: 'ANALYTICS LAYER',
                    color: 'border-emerald-500/35 text-emerald-300',
                    nodes: [
                      { label: 'Environmental Intelligence', target: 'analytics' },
                      { label: 'Participation Analytics', target: 'rewards' },
                      { label: 'Fraud & Duplicate Check', target: 'rewards' },
                      { label: 'Impact Analysis', target: 'analytics' },
                    ],
                  },
                  {
                    layer: 'EXECUTION LAYER',
                    color: 'border-violet-500/35 text-violet-300',
                    nodes: [
                      { label: 'Command Dispatch', target: 'ai' },
                      { label: 'Notification Orchestrator', target: 'notifications' },
                      { label: 'Data Ingest & CSV', target: 'database' },
                      { label: 'Audit & Feature Control', target: 'settings' },
                    ],
                  },
                ].map((col) => (
                  <div key={col.layer} className="rounded-lg bg-[#050912] border border-white/10 p-3 space-y-2">
                    <div className={`font-mono font-bold text-[11px] ${col.color}`}>{col.layer}</div>
                    <div className="space-y-1.5">
                      {col.nodes.map((node) => (
                        <button
                          key={node.label}
                          type="button"
                          onClick={() => setActiveModule(node.target)}
                          className="w-full text-left px-2.5 py-2 rounded bg-[#0A101D] border border-white/5 hover:border-[#00F5FF]/50 text-slate-200 hover:text-white transition-colors"
                        >
                          {node.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Panel F: 15 Command Module Cards */}
            <section className="space-y-3">
              <h2 className="text-sm font-display font-bold text-white uppercase tracking-wider">
                Command Modules (01 — 15)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
                {COMMAND_MODULES.filter((m) =>
                  searchQuery
                    ? m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      m.desc.toLowerCase().includes(searchQuery.toLowerCase())
                    : true
                ).map((mod) => (
                  <div
                    key={mod.id}
                    className="holo-panel rounded-xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="text-xs font-mono text-[#00F5FF] font-semibold">{mod.title}</div>
                      <p className="text-xs text-slate-400 leading-relaxed">{mod.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveModule(mod.code)}
                      className="w-full py-1.5 rounded bg-cyan-500/15 border border-cyan-500/40 text-[#00F5FF] font-mono text-xs font-bold hover:bg-[#00F5FF] hover:text-slate-950 transition-colors"
                    >
                      ENTER
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Row 4: AI Command Assistant + Data Ingest Centre (G) + Live Transmission Panel (H) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* AI Command Assistant */}
              <div className="lg:col-span-4 holo-panel rounded-xl p-5 space-y-3 flex flex-col">
                <h2 className="text-sm font-display font-bold text-white flex items-center gap-2">
                  <Bot className="w-4 h-4 text-[#00F5FF]" /> AI Command Assistant
                </h2>
                <form onSubmit={handleRunAiCommand} className="space-y-2.5">
                  <textarea
                    rows={2}
                    value={aiQuery}
                    onChange={(e) => setAiQuery(e.target.value)}
                    placeholder="Ask: Which organisations have pending verification? Or summarise active campaigns..."
                    className="w-full rounded-lg bg-[#050912] border border-cyan-500/30 p-2.5 text-xs text-white focus:outline-none focus:border-[#00F5FF]"
                  />
                  <button
                    type="submit"
                    disabled={aiLoading}
                    className="w-full py-2 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {aiLoading ? 'Querying Live DB...' : 'Execute Admin Query'}
                  </button>
                </form>
                <div className="flex-1 rounded-lg bg-[#04070E] border border-white/10 p-3 text-xs text-slate-300 whitespace-pre-wrap max-h-48 overflow-y-auto">
                  {aiReply || 'Authorized server-side Gemini intelligence ready. Queries never bypass RBAC.'}
                </div>
              </div>

              {/* Panel G: Data Ingest Centre */}
              <div className="lg:col-span-4 holo-panel rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-display font-bold text-white flex items-center gap-2">
                  <Upload className="w-4 h-4 text-[#FF35D3]" /> Data Ingest & Export Centre
                </h2>
                <form onSubmit={handleIngestCsv} className="space-y-2.5">
                  <div className="flex gap-2">
                    <select
                      value={csvTarget}
                      onChange={(e) => setCsvTarget(e.target.value as 'recycling_centres' | 'organisations')}
                      className="flex-1 rounded bg-[#050912] border border-cyan-500/30 px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="recycling_centres">Import Recycling Centres</option>
                      <option value="organisations">Import Organisations</option>
                    </select>
                    <label className="px-2.5 py-1.5 rounded border border-cyan-500/30 text-xs text-cyan-300 cursor-pointer hover:bg-cyan-500/10">
                      Load CSV
                      <input
                        type="file"
                        accept=".csv,text/csv"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => setCsvText(String(reader.result || ''));
                          reader.readAsText(file);
                        }}
                      />
                    </label>
                  </div>
                  <textarea
                    rows={3}
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    className="w-full rounded bg-[#050912] border border-cyan-500/30 p-2 font-mono text-[11px] text-slate-200"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded bg-[#FF35D3] text-slate-950 font-semibold text-xs"
                    >
                      Validate & Import CSV
                    </button>
                    <a
                      href="/api/admin/export/eco_actions"
                      className="px-3 py-1.5 rounded border border-cyan-500/35 text-xs text-cyan-300 flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" /> Export Actions CSV
                    </a>
                  </div>
                </form>
                {csvStatus && <div className="text-xs text-emerald-300 font-mono">{csvStatus}</div>}
              </div>

              {/* Panel H: Live Transmission Panel */}
              <div className="lg:col-span-4 holo-panel rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-display font-bold text-white flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-emerald-400" /> Live Transmission Log
                </h2>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1 font-mono text-[11px]">
                  {(data?.auditLogs || []).slice(0, 20).map((log) => (
                    <div key={log.id} className="p-2 rounded bg-[#050810] border border-white/5">
                      <div className="flex justify-between text-slate-500">
                        <span className="text-[#00F5FF]">[{log.category.toUpperCase()}]</span>
                        <span>{new Date(log.timestamp).toLocaleTimeString()}</span>
                      </div>
                      <div className="text-slate-200 mt-0.5">{log.event}</div>
                      <div className="text-slate-500">{log.actorEmail}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {/* MODULE DETAIL VIEWS */}
        {activeModule === 'users' && data && (
          <div className="holo-panel rounded-xl p-5 space-y-4">
            <h2 className="text-lg font-display font-bold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-[#00F5FF]" /> 01. User Management ({data.users.length})
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-cyan-500/20 text-slate-400 font-mono">
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2 pr-3">City</th>
                    <th className="py-2 pr-3">Points</th>
                    <th className="py-2 pr-3">Role</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {data.users
                    .filter((u) =>
                      searchQuery
                        ? u.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          u.email.toLowerCase().includes(searchQuery.toLowerCase())
                        : true
                    )
                    .map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-3 text-white font-medium">{u.fullName}</td>
                        <td className="py-2.5 pr-3 font-mono text-slate-300">{u.email}</td>
                        <td className="py-2.5 pr-3 text-slate-400">{u.city}</td>
                        <td className="py-2.5 pr-3 font-mono text-[#00F5FF] tabular-nums">{u.ecoPoints}</td>
                        <td className="py-2.5 pr-3">
                          <select
                            value={u.role}
                            onChange={(e) => void handleUpdateUser(u.id, e.target.value as UserRole, u.isSuspended)}
                            className="bg-[#050810] border border-cyan-500/30 rounded px-2 py-1 text-xs text-white"
                          >
                            <option value="individual_user">Individual User</option>
                            <option value="volunteer">Volunteer</option>
                            <option value="student">Student</option>
                            <option value="teacher">Teacher</option>
                            <option value="organisation_admin">Organisation Admin</option>
                            <option value="recycling_partner">Recycling Partner</option>
                            <option value="verified_partner">Verified Partner</option>
                            <option value="platform_admin">Platform Admin</option>
                            <option value="super_admin">Super Admin</option>
                          </select>
                        </td>
                        <td className="py-2.5">
                          <button
                            type="button"
                            onClick={() => void handleUpdateUser(u.id, u.role, !u.isSuspended)}
                            className={`px-2.5 py-1 rounded text-xs font-mono ${
                              u.isSuspended
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            }`}
                          >
                            {u.isSuspended ? 'Suspended (Restore)' : 'Active (Suspend)'}
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeModule === 'organisations' && data && (
          <div className="space-y-5">
            <div className="holo-panel rounded-xl p-5 space-y-4">
              <h2 className="text-lg font-display font-bold text-white">02. Organisation Verification ({data.organisations.length})</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.organisations.map((org) => (
                  <div key={org.id} className="p-4 rounded-lg bg-[#050912] border border-cyan-500/20 space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <div className="font-semibold text-white">{org.name}</div>
                        <div className="text-xs text-slate-400">
                          {org.orgType.toUpperCase()} · {org.city} · {org.contactEmail}
                        </div>
                      </div>
                      <span className="text-xs font-mono text-[#00F5FF]">{org.verificationStatus}</span>
                    </div>
                    <p className="text-xs text-slate-400">{org.description}</p>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleVerifyOrg(org.id, 'verified')}
                        className="px-3 py-1 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleVerifyOrg(org.id, 'rejected')}
                        className="px-3 py-1 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleVerifyOrg(org.id, 'suspended')}
                        className="px-3 py-1 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs"
                      >
                        Suspend
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="holo-panel rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-display font-bold text-white">
                  Partner Applications & Compliance ({data.partnerProfiles?.length || 0})
                </h2>
                <input
                  value={reviewerNote}
                  onChange={(e) => setReviewerNote(e.target.value)}
                  placeholder="Optional reviewer notes for partner decision..."
                  className="rounded bg-[#050912] border border-cyan-500/30 px-3 py-1.5 text-xs text-white w-72"
                />
              </div>
              {(data.partnerProfiles || []).length === 0 ? (
                <p className="text-xs text-slate-400">No partner verification applications submitted yet.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(data.partnerProfiles || []).map((partner) => (
                    <div key={partner.id} className="p-4 rounded-lg bg-[#050912] border border-fuchsia-500/25 space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="font-semibold text-white">{partner.organisationName}</span>
                        <span className="font-mono text-[#FF35D3]">{partner.verificationStatus}</span>
                      </div>
                      <div className="text-slate-400">
                        {partner.contactEmail} · {partner.contactPhone} · Areas: {partner.operatingAreas.join(', ')}
                      </div>
                      {partner.documentUrl && (
                        <a href={partner.documentUrl} target="_blank" rel="noreferrer" className="text-[#00F5FF] underline inline-block">
                          Inspect Submitted Document ({partner.documentName || 'Attachment'})
                        </a>
                      )}
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button type="button" onClick={() => void handleVerifyPartner(partner.id, 'verified')} className="px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300">Verify</button>
                        <button type="button" onClick={() => void handleVerifyPartner(partner.id, 'needs_documents')} className="px-2.5 py-1 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300">Needs Docs</button>
                        <button type="button" onClick={() => void handleVerifyPartner(partner.id, 'rejected')} className="px-2.5 py-1 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300">Reject</button>
                        <button type="button" onClick={() => void handleVerifyPartner(partner.id, 'suspended')} className="px-2.5 py-1 rounded bg-slate-700 text-slate-200">Suspend</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {(activeModule === 'recycling' || activeModule === 'verification') && data && (
          <div className="space-y-5">
            <div className="holo-panel rounded-xl p-5 space-y-3">
              <h2 className="text-lg font-display font-bold text-white">Eco Actions Evidence Verification Queue</h2>
              {data.ecoActions.length === 0 ? (
                <p className="text-xs text-slate-400">No eco actions submitted yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.ecoActions.map((act) => (
                    <div
                      key={act.id}
                      className="p-3.5 rounded-lg bg-[#050912] border border-cyan-500/20 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-1 text-xs">
                        <div className="font-semibold text-white">
                          {act.userName} · {act.actionType} ({act.quantityKg} kg {act.materialCategory})
                        </div>
                        <div className="text-slate-400">
                          {act.description} · Date: {act.actionDate} · Status: {act.verificationStatus}
                        </div>
                      </div>
                      {act.verificationStatus === 'pending' && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void handleVerifyAction(act.id, 'verified')}
                            className="px-3 py-1.5 rounded bg-emerald-500 text-slate-950 font-semibold text-xs flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Verify & Award Points
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleVerifyAction(act.id, 'rejected')}
                            className="px-3 py-1.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="holo-panel rounded-xl p-5 space-y-3">
              <h2 className="text-lg font-display font-bold text-white">Recycling Facilities Verification</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.recyclingCentres.map((rc) => (
                  <div key={rc.id} className="p-3.5 rounded-lg bg-[#050912] border border-cyan-500/20 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="font-semibold text-white">{rc.name}</span>
                      <span className="font-mono text-[#00F5FF]">{rc.verificationStatus}</span>
                    </div>
                    <div className="text-slate-400">{rc.address}, {rc.city}</div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleVerifyCentre(rc.id, 'verified')}
                        className="px-3 py-1 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300"
                      >
                        Verify Facility
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleVerifyCentre(rc.id, 'rejected')}
                        className="px-3 py-1 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {(activeModule === 'moderation' || activeModule === 'notifications') && data && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="holo-panel rounded-xl p-5 space-y-3">
              <h2 className="text-base font-display font-bold text-white">Environmental Issue Reports</h2>
              {data.environmentalReports.length === 0 ? (
                <p className="text-xs text-slate-400">No issue reports filed yet.</p>
              ) : (
                data.environmentalReports.map((rep) => (
                  <div key={rep.id} className="p-3 rounded-lg bg-[#050912] border border-cyan-500/20 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="font-semibold text-white">{rep.category} — {rep.city}</span>
                      <span className="font-mono text-[#FF35D3]">{rep.status}</span>
                    </div>
                    <p className="text-slate-400">{rep.description} ({rep.locationText})</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(['under_review', 'verified', 'in_progress', 'resolved', 'rejected'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => void handleUpdateReportStatus(rep.id, st)}
                          className="px-2 py-1 rounded border border-cyan-500/25 text-slate-300 hover:border-[#00F5FF] hover:text-white"
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

              <div className="holo-panel rounded-xl p-5 space-y-3">
                <h2 className="text-base font-display font-bold text-white">Support Tickets ({data.supportTickets.length})</h2>
                {data.supportTickets.length === 0 ? (
                  <p className="text-xs text-slate-400">No open support tickets.</p>
                ) : (
                  data.supportTickets.map((t) => (
                    <div key={t.id} className="p-3 rounded-lg bg-[#050912] border border-cyan-500/20 space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="font-semibold text-white">{t.subject} ({t.userName})</span>
                        <span className="font-mono text-[#00F5FF]">{t.status}</span>
                      </div>
                      <p className="text-slate-400">{t.message}</p>
                      <div className="flex gap-2">
                        <input
                          value={ticketReplies[t.id] || ''}
                          onChange={(e) => setTicketReplies({ ...ticketReplies, [t.id]: e.target.value })}
                          placeholder="Write admin reply..."
                          className="flex-1 rounded bg-[#070C17] border border-cyan-500/30 px-2.5 py-1 text-white"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            await apiRequest(`/api/support/${t.id}/reply`, {
                              method: 'POST',
                              body: JSON.stringify({
                                reply: ticketReplies[t.id]?.trim() || 'Reviewed and resolved by Platform Administration.',
                                status: 'resolved',
                              }),
                            });
                            await loadCommandData();
                          }}
                          className="px-3 py-1 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 whitespace-nowrap"
                        >
                          Send & Resolve
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

        {(activeModule === 'settings' || activeModule === 'api' || activeModule === 'database') && data && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="holo-panel rounded-xl p-5 space-y-3">
                <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
                  <Settings className="w-4 h-4 text-[#00F5FF]" /> Feature Management & Integration Matrix
                </h2>
                <div className="space-y-2 text-xs">
                  {Object.entries(data.featureFlags).map(([flag, enabled]) => (
                    <div key={flag} className="flex items-center justify-between p-2.5 rounded bg-[#050912] border border-white/10">
                      <span className="font-mono text-slate-200">{flag}</span>
                      <button
                        type="button"
                        onClick={() => void handleToggleFlag(flag, !enabled)}
                        className={`px-3 py-1 rounded font-mono font-semibold ${
                          enabled ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {enabled ? 'ENABLED' : 'DISABLED'}
                      </button>
                    </div>
                  ))}
                </div>
                <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-2 text-[11px] font-mono">
                  <div className="p-2 rounded bg-[#050912]">Supabase DB: {health?.supabaseConfigured ? 'Connected' : 'Local Fallback'}</div>
                  <div className="p-2 rounded bg-[#050912]">S3 / e2 Storage: {health?.s3StorageConfigured ? 'Configured' : 'Local /api/storage'}</div>
                  <div className="p-2 rounded bg-[#050912]">Gemini AI: {health?.geminiConfigured ? 'Configured' : 'Missing Key'}</div>
                  <div className="p-2 rounded bg-[#050912]">IQAir AQI: {health?.iqAirConfigured ? 'Keyed (Primary)' : 'Open-Meteo Fallback'}</div>
                  <div className="p-2 rounded bg-[#050912]">Weather Feeds: {[health?.openWeatherConfigured && 'OpenWeather', health?.weatherApiConfigured && 'WeatherAPI', health?.waqiConfigured && 'WAQI', health?.openAqConfigured && 'OpenAQ'].filter(Boolean).join(', ') || 'Open-Meteo Free'}</div>
                  <div className="p-2 rounded bg-[#050912]">Maps / Geo: {health?.mapsConfigured ? 'Google Maps' : health?.alternativeGeoConfigured ? 'LocationIQ/Geoapify' : 'Canvas + Open-Meteo'}</div>
                </div>
              </div>

              <div className="holo-panel rounded-xl p-5 space-y-3">
                <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
                  <Database className="w-4 h-4 text-[#FF35D3]" /> Database Records & CSV Exports
                </h2>
                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
                  <div className="p-2 rounded bg-[#050912]">users: {data.users.length}</div>
                  <div className="p-2 rounded bg-[#050912]">orgs: {data.organisations.length}</div>
                  <div className="p-2 rounded bg-[#050912]">partners: {data.partnerProfiles?.length || 0}</div>
                  <div className="p-2 rounded bg-[#050912]">centres: {data.recyclingCentres.length}</div>
                  <div className="p-2 rounded bg-[#050912]">actions: {data.ecoActions.length}</div>
                  <div className="p-2 rounded bg-[#050912]">trees: {data.treeRegistry?.length || 0}</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { key: 'eco_actions', label: 'Eco Actions' },
                    { key: 'organisations', label: 'Organisations' },
                    { key: 'recycling_centres', label: 'Centres' },
                    { key: 'reports', label: 'Issue Reports' },
                    { key: 'volunteer_records', label: 'Volunteer Logs' },
                    { key: 'users', label: 'Users' },
                  ].map((ds) => (
                    <a
                      key={ds.key}
                      href={`/api/admin/export/${ds.key}`}
                      className="px-2.5 py-1.5 rounded border border-cyan-500/35 text-xs text-cyan-300 flex items-center gap-1"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" /> {ds.label}
                    </a>
                  ))}
                </div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
                  {data.importHistory.map((imp) => (
                    <div key={imp.id} className="p-2 rounded bg-[#050912] border border-white/10 font-mono">
                      <span className="text-white">{imp.fileName}</span> → {imp.targetCollection} ({imp.rowsProcessed} ok / {imp.rowsFailed} err)
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="holo-panel rounded-xl p-5 space-y-3">
              <h2 className="text-base font-display font-bold text-white">12. Live API Endpoint Telemetry ({data.apiMonitoringLogs?.length || 0} calls)</h2>
              <div className="max-h-56 overflow-y-auto space-y-1 font-mono text-[11px]">
                {(data.apiMonitoringLogs || []).slice(0, 25).map((l) => (
                  <div key={l.id} className="flex items-center justify-between p-2 rounded bg-[#050912] border border-white/5">
                    <span className="text-[#00F5FF]">{l.method} {l.endpoint}</span>
                    <span className="text-slate-300 tabular-nums">HTTP {l.statusCode} · {l.latencyMs}ms · {new Date(l.timestamp).toLocaleTimeString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeModule === 'campaigns' && data && (
          <div className="holo-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-display font-bold text-white">04. Campaign Control ({data.campaigns.length})</h2>
              <button type="button" onClick={() => onNavigate('campaigns')} className="px-3 py-1.5 rounded bg-[#00F5FF] text-slate-950 text-xs font-semibold">Open Campaign Studio</button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.campaigns.map((camp) => (
                <div key={camp.id} className="p-4 rounded-lg bg-[#050912] border border-cyan-500/20 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="font-semibold text-white">{camp.title}</span>
                    <span className="font-mono text-[#FF35D3]">{camp.status}</span>
                  </div>
                  <div className="text-slate-400">{camp.city} · {camp.registeredUserIds.length}/{camp.volunteerCapacity} registered · {camp.checkedInUserIds.length} checked-in</div>
                  <div className="flex gap-2">
                    {(['active', 'completed', 'cancelled'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/campaigns/${camp.id}/status`, { method: 'POST', body: JSON.stringify({ status: st }) });
                          await loadCommandData();
                        }}
                        className="px-2.5 py-1 rounded border border-cyan-500/30 text-slate-200 hover:border-[#00F5FF]"
                      >
                        Set {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeModule === 'volunteers' && data && (
          <div className="holo-panel rounded-xl p-5 space-y-4">
            <h2 className="text-lg font-display font-bold text-white">05. Volunteer Control & Hours Verification ({data.volunteerRecords.length})</h2>
            <div className="space-y-2.5">
              {data.volunteerRecords.length === 0 ? (
                <p className="text-xs text-slate-400">No volunteer logs recorded yet.</p>
              ) : (
                data.volunteerRecords.map((v) => (
                  <div key={v.id} className="p-3.5 rounded-lg bg-[#050912] border border-cyan-500/20 flex flex-wrap justify-between items-center gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-white">{v.userName} · {v.hours} hrs · {v.campaignTitle}</div>
                      <div className="text-slate-400">{v.activitySummary} · Status: {v.verificationStatus}</div>
                    </div>
                    {v.verificationStatus === 'pending' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await apiRequest(`/api/volunteers/${v.id}/verify`, { method: 'POST', body: JSON.stringify({ status: 'verified' }) });
                            await loadCommandData();
                          }}
                          className="px-3 py-1 rounded bg-emerald-500 text-slate-950 font-semibold"
                        >
                          Verify Hours
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiRequest(`/api/volunteers/${v.id}/verify`, { method: 'POST', body: JSON.stringify({ status: 'rejected' }) });
                            await loadCommandData();
                          }}
                          className="px-3 py-1 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {(activeModule === 'analytics' || activeModule === 'ai') && data && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="holo-panel rounded-xl p-4">
                <div className="text-xs text-slate-400">Verified Material Volume</div>
                <div className="text-2xl font-mono font-bold text-[#00F5FF] tabular-nums mt-1">
                  {data.ecoActions.filter((a) => a.verificationStatus === 'verified').reduce((s, a) => s + a.quantityKg, 0).toFixed(2)} kg
                </div>
              </div>
              <div className="holo-panel rounded-xl p-4">
                <div className="text-xs text-slate-400">Pending Verification Volume</div>
                <div className="text-2xl font-mono font-bold text-amber-300 tabular-nums mt-1">
                  {data.ecoActions.filter((a) => a.verificationStatus === 'pending').reduce((s, a) => s + a.quantityKg, 0).toFixed(2)} kg
                </div>
              </div>
              <div className="holo-panel rounded-xl p-4">
                <div className="text-xs text-slate-400">Duplicate Blocks Logged</div>
                <div className="text-2xl font-mono font-bold text-[#FF35D3] tabular-nums mt-1">
                  {data.securityEvents.filter((s) => s.eventType === 'duplicate_submission').length}
                </div>
              </div>
              <div className="holo-panel rounded-xl p-4">
                <div className="text-xs text-slate-400">Tree Survival Confirmed</div>
                <div className="text-2xl font-mono font-bold text-emerald-400 tabular-nums mt-1">
                  {(data.treeRegistry || []).filter((t) => t.survivalStatus === 'confirmed_surviving').length} / {data.treeRegistry?.length || 0}
                </div>
              </div>
            </div>

            <div className="holo-panel rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-display font-bold text-white flex items-center gap-2">
                  <Bot className="w-5 h-5 text-[#00F5FF]" /> 07. Gemini Environmental Prediction & Data Quality Monitor
                </h2>
                <button
                  type="button"
                  onClick={() => void handleRunPrediction()}
                  disabled={predicting}
                  className="px-4 py-2 rounded-lg bg-[#00F5FF] text-slate-950 text-xs font-semibold"
                >
                  {predicting ? 'Running Prediction...' : 'Run Grounded AI Prediction'}
                </button>
              </div>
              {prediction && (
                <div className="p-4 rounded-lg bg-[#050912] border border-cyan-500/25 space-y-2 text-xs">
                  <div className="text-slate-200">{prediction.summary}</div>
                  <div className="text-amber-300 font-mono">Limitations: {prediction.limitations.join(' · ')}</div>
                  <div className="text-emerald-300">Recommendations: {prediction.recommendations.join(' · ')}</div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeModule === 'rewards' && data && (
          <div className="holo-panel rounded-xl p-5 space-y-4">
            <h2 className="text-lg font-display font-bold text-white">09. Eco Rewards Ledger & Weekly/Monthly Challenges</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="text-xs font-mono text-[#00F5FF]">Top Points Earners (Verified Only)</div>
                {[...data.users].sort((a, b) => b.ecoPoints - a.ecoPoints).slice(0, 10).map((u, idx) => (
                  <div key={u.id} className="p-2.5 rounded bg-[#050912] border border-white/10 flex justify-between text-xs">
                    <span>#{idx + 1} {u.fullName} ({u.role})</span>
                    <span className="font-mono text-[#00F5FF] tabular-nums">{u.ecoPoints} pts</span>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <div className="text-xs font-mono text-[#FF35D3]">Active Platform Challenges</div>
                {(data.ecoChallenges || []).map((ch) => (
                  <div key={ch.id} className="p-3 rounded bg-[#050912] border border-fuchsia-500/20 text-xs space-y-1">
                    <div className="font-semibold text-white">{ch.title} ({ch.cadence})</div>
                    <div className="text-slate-400">{ch.description} · +{ch.rewardPoints} pts · {ch.participantIds.length} participants</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeModule === 'network' && data && (
          <div className="holo-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-display font-bold text-white flex items-center gap-2">
                <Globe className="w-5 h-5 text-[#00F5FF]" /> 11. Global Green Network Spatial Graph
              </h2>
              <button type="button" onClick={() => onNavigate('global-network')} className="px-3 py-1.5 rounded bg-[#00F5FF] text-slate-950 text-xs font-semibold">Open Neural Eco Network</button>
            </div>
            <HolographicGlobe
              nodes={[
                ...data.recyclingCentres.map((c) => ({ id: c.id, label: c.name, kind: 'centre' as const, city: c.city, country: c.country, lat: c.lat, lng: c.lng, meta: c.verificationStatus })),
                ...data.organisations.map((o) => ({ id: o.id, label: o.name, kind: 'organisation' as const, city: o.city, country: o.country, lat: o.lat, lng: o.lng, meta: o.orgType })),
                ...data.campaigns.map((cp) => ({ id: cp.id, label: cp.title, kind: 'campaign' as const, city: cp.city, country: 'India', lat: cp.lat, lng: cp.lng, meta: cp.status })),
              ] satisfies GlobeNode[]}
            />
          </div>
        )}
      </main>
    </div>
  );
};
