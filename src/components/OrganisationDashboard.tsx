import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Download,
  MailPlus,
  Printer,
  ShieldCheck,
  Trophy,
  UserPlus,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type {
  Campaign,
  EcoAction,
  EcoChallenge,
  Organisation,
  OrganisationInvite,
  UserProfile,
  UserRole,
} from '../types.ts';

interface OrganisationDashboardProps {
  currentUser: UserProfile;
  organisations: Organisation[];
  invites: OrganisationInvite[];
  campaigns: Campaign[];
  ecoActions: EcoAction[];
  ecoChallenges: EcoChallenge[];
  onRefresh: () => Promise<void>;
  onNavigate: (view: string) => void;
}

export const OrganisationDashboard: React.FC<OrganisationDashboardProps> = ({
  currentUser,
  organisations,
  invites,
  campaigns,
  ecoActions,
  ecoChallenges,
  onRefresh,
  onNavigate,
}) => {
  const [name, setName] = useState('');
  const [orgType, setOrgType] = useState<Organisation['orgType']>('rwa');
  const [city, setCity] = useState(currentUser.city || 'Bengaluru');
  const [contactEmail, setContactEmail] = useState(currentUser.email);
  const [description, setDescription] = useState('');

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('volunteer');
  const [acceptCode, setAcceptCode] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const myOrg =
    organisations.find((o) => o.id === currentUser.organisationId) ||
    organisations.find((o) => o.createdBy === currentUser.id || o.createdBy === currentUser.email) ||
    null;

  const orgCampaigns = myOrg ? campaigns.filter((c) => c.organisationId === myOrg.id) : [];
  const orgActions = myOrg ? ecoActions.filter((a) => a.organisationId === myOrg.id) : [];
  const verifiedOrgKg = orgActions
    .filter((a) => a.verificationStatus === 'verified')
    .reduce((sum, a) => sum + a.quantityKg, 0);

  const handleRegisterOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    try {
      await apiRequest('/api/organisations', {
        method: 'POST',
        body: JSON.stringify({ name, orgType, city, contactEmail, description }),
      });
      setName('');
      setDescription('');
      setStatusMsg('Organisation submitted and awaiting administrator verification.');
      await onRefresh();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to register organisation.');
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myOrg) return;
    setStatusMsg(null);
    try {
      const res = await apiRequest<{ invite: OrganisationInvite }>(`/api/organisations/${myOrg.id}/invite`, {
        method: 'POST',
        body: JSON.stringify({ invitedEmail: inviteEmail, assignedRole: inviteRole }),
      });
      setInviteEmail('');
      setStatusMsg(`Invite generated: ${res.invite.inviteCode} for ${res.invite.invitedEmail}`);
      await onRefresh();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Invite failed.');
    }
  };

  const handleAcceptInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    try {
      await apiRequest('/api/organisations/accept-invite', {
        method: 'POST',
        body: JSON.stringify({ inviteCode: acceptCode }),
      });
      setAcceptCode('');
      setStatusMsg('Invite code accepted. Your account is now linked to the organisation.');
      await onRefresh();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Invalid invite code.');
    }
  };

  const handleExportOrgCsv = () => {
    if (!myOrg) return;
    const rows = [
      'Organisation,City,VerificationStatus,Members,VerifiedActionsCount,VerifiedKg,Campaigns',
      `"${myOrg.name}","${myOrg.city}","${myOrg.verificationStatus}",${myOrg.memberCount},${orgActions.filter((a) => a.verificationStatus === 'verified').length},${verifiedOrgKg.toFixed(2)},${orgCampaigns.length}`,
    ].join('\n');
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${myOrg.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_impact_report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
            <Building2 className="w-6 h-6 text-[#00F5FF]" /> Organisation Sustainability Portal
          </h1>
          <p className="text-sm text-slate-400">
            Coordinate residential communities, schools, NGOs, and workplaces with verified drives and member invitations.
          </p>
        </div>
        {myOrg && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleExportOrgCsv}
              className="px-3.5 py-2 rounded-lg border border-cyan-500/40 text-xs font-semibold text-cyan-300 flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" /> Impact CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-lg bg-[#00F5FF] text-slate-950 text-xs font-semibold flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> Print Report
            </button>
          </div>
        )}
      </div>

      {statusMsg && (
        <div className="p-3 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-xs text-cyan-200">
          {statusMsg}
        </div>
      )}

      {myOrg ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-5">
            <div className="holo-panel rounded-xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-display font-bold text-white">{myOrg.name}</h2>
                  <div className="text-xs text-slate-400">
                    {myOrg.orgType.toUpperCase()} · {myOrg.city}, {myOrg.country} · {myOrg.contactEmail}
                  </div>
                </div>
                <span className="text-xs font-mono text-[#00F5FF] flex items-center gap-1">
                  <ShieldCheck className="w-4 h-4" /> {myOrg.verificationStatus}
                </span>
              </div>
              <p className="text-xs text-slate-300">{myOrg.description}</p>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-[#050912] border border-cyan-500/20">
                  <div className="text-slate-400">Members</div>
                  <div className="text-xl font-mono font-bold text-white tabular-nums">{myOrg.memberCount}</div>
                </div>
                <div className="p-3 rounded-lg bg-[#050912] border border-cyan-500/20">
                  <div className="text-slate-400">Verified Material</div>
                  <div className="text-xl font-mono font-bold text-[#00F5FF] tabular-nums">{verifiedOrgKg.toFixed(1)} kg</div>
                </div>
                <div className="p-3 rounded-lg bg-[#050912] border border-cyan-500/20">
                  <div className="text-slate-400">Active Drives</div>
                  <div className="text-xl font-mono font-bold text-[#FF35D3] tabular-nums">{orgCampaigns.length}</div>
                </div>
              </div>
            </div>

            <div className="holo-panel rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-semibold text-white">Organisation Campaigns & Drives</h3>
                <button
                  type="button"
                  onClick={() => onNavigate('campaigns')}
                  className="text-xs text-[#00F5FF] hover:underline"
                >
                  Launch new drive
                </button>
              </div>
              {orgCampaigns.length === 0 ? (
                <p className="text-xs text-slate-400">No drives linked to this organisation yet.</p>
              ) : (
                orgCampaigns.map((c) => (
                  <div key={c.id} className="p-3 rounded-lg bg-[#050912] border border-cyan-500/15 text-xs flex justify-between">
                    <div>
                      <div className="font-semibold text-white">{c.title}</div>
                      <div className="text-slate-400">{c.city} · {c.registeredUserIds.length}/{c.volunteerCapacity} volunteers</div>
                    </div>
                    <span className="font-mono text-emerald-300">{c.status}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="holo-panel rounded-xl p-5 space-y-3">
              <h3 className="font-display font-semibold text-white flex items-center gap-2">
                <MailPlus className="w-4 h-4 text-[#00F5FF]" /> Invite Organisation Members
              </h3>
              <form onSubmit={handleSendInvite} className="space-y-2.5 text-xs">
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="member@organisation.org"
                  className="w-full rounded-lg bg-[#050912] border border-cyan-500/30 px-3 py-2 text-white"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as UserRole)}
                  className="w-full rounded-lg bg-[#050912] border border-cyan-500/30 px-3 py-2 text-white"
                >
                  <option value="volunteer">Volunteer</option>
                  <option value="student">Student / Green Club</option>
                  <option value="teacher">Teacher / Faculty Lead</option>
                  <option value="organisation_admin">Organisation Co-Lead</option>
                </select>
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold"
                >
                  Generate Member Invite Code
                </button>
              </form>
              <div className="space-y-2 max-h-40 overflow-y-auto pt-2">
                {invites.map((inv) => (
                  <div key={inv.id} className="p-2.5 rounded bg-[#050912] border border-white/10 text-xs flex justify-between">
                    <div>
                      <div className="text-white">{inv.invitedEmail}</div>
                      <div className="text-slate-400 font-mono">{inv.inviteCode} · {inv.assignedRole}</div>
                    </div>
                    <span className={inv.status === 'accepted' ? 'text-emerald-400' : 'text-amber-300'}>{inv.status}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="holo-panel rounded-xl p-5 space-y-3">
              <h3 className="font-display font-semibold text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#FF35D3]" /> Team Challenges
              </h3>
              {ecoChallenges.map((ch) => (
                <div key={ch.id} className="p-3 rounded-lg bg-[#050912] border border-fuchsia-500/20 text-xs">
                  <div className="font-semibold text-white">{ch.title}</div>
                  <div className="text-slate-400">{ch.cadence} · +{ch.rewardPoints} pts · {ch.participantIds.length} joined</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="holo-panel rounded-xl p-5 space-y-3">
            <h2 className="font-display font-semibold text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#00F5FF]" /> Register Your Organisation
            </h2>
            <form onSubmit={handleRegisterOrg} className="space-y-2.5 text-xs">
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="School, College, Apartment RWA, NGO, or Company Name"
                className="w-full rounded-lg bg-[#050912] border border-cyan-500/30 px-3 py-2 text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={orgType}
                  onChange={(e) => setOrgType(e.target.value as Organisation['orgType'])}
                  className="rounded-lg bg-[#050912] border border-cyan-500/30 px-3 py-2 text-white"
                >
                  <option value="school">School</option>
                  <option value="college">College</option>
                  <option value="rwa">Apartment / RWA</option>
                  <option value="ngo">NGO / Civic Trust</option>
                  <option value="company">Company / Workspace</option>
                  <option value="municipality">Municipal Ward</option>
                </select>
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="rounded-lg bg-[#050912] border border-cyan-500/30 px-3 py-2 text-white"
                />
              </div>
              <input
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="Official Contact Email"
                className="w-full rounded-lg bg-[#050912] border border-cyan-500/30 px-3 py-2 text-white"
              />
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe waste segregation or sustainability focus..."
                className="w-full rounded-lg bg-[#050912] border border-cyan-500/30 px-3 py-2 text-white"
              />
              <button type="submit" className="w-full py-2.5 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold">
                Register Organisation
              </button>
            </form>
          </div>

          <div className="holo-panel rounded-xl p-5 space-y-4">
            <h2 className="font-display font-semibold text-white flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#FF35D3]" /> Join Existing Organisation via Invite Code
            </h2>
            <form onSubmit={handleAcceptInvite} className="space-y-3 text-xs">
              <input
                required
                value={acceptCode}
                onChange={(e) => setAcceptCode(e.target.value)}
                placeholder="Enter invite code (e.g. GC-A1B2C3)"
                className="w-full rounded-lg bg-[#050912] border border-cyan-500/30 px-3 py-2 font-mono text-white"
              />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#FF35D3] text-slate-950 font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Accept Invite & Join
              </button>
            </form>
            <div className="pt-3 border-t border-white/10 space-y-2 text-xs">
              <div className="font-mono text-slate-400">Active Registered Organisations ({organisations.length})</div>
              {organisations.slice(0, 4).map((o) => (
                <div key={o.id} className="p-2.5 rounded bg-[#050912] border border-white/10 flex justify-between">
                  <span className="text-white">{o.name} ({o.city})</span>
                  <span className="font-mono text-[#00F5FF]">{o.verificationStatus}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
