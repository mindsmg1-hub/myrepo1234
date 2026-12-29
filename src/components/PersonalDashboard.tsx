import React, { useState } from 'react';
import {
  Award,
  Bot,
  Calendar,
  CheckCircle2,
  Compass,
  FileText,
  GraduationCap,
  HeartHandshake,
  Leaf,
  MapPin,
  Plus,
  Recycle,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type {
  Campaign,
  EcoAction,
  NotificationItem,
  Organisation,
  RecyclingCentre,
  UserProfile,
  VolunteerRecord,
} from '../types.ts';
import { ROLE_LABELS } from '../types.ts';

export interface WorkspaceSnapshot {
  user: UserProfile;
  organisations: Organisation[];
  recyclingCentres: RecyclingCentre[];
  campaigns: Campaign[];
  ecoActions: EcoAction[];
  allVerifiedActionsCount: number;
  volunteerRecords: VolunteerRecord[];
  notifications: NotificationItem[];
  leaderboard: {
    id: string;
    fullName: string;
    role: string;
    city: string;
    ecoPoints: number;
    level: number;
  }[];
}

interface PersonalDashboardProps {
  workspace: WorkspaceSnapshot;
  onNavigate: (view: string) => void;
  onRefresh: () => Promise<void>;
}

export const PersonalDashboard: React.FC<PersonalDashboardProps> = ({
  workspace,
  onNavigate,
  onRefresh,
}) => {
  const { user, ecoActions, campaigns, recyclingCentres, organisations, volunteerRecords, leaderboard } =
    workspace;

  const [orgName, setOrgName] = useState('');
  const [orgType, setOrgType] = useState<'school' | 'college' | 'apartment' | 'ngo' | 'company' | 'rwa'>('school');
  const [orgDesc, setOrgDesc] = useState('');
  const [orgMsg, setOrgMsg] = useState<string | null>(null);

  const verifiedActions = ecoActions.filter((a) => a.verificationStatus === 'verified');
  const verifiedKg = verifiedActions.reduce((s, a) => s + a.quantityKg, 0);
  const completedCampaigns = campaigns.filter((c) => c.checkedInUserIds.includes(user.id)).length;
  const totalVolunteerHours = volunteerRecords
    .filter((v) => v.userId === user.id && v.verificationStatus === 'verified')
    .reduce((s, v) => s + v.hours, 0);

  const myOrg = organisations.find((o) => o.id === user.organisationId);

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/organisations', {
        method: 'POST',
        body: JSON.stringify({
          name: orgName,
          orgType,
          city: user.city,
          region: user.region,
          contactEmail: user.email,
          description: orgDesc,
        }),
      });
      setOrgName('');
      setOrgDesc('');
      setOrgMsg('Organisation registered and queued for verification.');
      await onRefresh();
    } catch (err) {
      setOrgMsg(err instanceof Error ? err.message : 'Failed to register organisation.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Spacious Welcome Banner — Distinct from Admin Command Centre */}
      <div className="holo-panel rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-mono text-[#00F5FF]">
            {ROLE_LABELS[user.role]} · {user.city}, {user.region}
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-white">
            Welcome back, {user.fullName}
          </h1>
          <p className="text-sm text-slate-400">
            Your personal sustainability control centre — track verified actions, join local initiatives, and build your Eco Passport.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('eco-tracker')}
            className="px-4 py-2.5 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold text-xs flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Log Eco Action
          </button>
          <button
            type="button"
            onClick={() => onNavigate('waste-identifier')}
            className="px-4 py-2.5 rounded-lg border border-[#FF35D3]/50 text-[#FF35D3] font-semibold text-xs flex items-center gap-1.5 hover:bg-[#FF35D3]/10"
          >
            <Bot className="w-4 h-4" /> Identify Waste Photo
          </button>
          <button
            type="button"
            onClick={() => onNavigate('passport')}
            className="px-4 py-2.5 rounded-lg border border-emerald-500/40 text-emerald-300 font-semibold text-xs flex items-center gap-1.5 hover:bg-emerald-500/10"
          >
            <ShieldCheck className="w-4 h-4" /> Eco Passport
          </button>
        </div>
      </div>

      {/* Role-Specific Context Strip for Organisation, Student/Teacher, or Volunteer */}
      {(user.role === 'organisation_admin' || myOrg) && (
        <div className="holo-panel-magenta rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-mono text-[#FF35D3]">ORGANISATION CONTROL WORKSPACE</div>
              <h2 className="text-lg font-display font-bold text-white">
                {myOrg ? myOrg.name : 'Register Your School, Apartment, NGO, or Company'}
              </h2>
            </div>
            {myOrg && (
              <span className="text-xs font-mono text-[#00F5FF]">
                Status: {myOrg.verificationStatus} · {myOrg.memberCount} members · {myOrg.totalKgCollected} kg verified
              </span>
            )}
          </div>
          {!myOrg ? (
            <form onSubmit={handleCreateOrg} className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="Organisation / School / RWA Name"
                className="rounded-lg bg-[#050810] border border-fuchsia-500/35 px-3 py-2 text-xs text-white"
              />
              <select
                value={orgType}
                onChange={(e) => setOrgType(e.target.value as typeof orgType)}
                className="rounded-lg bg-[#050810] border border-fuchsia-500/35 px-3 py-2 text-xs text-white"
              >
                <option value="school">School</option>
                <option value="college">College</option>
                <option value="apartment">Apartment / RWA</option>
                <option value="ngo">NGO</option>
                <option value="company">Company</option>
              </select>
              <input
                type="text"
                value={orgDesc}
                onChange={(e) => setOrgDesc(e.target.value)}
                placeholder="Short mission summary"
                className="rounded-lg bg-[#050810] border border-fuchsia-500/35 px-3 py-2 text-xs text-white"
              />
              <button type="submit" className="rounded-lg bg-[#FF35D3] text-slate-950 font-semibold text-xs py-2 px-4">
                Register Organisation
              </button>
            </form>
          ) : (
            <div className="flex flex-wrap gap-2.5 text-xs">
              <button
                type="button"
                onClick={() => onNavigate('campaigns')}
                className="px-3.5 py-2 rounded-lg bg-[#FF35D3] text-slate-950 font-semibold"
              >
                Create Recycling Drive / Campaign
              </button>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="px-3.5 py-2 rounded-lg border border-cyan-500/35 text-cyan-300"
              >
                Monthly & Annual Impact Reports
              </button>
              <button
                type="button"
                onClick={() => onNavigate('volunteer')}
                className="px-3.5 py-2 rounded-lg border border-emerald-500/35 text-emerald-300"
              >
                Manage Volunteer Attendance
              </button>
            </div>
          )}
          {orgMsg && <p className="text-xs text-emerald-300">{orgMsg}</p>}
        </div>
      )}

      {(user.role === 'student' || user.role === 'teacher') && (
        <div className="holo-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <GraduationCap className="w-6 h-6 text-[#00F5FF] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-display font-bold text-white">
                Student & School Green Club Hub
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {user.role === 'teacher'
                  ? 'Faculty mode: review student eco activities, verify volunteer hours, and coordinate school quizzes.'
                  : 'Complete waste segregation quizzes, join campus tree-care shifts, and earn verified Green Club certificates.'}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onNavigate('segregation')}
              className="px-3.5 py-2 rounded-lg bg-[#00F5FF] text-slate-950 text-xs font-semibold"
            >
              Take Eco Quiz
            </button>
            <button
              type="button"
              onClick={() => onNavigate('trees')}
              className="px-3.5 py-2 rounded-lg border border-emerald-500/40 text-emerald-300 text-xs font-semibold"
            >
              School Tree Care
            </button>
          </div>
        </div>
      )}

      {/* Personal Eco Status & Personal Impact KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="holo-panel rounded-xl p-5">
          <div className="text-xs text-slate-400">Personal Eco Status</div>
          <div className="text-3xl font-mono font-bold text-[#00F5FF] tabular-nums mt-1">
            Level {user.level}
          </div>
          <div className="text-xs text-slate-400 mt-1 font-mono tabular-nums">
            {user.ecoPoints} verified Eco Points
          </div>
        </div>

        <div className="holo-panel rounded-xl p-5">
          <div className="text-xs text-slate-400">Verified Material Impact</div>
          <div className="text-3xl font-mono font-bold text-emerald-400 tabular-nums mt-1">
            {verifiedKg.toFixed(1)} kg
          </div>
          <div className="text-xs text-slate-400 mt-1 font-mono tabular-nums">
            {verifiedActions.length} of {ecoActions.length} logs verified
          </div>
        </div>

        <div className="holo-panel rounded-xl p-5">
          <div className="text-xs text-slate-400">Campaigns & Volunteering</div>
          <div className="text-3xl font-mono font-bold text-[#FF35D3] tabular-nums mt-1">
            {totalVolunteerHours} hrs
          </div>
          <div className="text-xs text-slate-400 mt-1 font-mono tabular-nums">
            {completedCampaigns} checked-in campaigns
          </div>
        </div>

        <div className="holo-panel rounded-xl p-5">
          <div className="text-xs text-slate-400">Active Streak</div>
          <div className="text-3xl font-mono font-bold text-white tabular-nums mt-1">
            {user.streakDays} days
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Milestone target: Level {user.level + 1} ({user.level * 250} pts)
          </div>
        </div>
      </div>

      {/* Main Two-Column Spacious Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 cols: Active Campaigns + Nearby Green Initiatives + Activity Timeline */}
        <div className="lg:col-span-7 space-y-6">
          <div className="holo-panel rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#FF35D3]" /> Active Campaigns
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('campaigns')}
                className="text-xs text-[#00F5FF] hover:underline"
              >
                Manage & Create
              </button>
            </div>
            <div className="space-y-3">
              {campaigns.slice(0, 3).map((camp) => {
                const isReg = camp.registeredUserIds.includes(user.id);
                return (
                  <div
                    key={camp.id}
                    className="p-4 rounded-xl bg-[#050810] border border-cyan-500/15 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-white">{camp.title}</div>
                      <div className="text-xs text-slate-400">
                        {camp.location} · {new Date(camp.startDate).toLocaleDateString()} · Organiser: {camp.organiserName}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/api/campaigns/${camp.id}/register`, { method: 'POST' });
                        await onRefresh();
                      }}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
                        isReg
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-[#00F5FF] text-slate-950'
                      }`}
                    >
                      {isReg ? 'Registered' : 'Join Campaign'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="holo-panel rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#00F5FF]" /> Nearby Green Initiatives & Recovery Hubs
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('recycling-map')}
                className="text-xs text-[#00F5FF] hover:underline"
              >
                Open Smart Map
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {recyclingCentres.slice(0, 4).map((rc) => (
                <div key={rc.id} className="p-3.5 rounded-xl bg-[#050810] border border-white/10 space-y-1">
                  <div className="text-xs font-semibold text-white">{rc.name}</div>
                  <div className="text-xs text-slate-400">{rc.city} · {rc.acceptedMaterials.join(', ')}</div>
                  <div className="text-[11px] font-mono text-cyan-300">Status: {rc.verificationStatus}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="holo-panel rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-400" /> Personal Activity Timeline
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('eco-tracker')}
                className="text-xs text-[#00F5FF] hover:underline"
              >
                View all
              </button>
            </div>
            {ecoActions.length === 0 ? (
              <div className="text-xs text-slate-400 py-4">
                No personal eco actions recorded yet. Submit your first recycling, reuse, or tree-care log to start earning verified Eco Points.
              </div>
            ) : (
              <div className="space-y-2">
                {ecoActions.slice(0, 5).map((act) => (
                  <div key={act.id} className="p-3 rounded-lg bg-[#050810] border border-white/10 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="text-white font-medium">
                        {act.actionType} · {act.quantityKg} kg {act.materialCategory}
                      </div>
                      <div className="text-slate-400">{act.description} · {act.actionDate}</div>
                    </div>
                    <span
                      className={`font-mono ${
                        act.verificationStatus === 'verified'
                          ? 'text-emerald-400'
                          : act.verificationStatus === 'rejected'
                          ? 'text-rose-400'
                          : 'text-amber-300'
                      }`}
                    >
                      {act.verificationStatus}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right 5 cols: Quick Tools, Achievements, Leaderboard */}
        <div className="lg:col-span-5 space-y-6">
          <div className="holo-panel rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
              <Recycle className="w-4 h-4 text-[#00F5FF]" /> Quick Sustainability Actions
            </h2>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                { label: 'AI Green Assistant', icon: Bot, target: 'ai-assistant' },
                { label: 'Smart Pickup Scheduler', icon: Calendar, target: 'pickups' },
                { label: 'Report Eco Issue', icon: FileText, target: 'issue-reports' },
                { label: 'Volunteer Centre', icon: HeartHandshake, target: 'volunteer' },
                { label: 'Air Quality & Weather', icon: Leaf, target: 'air-weather' },
                { label: 'Repair & Marketplace', icon: Users, target: 'marketplace' },
              ].map((btn) => {
                const Icon = btn.icon;
                return (
                  <button
                    key={btn.target}
                    type="button"
                    onClick={() => onNavigate(btn.target)}
                    className="p-3 rounded-xl bg-[#050810] border border-cyan-500/20 hover:border-[#00F5FF] text-left flex items-center gap-2.5 text-slate-200 hover:text-white transition-colors"
                  >
                    <Icon className="w-4 h-4 text-[#00F5FF] shrink-0" />
                    <span className="font-medium truncate">{btn.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="holo-panel rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
                <Award className="w-4 h-4 text-[#FF35D3]" /> Achievements & Milestones
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('rewards')}
                className="text-xs text-[#00F5FF] hover:underline"
              >
                All Badges
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                { name: 'Verified Contributor', req: verifiedActions.length >= 1 },
                { name: '50 kg Recovery', req: verifiedKg >= 50 },
                { name: 'Community Volunteer', req: totalVolunteerHours >= 2 },
                { name: 'Eco Level 2+', req: user.level >= 2 },
              ].map((badge) => (
                <div
                  key={badge.name}
                  className={`p-3 rounded-xl border ${
                    badge.req
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                      : 'bg-[#050810] border-white/10 text-slate-500'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{badge.name}</span>
                  </div>
                  <div className="text-[11px] mt-1">{badge.req ? 'Unlocked' : 'In progress'}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="holo-panel rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-display font-bold text-white">Community Leaderboard</h2>
            <div className="space-y-2 text-xs">
              {leaderboard.slice(0, 6).map((entry, idx) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-[#050810] border border-white/5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-[#00F5FF] w-5">#{idx + 1}</span>
                    <span className="text-white font-medium truncate">{entry.fullName}</span>
                    <span className="text-slate-500 truncate">{entry.city}</span>
                  </div>
                  <span className="font-mono text-emerald-400 tabular-nums shrink-0">
                    {entry.ecoPoints} pts
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
