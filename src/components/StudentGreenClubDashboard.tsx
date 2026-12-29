import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Printer,
  TreePine,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type {
  EcoAction,
  Organisation,
  TreeRecord,
  UserProfile,
  VolunteerRecord,
} from '../types.ts';

interface StudentGreenClubDashboardProps {
  currentUser: UserProfile;
  organisations: Organisation[];
  ecoActions: EcoAction[];
  volunteerRecords: VolunteerRecord[];
  trees: TreeRecord[];
  onRefresh: () => Promise<void>;
  onNavigate: (view: string) => void;
}

export const StudentGreenClubDashboard: React.FC<StudentGreenClubDashboardProps> = ({
  currentUser,
  organisations,
  ecoActions,
  volunteerRecords,
  trees,
  onRefresh,
  onNavigate,
}) => {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const isTeacherOrAdmin =
    currentUser.role === 'teacher' ||
    currentUser.role === 'organisation_admin' ||
    currentUser.role === 'super_admin' ||
    currentUser.role === 'platform_admin';

  const schoolOrgs = organisations.filter((o) => o.orgType === 'school' || o.orgType === 'college');
  const myClub = organisations.find((o) => o.id === currentUser.organisationId) || schoolOrgs[0] || null;
  const pendingActions = ecoActions.filter((a) => a.verificationStatus === 'pending');
  const pendingVolunteers = volunteerRecords.filter((v) => v.verificationStatus === 'pending');
  const myVerifiedHours = volunteerRecords
    .filter((v) => v.userId === currentUser.id && v.verificationStatus === 'verified')
    .reduce((sum, v) => sum + v.hours, 0);

  const handleVerifyAction = async (id: string, status: 'verified' | 'rejected') => {
    await apiRequest(`/api/eco-actions/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    setStatusMsg(`Student action ${status}.`);
    await onRefresh();
  };

  const handleVerifyVolunteer = async (id: string, status: 'verified' | 'rejected') => {
    await apiRequest(`/api/volunteers/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    setStatusMsg(`Volunteer shift ${status}.`);
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-[#00F5FF]" /> Student & School Green Club Portal
          </h1>
          <p className="text-sm text-slate-400">
            Campus segregation drives, faculty verification workflow, tree care stewardship, and verifiable service certificates.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="px-4 py-2 rounded-lg bg-[#00F5FF] text-slate-950 text-xs font-semibold flex items-center gap-1.5"
        >
          <Printer className="w-4 h-4" /> Print Participation Certificate
        </button>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-xs text-cyan-200">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="holo-panel rounded-xl p-4">
          <div className="text-xs text-slate-400">Club Affiliation</div>
          <div className="text-sm font-semibold text-white mt-1 truncate">{myClub?.name || 'No Club Linked'}</div>
        </div>
        <div className="holo-panel rounded-xl p-4">
          <div className="text-xs text-slate-400">Verified Service Hours</div>
          <div className="text-2xl font-mono font-bold text-[#00F5FF] tabular-nums mt-1">{myVerifiedHours} hrs</div>
        </div>
        <div className="holo-panel rounded-xl p-4">
          <div className="text-xs text-slate-400">School Saplings Tracked</div>
          <div className="text-2xl font-mono font-bold text-emerald-400 tabular-nums mt-1">{trees.length}</div>
        </div>
        <div className="holo-panel rounded-xl p-4">
          <div className="text-xs text-slate-400">Verified Eco Points</div>
          <div className="text-2xl font-mono font-bold text-[#FF35D3] tabular-nums mt-1">{currentUser.ecoPoints}</div>
        </div>
      </div>

      {isTeacherOrAdmin && (
        <div className="holo-panel rounded-xl p-5 space-y-4">
          <h2 className="font-display font-semibold text-white">
            Teacher / Faculty Lead Verification Queue ({pendingActions.length + pendingVolunteers.length})
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <div className="font-mono text-[#00F5FF]">Pending Student Eco Actions ({pendingActions.length})</div>
              {pendingActions.length === 0 ? (
                <p className="text-slate-400">No pending eco-action submissions.</p>
              ) : (
                pendingActions.map((act) => (
                  <div key={act.id} className="p-3 rounded-lg bg-[#050912] border border-cyan-500/20 flex justify-between items-center gap-2">
                    <div>
                      <div className="font-semibold text-white">{act.userName} · {act.actionType} ({act.quantityKg} kg)</div>
                      <div className="text-slate-400">{act.description}</div>
                    </div>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => void handleVerifyAction(act.id, 'verified')} className="p-1.5 rounded bg-emerald-500 text-slate-950" title="Verify"><CheckCircle2 className="w-4 h-4" /></button>
                      <button type="button" onClick={() => void handleVerifyAction(act.id, 'rejected')} className="p-1.5 rounded bg-rose-500/20 text-rose-300" title="Reject"><XCircle className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <div className="font-mono text-[#FF35D3]">Pending Volunteer Hours ({pendingVolunteers.length})</div>
              {pendingVolunteers.length === 0 ? (
                <p className="text-slate-400">No pending volunteer hours.</p>
              ) : (
                pendingVolunteers.map((v) => (
                  <div key={v.id} className="p-3 rounded-lg bg-[#050912] border border-fuchsia-500/20 flex justify-between items-center gap-2">
                    <div>
                      <div className="font-semibold text-white">{v.userName} · {v.hours} hrs</div>
                      <div className="text-slate-400">{v.activitySummary}</div>
                    </div>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => void handleVerifyVolunteer(v.id, 'verified')} className="p-1.5 rounded bg-emerald-500 text-slate-950" title="Verify"><CheckCircle2 className="w-4 h-4" /></button>
                      <button type="button" onClick={() => void handleVerifyVolunteer(v.id, 'rejected')} className="p-1.5 rounded bg-rose-500/20 text-rose-300" title="Reject"><XCircle className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="holo-panel rounded-xl p-5 space-y-3">
          <h2 className="font-display font-semibold text-white flex items-center gap-2">
            <Award className="w-4 h-4 text-[#FF35D3]" /> School & College Green Club Leaderboard
          </h2>
          {schoolOrgs.length === 0 ? (
            <p className="text-xs text-slate-400">No school or college clubs registered yet.</p>
          ) : (
            schoolOrgs.map((org, i) => (
              <div key={org.id} className="p-3 rounded-lg bg-[#050912] border border-cyan-500/20 flex justify-between text-xs">
                <div>
                  <div className="font-semibold text-white">#{i + 1} {org.name}</div>
                  <div className="text-slate-400">{org.city} · {org.memberCount} members · {org.verificationStatus}</div>
                </div>
                <div className="font-mono font-bold text-[#00F5FF] tabular-nums">{org.totalKgCollected.toFixed(1)} kg</div>
              </div>
            ))
          )}
        </div>

        <div className="holo-panel rounded-xl p-5 space-y-4">
          <h2 className="font-display font-semibold text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-400" /> Printable Verifiable Certificate Preview
          </h2>
          <div className="p-5 rounded-xl bg-[#04070E] border border-cyan-500/40 space-y-2 text-xs">
            <div className="font-mono text-[#00F5FF]">GREEN CONNECT VERIFIED PARTICIPATION RECORD</div>
            <div className="text-lg font-display font-bold text-white">{currentUser.fullName}</div>
            <div className="text-slate-300">
              Role: {currentUser.role.replace('_', ' ')} · Club: {myClub?.name || 'Independent Member'}
            </div>
            <div className="text-slate-400 font-mono">
              Verified Hours: {myVerifiedHours} hrs · Verified Eco Points: {currentUser.ecoPoints} pts · City: {currentUser.city}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onNavigate('segregation')} className="px-3 py-1.5 rounded border border-cyan-500/35 text-xs text-cyan-300">
              Open Segregation Quiz
            </button>
            <button type="button" onClick={() => onNavigate('trees-water')} className="px-3 py-1.5 rounded border border-emerald-500/35 text-xs text-emerald-300 flex items-center gap-1">
              <TreePine className="w-3.5 h-3.5" /> Log Sapling Care
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
