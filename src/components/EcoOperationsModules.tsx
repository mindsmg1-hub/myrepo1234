import React, { useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Compass,
  Download,
  Heart,
  HeartHandshake,
  MessageSquare,
  PackageCheck,
  Plus,
  Printer,
  Recycle,
  ShieldCheck,
  Sparkles,
  Store,
  Truck,
  Upload,
} from 'lucide-react';
import { apiRequest, uploadPlatformFile } from '../lib/api.ts';
import type {
  Campaign,
  CommunityPost,
  EcoAction,
  EcoChallenge,
  EcoGoal,
  MarketplaceListing,
  PickupRequest,
  SmartBin,
  UserProfile,
  VolunteerRecord,
} from '../types.ts';

interface CommonProps {
  currentUser: UserProfile;
  onRefresh: () => Promise<void>;
}

export const CampaignsView: React.FC<
  CommonProps & { campaigns: Campaign[] }
> = ({ campaigns, currentUser, onRefresh }) => {
  const [showBuilder, setShowBuilder] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('recycling_drive');
  const [location, setLocation] = useState('');
  const [city, setCity] = useState(currentUser.city);
  const [capacity, setCapacity] = useState(40);
  const [description, setDescription] = useState('');
  const [materials, setMaterials] = useState('PET Plastic, Cardboard, Gloves');
  const [draftingAi, setDraftingAi] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleAiDraft = async () => {
    if (!title.trim()) {
      setMsg('Enter a campaign title first so Gemini AI can draft details.');
      return;
    }
    setDraftingAi(true);
    setMsg(null);
    try {
      const res = await apiRequest<{ draft: { description: string; objectives: string; requiredMaterials: string[] } }>(
        '/api/ai/campaign-draft',
        { method: 'POST', body: JSON.stringify({ title, category, city }) }
      );
      setDescription(`${res.draft.description}\n\nObjectives: ${res.draft.objectives}`);
      if (res.draft.requiredMaterials?.length) {
        setMaterials(res.draft.requiredMaterials.join(', '));
      }
      setMsg('AI draft populated. Review and adjust before publishing.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'AI campaign drafter unavailable.');
    } finally {
      setDraftingAi(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/campaigns', {
        method: 'POST',
        body: JSON.stringify({
          title,
          category,
          location,
          city,
          volunteerCapacity: capacity,
          description,
          requiredMaterials: materials.split(',').map((s) => s.trim()).filter(Boolean),
        }),
      });
      setTitle('');
      setDescription('');
      setLocation('');
      setShowBuilder(false);
      setMsg('Campaign created and published.');
      await onRefresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to create campaign.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="holo-panel rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
            <Compass className="w-6 h-6 text-[#FF35D3]" /> Campaigns & Smart Campaign Builder
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Discover local cleanups, tree drives, and recycling initiatives or launch a structured community campaign.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowBuilder((v) => !v)}
          className="px-4 py-2 rounded-lg bg-[#FF35D3] text-slate-950 text-xs font-semibold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Launch Campaign
        </button>
      </div>

      {msg && <div className="text-xs text-emerald-300 font-mono">{msg}</div>}

      {showBuilder && (
        <form onSubmit={handleCreate} className="holo-panel-magenta rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Campaign Title"
            className="rounded-lg bg-[#050810] border border-fuchsia-500/35 px-3 py-2 text-xs text-white"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg bg-[#050810] border border-fuchsia-500/35 px-3 py-2 text-xs text-white"
          >
            <option value="recycling_drive">Recycling Drive</option>
            <option value="cleanup">Community Clean-Up</option>
            <option value="tree_planting">Tree Planting & Care</option>
            <option value="water_conservation">Water Conservation</option>
            <option value="repair_workshop">Repair Workshop</option>
            <option value="awareness">Environmental Awareness</option>
          </select>
          <input
            type="text"
            required
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Venue / Park / School Address"
            className="rounded-lg bg-[#050810] border border-fuchsia-500/35 px-3 py-2 text-xs text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City"
              className="rounded-lg bg-[#050810] border border-fuchsia-500/35 px-3 py-2 text-xs text-white"
            />
            <input
              type="number"
              min={5}
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value))}
              placeholder="Volunteer capacity"
              className="rounded-lg bg-[#050810] border border-fuchsia-500/35 px-3 py-2 text-xs text-white"
            />
          </div>
          <input
            type="text"
            value={materials}
            onChange={(e) => setMaterials(e.target.value)}
            placeholder="Required materials (comma separated)"
            className="rounded-lg bg-[#050810] border border-fuchsia-500/35 px-3 py-2 text-xs text-white md:col-span-2"
          />
          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Campaign objectives, schedule, and safety instructions..."
            className="rounded-lg bg-[#050810] border border-fuchsia-500/35 px-3 py-2 text-xs text-white md:col-span-2"
          />
          <div className="md:col-span-2 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={draftingAi}
              onClick={() => void handleAiDraft()}
              className="rounded-lg border border-cyan-500/40 text-[#00F5FF] font-semibold text-xs py-2 px-4 flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" /> {draftingAi ? 'Drafting with Gemini...' : 'AI Draft Objectives & Checklist'}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#FF35D3] text-slate-950 font-semibold text-xs py-2 px-5"
            >
              Publish Campaign
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {campaigns.map((camp) => {
          const isRegistered = camp.registeredUserIds.includes(currentUser.id);
          const canCheckIn =
            currentUser.role === 'super_admin' ||
            currentUser.role === 'platform_admin' ||
            currentUser.role === 'organisation_admin' ||
            currentUser.role === 'teacher' ||
            camp.organiserId === currentUser.id;
          return (
            <div key={camp.id} className="holo-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs font-mono text-[#00F5FF]">
                  <span>{camp.category.replace('_', ' ').toUpperCase()}</span>
                  <span>{camp.city}</span>
                </div>
                <h2 className="text-lg font-display font-bold text-white">{camp.title}</h2>
                <p className="text-xs text-slate-300 leading-relaxed">{camp.description}</p>
                <div className="text-xs text-slate-400">
                  Location: {camp.location} · Organiser: {camp.organiserName}
                </div>
                <div className="text-xs font-mono text-slate-400 tabular-nums">
                  {new Date(camp.startDate).toLocaleDateString()} · {camp.registeredUserIds.length}/{camp.volunteerCapacity} registered · {camp.checkedInUserIds.length} checked in
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/api/campaigns/${camp.id}/register`, { method: 'POST' });
                    await onRefresh();
                  }}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold ${
                    isRegistered
                      ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-200'
                      : 'bg-[#00F5FF] text-slate-950'
                  }`}
                >
                  {isRegistered ? 'Registered (Cancel)' : 'Register to Join'}
                </button>
                {canCheckIn && camp.registeredUserIds.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      const targetId = camp.registeredUserIds[0];
                      await apiRequest(`/api/campaigns/${camp.id}/checkin`, {
                        method: 'POST',
                        body: JSON.stringify({ userId: targetId, hours: 3 }),
                      });
                      setMsg('Checked in participant and recorded verified volunteer hours.');
                      await onRefresh();
                    }}
                    className="px-3.5 py-2 rounded-lg border border-fuchsia-500/40 text-fuchsia-300 text-xs font-semibold"
                  >
                    Verify Attendance
                  </button>
                )}
                {(camp.organiserId === currentUser.id || currentUser.role === 'super_admin' || currentUser.role === 'platform_admin') && camp.status === 'active' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest(`/api/campaigns/${camp.id}/status`, {
                        method: 'POST',
                        body: JSON.stringify({ status: 'completed' }),
                      });
                      await onRefresh();
                    }}
                    className="px-3 py-2 rounded-lg border border-emerald-500/35 text-emerald-300 text-xs"
                  >
                    Mark Completed
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const VolunteerCentreView: React.FC<
  CommonProps & { volunteerRecords: VolunteerRecord[]; campaigns: Campaign[] }
> = ({ volunteerRecords, campaigns, currentUser, onRefresh }) => {
  const [campaignId, setCampaignId] = useState(campaigns[0]?.id || '');
  const [hours, setHours] = useState(2);
  const [summary, setSummary] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const canVerify =
    currentUser.role === 'super_admin' ||
    currentUser.role === 'platform_admin' ||
    currentUser.role === 'organisation_admin' ||
    currentUser.role === 'teacher';

  const verifiedHours = volunteerRecords
    .filter((v) => v.userId === currentUser.id && v.verificationStatus === 'verified')
    .reduce((acc, v) => acc + v.hours, 0);

  const handleLog = async (e: React.FormEvent) => {
    e.preventDefault();
    const camp = campaigns.find((c) => c.id === campaignId);
    try {
      await apiRequest('/api/volunteers', {
        method: 'POST',
        body: JSON.stringify({
          campaignId,
          campaignTitle: camp?.title || 'Community Volunteering',
          hours,
          activitySummary: summary,
        }),
      });
      setSummary('');
      setMsg('Volunteer shift logged and queued for organiser verification.');
      await onRefresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to log hours.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="holo-panel rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
            <HeartHandshake className="w-6 h-6 text-[#00F5FF]" /> Volunteer Centre
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Verified volunteer hours: <strong className="text-emerald-400 font-mono">{verifiedHours} hrs</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="px-4 py-2 rounded-lg border border-cyan-500/35 text-xs text-cyan-300 flex items-center gap-1.5"
        >
          <Printer className="w-3.5 h-3.5" /> Print Volunteer Certificate
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleLog} className="lg:col-span-5 holo-panel rounded-2xl p-5 space-y-3.5">
          <h2 className="text-base font-display font-bold text-white">Log Volunteer Shift</h2>
          <select
            value={campaignId}
            onChange={(e) => setCampaignId(e.target.value)}
            className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
          >
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
            <option value="general">Independent Community Action</option>
          </select>
          <input
            type="number"
            min={0.5}
            max={24}
            step={0.5}
            required
            value={hours}
            onChange={(e) => setHours(Number(e.target.value))}
            className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
          />
          <textarea
            rows={3}
            required
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe duties performed (e.g., sorted dry plastics, weighed e-waste, watered saplings)..."
            className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold text-xs"
          >
            Submit Volunteer Hours
          </button>
          {msg && <div className="text-xs text-emerald-300">{msg}</div>}
        </form>

        <div className="lg:col-span-7 holo-panel rounded-2xl p-5 space-y-3">
          <h2 className="text-base font-display font-bold text-white">Participation & Verification Records</h2>
          {volunteerRecords.length === 0 ? (
            <p className="text-xs text-slate-400">No volunteer shifts logged yet.</p>
          ) : (
            <div className="space-y-2.5">
              {volunteerRecords.map((rec) => (
                <div key={rec.id} className="p-3.5 rounded-xl bg-[#050810] border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-white">
                      {rec.userName} · {rec.hours} hrs · {rec.campaignTitle}
                    </div>
                    <div className="text-slate-400 mt-0.5">{rec.activitySummary}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[#00F5FF]">{rec.verificationStatus}</span>
                    {canVerify && rec.verificationStatus === 'pending' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/volunteers/${rec.id}/verify`, {
                            method: 'POST',
                            body: JSON.stringify({ status: 'verified' }),
                          });
                          await onRefresh();
                        }}
                        className="px-2.5 py-1 rounded bg-emerald-500 text-slate-950 font-semibold"
                      >
                        Verify
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const EcoActionTrackerView: React.FC<
  CommonProps & { ecoActions: EcoAction[] }
> = ({ ecoActions, onRefresh }) => {
  const [actionType, setActionType] = useState('recycling');
  const [materialCategory, setMaterialCategory] = useState('Plastic');
  const [quantityKg, setQuantityKg] = useState(2.5);
  const [description, setDescription] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    try {
      let evidenceUrl: string | undefined;
      if (evidenceFile) {
        const uploaded = await uploadPlatformFile(evidenceFile, 'eco-evidence');
        evidenceUrl = uploaded.url;
      }
      await apiRequest('/api/eco-actions', {
        method: 'POST',
        body: JSON.stringify({
          actionType,
          materialCategory,
          quantityKg,
          description,
          evidenceName: evidenceFile?.name,
          evidenceUrl,
        }),
      });
      setDescription('');
      setEvidenceFile(null);
      setStatusMsg('Eco action & evidence saved. Points are awarded once verified.');
      await onRefresh();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="holo-panel rounded-2xl p-6">
        <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
          <Recycle className="w-6 h-6 text-[#00F5FF]" /> Eco Action Tracker
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Record recycling, reuse, repair, tree planting, water conservation, or clean-up actions with duplicate protection and evidence verification.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-5 holo-panel rounded-2xl p-5 space-y-3.5">
          <h2 className="text-base font-display font-bold text-white">Submit New Eco Action</h2>
          <div className="grid grid-cols-2 gap-3">
            <select
              value={actionType}
              onChange={(e) => setActionType(e.target.value)}
              className="rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
            >
              <option value="recycling">Recycling</option>
              <option value="reuse">Reuse</option>
              <option value="repair">Repair</option>
              <option value="tree_planting">Tree Planting</option>
              <option value="tree_maintenance">Tree Maintenance</option>
              <option value="water_conservation">Water Conservation</option>
              <option value="cleanup">Clean-up</option>
              <option value="awareness">Awareness Drive</option>
            </select>
            <input
              type="text"
              value={materialCategory}
              onChange={(e) => setMaterialCategory(e.target.value)}
              placeholder="Material / Category"
              className="rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Quantity (kg, or 0 if non-weight activity)</label>
            <input
              type="number"
              min={0}
              step={0.1}
              value={quantityKg}
              onChange={(e) => setQuantityKg(Number(e.target.value))}
              className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
            />
          </div>
          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what was recycled, repaired, or conserved..."
            className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
          />
          <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-cyan-500/35 text-xs text-cyan-200 cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>{evidenceFile ? evidenceFile.name : 'Attach Supporting Evidence (Photo / Receipt)'}</span>
            <input
              type="file"
              accept="image/*,.pdf"
              className="hidden"
              onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
            />
          </label>
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold text-xs disabled:opacity-50"
          >
            {submitting ? 'Submitting...' : 'Record Eco Action'}
          </button>
          {statusMsg && <div className="text-xs text-cyan-200">{statusMsg}</div>}
        </form>

        <div className="lg:col-span-7 holo-panel rounded-2xl p-5 space-y-3">
          <h2 className="text-base font-display font-bold text-white">Action Ledger</h2>
          {ecoActions.length === 0 ? (
            <p className="text-xs text-slate-400">No actions recorded yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {ecoActions.map((a) => (
                <div key={a.id} className="p-3.5 rounded-xl bg-[#050810] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-semibold text-white">
                      {a.actionType} · {a.materialCategory} ({a.quantityKg} kg)
                    </div>
                    <div className="text-slate-400 mt-0.5">
                      {a.description} · {a.actionDate} {a.evidenceName ? `· Evidence: ${a.evidenceName}` : ''}
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div
                      className={
                        a.verificationStatus === 'verified'
                          ? 'text-emerald-400'
                          : a.verificationStatus === 'rejected'
                          ? 'text-rose-400'
                          : 'text-amber-300'
                      }
                    >
                      {a.verificationStatus.toUpperCase()}
                    </div>
                    <div className="text-[#00F5FF]">+{a.pointsAwarded} pts</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const RewardsAndPassportView: React.FC<{
  user: UserProfile;
  ecoActions: EcoAction[];
  volunteerRecords: VolunteerRecord[];
  ecoGoals?: EcoGoal[];
  ecoChallenges?: EcoChallenge[];
  leaderboard: { id: string; fullName: string; role: string; city: string; ecoPoints: number; level: number }[];
  onRefresh?: () => Promise<void>;
}> = ({ user, ecoActions, volunteerRecords, ecoGoals = [], ecoChallenges = [], leaderboard, onRefresh }) => {
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState(25);
  const [goalUnit, setGoalUnit] = useState('kg');

  const verifiedActions = ecoActions.filter((a) => a.verificationStatus === 'verified');
  const verifiedKg = verifiedActions.reduce((s, a) => s + a.quantityKg, 0);
  const verifiedHours = volunteerRecords
    .filter((v) => v.userId === user.id && v.verificationStatus === 'verified')
    .reduce((s, v) => s + v.hours, 0);

  const downloadPublicSummary = () => {
    const summary = {
      platform: 'Green Connect Digital Eco Passport (Public Summary)',
      holderName: user.fullName,
      city: user.city,
      level: user.level,
      verifiedEcoPoints: user.ecoPoints,
      verifiedActionsCount: verifiedActions.length,
      verifiedMaterialKg: Number(verifiedKg.toFixed(2)),
      verifiedVolunteerHours: verifiedHours,
      generatedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(summary, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eco_passport_${user.fullName.toLowerCase().replace(/\s+/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="holo-panel-magenta rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-mono text-[#FF35D3]">VERIFIED SUSTAINABILITY IDENTITY</div>
          <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-[#00F5FF]" /> Digital Eco Passport — {user.fullName}
          </h1>
          <p className="text-xs text-slate-300">
            {user.city}, {user.region} · Level {user.level} · {user.ecoPoints} verified Eco Points
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={downloadPublicSummary}
            className="px-4 py-2 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold text-xs flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Download Public Summary
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-lg border border-fuchsia-500/40 text-fuchsia-300 text-xs font-semibold flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" /> Print Passport
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { title: 'First Verified Action', unlocked: verifiedActions.length >= 1, detail: 'Complete 1 verified sustainability submission.' },
          { title: 'Material Recovery Champion', unlocked: verifiedKg >= 25, detail: 'Reach 25 kg verified recycled material.' },
          { title: 'Civic Volunteer Steward', unlocked: verifiedHours >= 3, detail: 'Log 3+ verified volunteer hours.' },
        ].map((b) => (
          <div
            key={b.title}
            className={`rounded-2xl p-5 border ${
              b.unlocked ? 'holo-panel border-emerald-400/50' : 'bg-[#050810] border-white/10 opacity-75'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Award className={`w-5 h-5 ${b.unlocked ? 'text-emerald-400' : 'text-slate-500'}`} />
              <span>{b.title}</span>
            </div>
            <p className="text-xs text-slate-400 mt-2">{b.detail}</p>
            <div className="text-xs font-mono mt-3 text-[#00F5FF]">
              {b.unlocked ? 'STATUS: VERIFIED' : 'STATUS: IN PROGRESS'}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="holo-panel rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-display font-bold text-white">Personal Eco Goals</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!goalTitle.trim()) return;
              await apiRequest('/api/eco-goals', {
                method: 'POST',
                body: JSON.stringify({ title: goalTitle, targetValue: goalTarget, unit: goalUnit }),
              });
              setGoalTitle('');
              if (onRefresh) await onRefresh();
            }}
            className="flex flex-wrap gap-2 text-xs"
          >
            <input
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="New goal (e.g. Monthly Dry Plastic)"
              className="flex-1 min-w-[160px] rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-1.5 text-white"
            />
            <input
              type="number"
              min={1}
              value={goalTarget}
              onChange={(e) => setGoalTarget(Number(e.target.value))}
              className="w-20 rounded-lg bg-[#050810] border border-cyan-500/30 px-2.5 py-1.5 text-white"
            />
            <input
              value={goalUnit}
              onChange={(e) => setGoalUnit(e.target.value)}
              className="w-16 rounded-lg bg-[#050810] border border-cyan-500/30 px-2.5 py-1.5 text-white"
            />
            <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold">
              Add Goal
            </button>
          </form>
          <div className="space-y-2.5 text-xs">
            {ecoGoals.length === 0 ? (
              <p className="text-slate-400">No personal goals set yet.</p>
            ) : (
              ecoGoals.map((g) => (
                <div key={g.id} className="p-3 rounded-lg bg-[#050810] border border-cyan-500/20 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="font-semibold text-white">{g.title}</span>
                    <span className="font-mono text-[#00F5FF] tabular-nums">{g.currentValue} / {g.targetValue} {g.unit}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden">
                      <div className="h-full bg-[#00F5FF]" style={{ width: `${Math.min(100, Math.round((g.currentValue / g.targetValue) * 100))}%` }} />
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/api/eco-goals/${g.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ currentValue: g.currentValue + 1 }),
                        });
                        if (onRefresh) await onRefresh();
                      }}
                      className="px-2 py-0.5 rounded border border-cyan-500/35 text-cyan-300"
                    >
                      +1 {g.unit}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="holo-panel rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-display font-bold text-white">Weekly & Monthly Eco Challenges</h2>
          <div className="space-y-2.5 text-xs">
            {ecoChallenges.map((ch) => {
              const joined = ch.participantIds.includes(user.id);
              return (
                <div key={ch.id} className="p-3 rounded-lg bg-[#050810] border border-fuchsia-500/20 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-white">{ch.title} ({ch.cadence})</div>
                    <div className="text-slate-400">{ch.description} · +{ch.rewardPoints} pts · Ends {ch.endsAt}</div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest(`/api/eco-challenges/${ch.id}/join`, { method: 'POST' });
                      if (onRefresh) await onRefresh();
                    }}
                    className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap ${
                      joined ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300' : 'bg-[#FF35D3] text-slate-950'
                    }`}
                  >
                    {joined ? 'Joined' : 'Join'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="holo-panel rounded-2xl p-5 space-y-3">
        <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#00F5FF]" /> Verified Participation Leaderboard
        </h2>
        <div className="space-y-2 text-xs">
          {leaderboard.map((row, i) => (
            <div key={row.id} className="p-3 rounded-lg bg-[#050810] border border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="font-mono text-[#00F5FF]">#{i + 1}</span>
                <span className="font-semibold text-white">{row.fullName}</span>
                <span className="text-slate-400">{row.city}</span>
              </div>
              <span className="font-mono text-emerald-400 tabular-nums">
                Level {row.level} · {row.ecoPoints} pts
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const PickupsAndBinsView: React.FC<
  CommonProps & { pickups: PickupRequest[]; smartBins: SmartBin[] }
> = ({ pickups, smartBins, currentUser, onRefresh }) => {
  const [materialCategory, setMaterialCategory] = useState('Dry Plastic & Cardboard');
  const [estimatedKg, setEstimatedKg] = useState(5);
  const [address, setAddress] = useState('');
  const [preferredDate, setPreferredDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [msg, setMsg] = useState<string | null>(null);

  const isPartnerOrAdmin =
    currentUser.role === 'super_admin' ||
    currentUser.role === 'platform_admin' ||
    currentUser.role === 'recycling_partner';

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/pickups', {
        method: 'POST',
        body: JSON.stringify({
          materialCategory,
          estimatedKg,
          address,
          city: currentUser.city,
          preferredDate,
        }),
      });
      setAddress('');
      setMsg('Collection request submitted. Status will update once an authorised partner confirms.');
      await onRefresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Request failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="holo-panel rounded-2xl p-6">
        <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
          <Truck className="w-6 h-6 text-[#00F5FF]" /> Smart Recycling Scheduler & Bin Status
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Schedule eligible recyclable pickups and view authorised smart bin capacities (unpaired IoT bins are clearly marked offline rather than fabricated).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleRequest} className="lg:col-span-5 holo-panel rounded-2xl p-5 space-y-3.5">
          <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#FF35D3]" /> Schedule Waste Pickup
          </h2>
          <select
            value={materialCategory}
            onChange={(e) => setMaterialCategory(e.target.value)}
            className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
          >
            <option>Dry Plastic & Cardboard</option>
            <option>E-Waste (Devices & Cables)</option>
            <option>Glass & Metal Containers</option>
            <option>Clean Paper & Books</option>
            <option>Textiles for Recycling</option>
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              min={1}
              value={estimatedKg}
              onChange={(e) => setEstimatedKg(Number(e.target.value))}
              placeholder="Approx kg"
              className="rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
            />
            <input
              type="date"
              required
              value={preferredDate}
              onChange={(e) => setPreferredDate(e.target.value)}
              className="rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
            />
          </div>
          <input
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Pickup street address & landmark"
            className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
          />
          <button type="submit" className="w-full py-2.5 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold text-xs">
            Request Collection Pickup
          </button>
          {msg && <div className="text-xs text-cyan-200">{msg}</div>}
        </form>

        <div className="lg:col-span-7 space-y-5">
          <div className="holo-panel rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-display font-bold text-white">Pickup Requests</h2>
            {pickups.length === 0 ? (
              <p className="text-xs text-slate-400">No pickup requests scheduled yet.</p>
            ) : (
              pickups.map((p) => (
                <div key={p.id} className="p-3 rounded-xl bg-[#050810] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-semibold text-white">
                      {p.materialCategory} (~{p.estimatedKg} kg) · {p.preferredDate}
                    </div>
                    <div className="text-slate-400">
                      {p.address}, {p.city} · Status: <span className="text-[#00F5FF] font-mono">{p.status}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(p.status === 'requested' || p.status === 'confirmed') && p.userId === currentUser.id && (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            const nextDate = new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10);
                            await apiRequest(`/api/pickups/${p.id}/reschedule`, {
                              method: 'POST',
                              body: JSON.stringify({ preferredDate: nextDate }),
                            });
                            await onRefresh();
                          }}
                          className="px-2.5 py-1 rounded border border-cyan-500/35 text-cyan-300"
                        >
                          Reschedule +2d
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiRequest(`/api/pickups/${p.id}/status`, {
                              method: 'POST',
                              body: JSON.stringify({ status: 'cancelled' }),
                            });
                            await onRefresh();
                          }}
                          className="px-2.5 py-1 rounded border border-rose-500/35 text-rose-300"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {isPartnerOrAdmin && p.status === 'requested' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/pickups/${p.id}/status`, {
                            method: 'POST',
                            body: JSON.stringify({ status: 'confirmed' }),
                          });
                          await onRefresh();
                        }}
                        className="px-2.5 py-1 rounded bg-cyan-500 text-slate-950 font-semibold"
                      >
                        Confirm
                      </button>
                    )}
                    {isPartnerOrAdmin && (p.status === 'confirmed' || p.status === 'in_transit') && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/pickups/${p.id}/status`, {
                            method: 'POST',
                            body: JSON.stringify({ status: 'completed', verifiedKg: p.estimatedKg }),
                          });
                          await onRefresh();
                        }}
                        className="px-2.5 py-1 rounded bg-emerald-500 text-slate-950 font-semibold"
                      >
                        Complete & Verify
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="holo-panel rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
              <PackageCheck className="w-4 h-4 text-emerald-400" /> Smart Bin Monitoring (IoT-Ready)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {smartBins.map((bin) => (
                <div key={bin.id} className="p-3.5 rounded-xl bg-[#050810] border border-cyan-500/20 space-y-1.5">
                  <div className="font-semibold text-white">{bin.location}</div>
                  <div className="text-slate-400">{bin.city} · {bin.category}</div>
                  <div className="font-mono text-[#00F5FF]">
                    Capacity: {bin.reportedCapacityPct !== null ? `${bin.reportedCapacityPct}%` : 'Sensor Unconnected'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {bin.lastUpdatedBy} · {bin.collectionStatus}
                  </div>
                  {isPartnerOrAdmin && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/api/bins/${bin.id}`, {
                          method: 'POST',
                          body: JSON.stringify({ reportedCapacityPct: 35, collectionStatus: 'nominal' }),
                        });
                        await onRefresh();
                      }}
                      className="mt-1 px-2.5 py-1 rounded border border-cyan-500/35 text-cyan-300"
                    >
                      Log Authorised Inspection (35%)
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const MarketplaceView: React.FC<
  CommonProps & { listings: MarketplaceListing[] }
> = ({ listings, onRefresh }) => {
  const [kind, setKind] = useState('repair_service');
  const [title, setTitle] = useState('');
  const [material, setMaterial] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [quantityNote, setQuantityNote] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/marketplace', {
        method: 'POST',
        body: JSON.stringify({
          listingKind: kind,
          title,
          materialOrCategory: material,
          city,
          quantityNote,
        }),
      });
      setTitle('');
      setMaterial('');
      setQuantityNote('');
      setMsg('Listing published to Exchange Directory.');
      await onRefresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to publish listing.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="holo-panel rounded-2xl p-6">
        <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
          <Store className="w-6 h-6 text-[#FF35D3]" /> Recycling Marketplace & Repair/Reuse Exchange
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Prioritising repair, community reuse workshops, material donations, and verified partner enquiries.
        </p>
      </div>

      <form onSubmit={handlePost} className="holo-panel rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          className="rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
        >
          <option value="repair_service">Repair Service</option>
          <option value="reuse_exchange">Reusable Material Exchange</option>
          <option value="donation">Community Donation</option>
          <option value="workshop">Repair Workshop</option>
          <option value="material_acceptance">Partner Material Acceptance</option>
        </select>
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Listing Title"
          className="rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
        />
        <input
          type="text"
          required
          value={material}
          onChange={(e) => setMaterial(e.target.value)}
          placeholder="Category / Material"
          className="rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
        />
        <input
          type="text"
          required
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="City"
          className="rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
        />
        <button type="submit" className="rounded-lg bg-[#FF35D3] text-slate-950 font-semibold text-xs py-2 px-4">
          Publish Listing
        </button>
      </form>
      {msg && <div className="text-xs text-emerald-300">{msg}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {listings.length === 0 ? (
          <div className="holo-panel rounded-xl p-6 text-xs text-slate-400 col-span-full text-center">
            No listings posted yet. Add a repair service, reusable item, or workshop above.
          </div>
        ) : (
          listings.map((item) => (
            <div key={item.id} className="holo-panel rounded-xl p-4 space-y-2 text-xs">
              <div className="flex justify-between font-mono text-[#00F5FF]">
                <span>{item.listingKind.replace('_', ' ').toUpperCase()}</span>
                <span>{item.city}</span>
              </div>
              <div className="text-sm font-semibold text-white">{item.title}</div>
              <div className="text-slate-300">{item.materialOrCategory}</div>
              <div className="text-slate-400 flex items-center justify-between pt-1">
                <span>By {item.partnerName}</span>
                <span className="text-emerald-300">{item.partnerVerified ? 'Verified Partner' : 'Community'}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const CommunityHubView: React.FC<
  CommonProps & { posts: CommunityPost[] }
> = ({ posts, currentUser, onRefresh }) => {
  const [category, setCategory] = useState('tip');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [commentMap, setCommentMap] = useState<Record<string, string>>({});

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/community', {
      method: 'POST',
      body: JSON.stringify({ category, title, content }),
    });
    setTitle('');
    setContent('');
    await onRefresh();
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="holo-panel rounded-2xl p-6">
        <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
          <MessageSquare className="w-6 h-6 text-[#00F5FF]" /> Community Hub
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Share local recycling tips, campaign updates, and verified sustainability milestones.
        </p>
      </div>

      <form onSubmit={handleCreate} className="holo-panel rounded-2xl p-5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
          >
            <option value="tip">Sustainability Tip</option>
            <option value="campaign">Campaign Announcement</option>
            <option value="achievement">Milestone Share</option>
            <option value="discussion">Discussion Thread</option>
          </select>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Post Title"
            className="sm:col-span-2 rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
          />
        </div>
        <textarea
          rows={3}
          required
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write your update, local guide, or question..."
          className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
        />
        <button type="submit" className="px-5 py-2 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold text-xs">
          Publish Post
        </button>
      </form>

      <div className="space-y-4">
        {posts.length === 0 ? (
          <div className="holo-panel rounded-xl p-6 text-xs text-slate-400 text-center">
            No community posts yet. Start the conversation above.
          </div>
        ) : (
          posts.map((post) => {
            const liked = post.likes.includes(currentUser.id);
            return (
              <div key={post.id} className="holo-panel rounded-2xl p-5 space-y-3">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <div className="text-xs font-mono text-[#00F5FF]">
                      {post.category.toUpperCase()} · {post.authorName}
                    </div>
                    <h2 className="text-base font-display font-bold text-white mt-0.5">{post.title}</h2>
                  </div>
                  <span className="text-xs text-slate-500 font-mono">
                    {new Date(post.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">{post.content}</p>
                <div className="flex items-center gap-4 pt-1 border-t border-white/10 text-xs">
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest(`/api/community/${post.id}/like`, { method: 'POST' });
                      await onRefresh();
                    }}
                    className={`flex items-center gap-1.5 ${liked ? 'text-[#FF35D3]' : 'text-slate-400 hover:text-white'}`}
                  >
                    <Heart className="w-3.5 h-3.5" /> {post.likes.length} Likes
                  </button>
                  <span className="text-slate-400">{post.comments.length} Comments</span>
                </div>
                {post.comments.length > 0 && (
                  <div className="space-y-1.5 pl-3 border-l border-cyan-500/25 text-xs">
                    {post.comments.map((c) => (
                      <div key={c.id} className="text-slate-300">
                        <strong className="text-white">{c.authorName}:</strong> {c.body}
                      </div>
                    ))}
                  </div>
                )}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const text = commentMap[post.id] || '';
                    if (!text.trim()) return;
                    await apiRequest(`/api/community/${post.id}/comment`, {
                      method: 'POST',
                      body: JSON.stringify({ body: text }),
                    });
                    setCommentMap((prev) => ({ ...prev, [post.id]: '' }));
                    await onRefresh();
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={commentMap[post.id] || ''}
                    onChange={(e) => setCommentMap((prev) => ({ ...prev, [post.id]: e.target.value }))}
                    placeholder="Write a comment..."
                    className="flex-1 rounded-lg bg-[#050810] border border-cyan-500/25 px-3 py-1.5 text-xs text-white"
                  />
                  <button type="submit" className="px-3 py-1.5 rounded-lg border border-cyan-500/35 text-xs text-cyan-300">
                    Reply
                  </button>
                </form>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
