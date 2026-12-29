import React, { useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  FileUp,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { apiRequest, uploadPlatformFile } from '../lib/api.ts';
import type {
  BiodiversityRecord,
  EcoAction,
  Organisation,
  PartnerProfile,
  RecyclingCentre,
  UserProfile,
} from '../types.ts';

interface PartnerVerificationViewProps {
  currentUser: UserProfile;
  partners: PartnerProfile[];
  organisations: Organisation[];
  recyclingCentres: RecyclingCentre[];
  ecoActions: EcoAction[];
  biodiversityRecords: BiodiversityRecord[];
  onRefresh: () => Promise<void>;
}

export const PartnerVerificationView: React.FC<PartnerVerificationViewProps> = ({
  currentUser,
  partners,
  organisations,
  recyclingCentres,
  ecoActions,
  biodiversityRecords,
  onRefresh,
}) => {
  const [organisationName, setOrganisationName] = useState('');
  const [contactEmail, setContactEmail] = useState(currentUser.email);
  const [contactPhone, setContactPhone] = useState('');
  const [serviceCategories, setServiceCategories] = useState('Recycling Collection, E-Waste Recovery');
  const [operatingAreas, setOperatingAreas] = useState(currentUser.city || 'Bengaluru');
  const [acceptedMaterials, setAcceptedMaterials] = useState('Plastic, Paper, Metal, E-Waste');
  const [docName, setDocName] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState('');

  const isVerifier =
    currentUser.role === 'super_admin' ||
    currentUser.role === 'platform_admin' ||
    currentUser.role === 'organisation_admin' ||
    currentUser.role === 'teacher';
  const isAdmin = currentUser.role === 'super_admin' || currentUser.role === 'platform_admin';

  const handleUploadDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadPlatformFile(file, 'partner-docs');
      setDocName(file.name);
      setDocUrl(uploaded.url);
      setStatusMsg(`Document uploaded via ${uploaded.provider}: ${file.name}`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Document upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmitPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    try {
      await apiRequest('/api/partners', {
        method: 'POST',
        body: JSON.stringify({
          organisationName,
          contactEmail,
          contactPhone,
          serviceCategories: serviceCategories.split(',').map((s) => s.trim()).filter(Boolean),
          operatingAreas: operatingAreas.split(',').map((s) => s.trim()).filter(Boolean),
          acceptedMaterials: acceptedMaterials.split(',').map((s) => s.trim()).filter(Boolean),
          documentName: docName || undefined,
          documentUrl: docUrl || undefined,
        }),
      });
      setOrganisationName('');
      setContactPhone('');
      setDocName('');
      setDocUrl('');
      setStatusMsg('Partner application submitted for administrator verification.');
      await onRefresh();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to submit partner application.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
          <BadgeCheck className="w-6 h-6 text-[#00F5FF]" /> Partner Network & Verification Centre
        </h1>
        <p className="text-sm text-slate-400">
          Apply for verified environmental or collection partner status, upload compliance documents, and review community submissions.
        </p>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-xs text-cyan-200">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 holo-panel rounded-xl p-5 space-y-4">
          <h2 className="font-display font-semibold text-white">Apply as Verified Partner</h2>
          <form onSubmit={handleSubmitPartner} className="space-y-2.5 text-xs">
            <input
              required
              value={organisationName}
              onChange={(e) => setOrganisationName(e.target.value)}
              placeholder="Partner / Recycler Entity Name"
              className="w-full rounded-lg bg-[#050912] border border-cyan-500/30 px-3 py-2 text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="Contact Email"
                className="rounded-lg bg-[#050912] border border-cyan-500/30 px-3 py-2 text-white"
              />
              <input
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="Phone Number"
                className="rounded-lg bg-[#050912] border border-cyan-500/30 px-3 py-2 text-white"
              />
            </div>
            <input
              value={serviceCategories}
              onChange={(e) => setServiceCategories(e.target.value)}
              placeholder="Service categories (comma-separated)"
              className="w-full rounded-lg bg-[#050912] border border-cyan-500/30 px-3 py-2 text-white"
            />
            <input
              value={operatingAreas}
              onChange={(e) => setOperatingAreas(e.target.value)}
              placeholder="Operating cities / zones"
              className="w-full rounded-lg bg-[#050912] border border-cyan-500/30 px-3 py-2 text-white"
            />
            <input
              value={acceptedMaterials}
              onChange={(e) => setAcceptedMaterials(e.target.value)}
              placeholder="Accepted materials"
              className="w-full rounded-lg bg-[#050912] border border-cyan-500/30 px-3 py-2 text-white"
            />
            <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-cyan-500/40 bg-[#050912] cursor-pointer text-cyan-300">
              <FileUp className="w-4 h-4" />
              <span>{uploading ? 'Uploading...' : docName ? `Attached: ${docName}` : 'Upload Verification License / ID (PDF, PNG, JPG)'}</span>
              <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" className="hidden" onChange={(e) => void handleUploadDoc(e)} />
            </label>
            <button type="submit" disabled={uploading} className="w-full py-2.5 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold">
              Submit Partner Application
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 holo-panel rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-semibold text-white">Partner Profiles ({partners.length})</h2>
            {isAdmin && (
              <input
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Reviewer decision note..."
                className="rounded bg-[#050912] border border-cyan-500/30 px-3 py-1.5 text-xs text-white w-60"
              />
            )}
          </div>
          {partners.length === 0 ? (
            <p className="text-xs text-slate-400">No partner applications filed yet.</p>
          ) : (
            <div className="space-y-3 text-xs">
              {partners.map((p) => (
                <div key={p.id} className="p-3.5 rounded-lg bg-[#050912] border border-cyan-500/20 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="font-semibold text-white">{p.organisationName}</span>
                    <span className="font-mono text-[#00F5FF]">{p.verificationStatus}</span>
                  </div>
                  <div className="text-slate-400">
                    {p.serviceCategories.join(', ')} · {p.operatingAreas.join(', ')} · {p.contactPhone}
                  </div>
                  {p.reviewerNotes && <div className="text-amber-300">Note: {p.reviewerNotes}</div>}
                  {p.documentUrl && (
                    <a href={p.documentUrl} target="_blank" rel="noreferrer" className="text-[#00F5FF] underline inline-block">
                      View Uploaded Document ({p.documentName})
                    </a>
                  )}
                  {isAdmin && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {(['verified', 'needs_documents', 'rejected'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={async () => {
                            await apiRequest(`/api/partners/${p.id}/verify`, {
                              method: 'POST',
                              body: JSON.stringify({ status: st, reviewerNotes: reviewNote }),
                            });
                            await onRefresh();
                          }}
                          className="px-2.5 py-1 rounded border border-cyan-500/30 text-slate-200 hover:border-[#00F5FF]"
                        >
                          Mark {st}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {isVerifier && (
        <div className="holo-panel rounded-xl p-5 space-y-4">
          <h2 className="font-display font-semibold text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#FF35D3]" /> Unified Verification Queue
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <div className="font-mono text-[#00F5FF]">
                Pending Eco Actions ({ecoActions.filter((a) => a.verificationStatus === 'pending').length})
              </div>
              {ecoActions
                .filter((a) => a.verificationStatus === 'pending')
                .slice(0, 6)
                .map((act) => (
                  <div key={act.id} className="p-3 rounded-lg bg-[#050912] border border-cyan-500/20 flex justify-between items-center gap-2">
                    <div>
                      <div className="font-semibold text-white">{act.userName} · {act.actionType} ({act.quantityKg} kg)</div>
                      <div className="text-slate-400">{act.description}</div>
                      {act.evidenceUrl && (
                        <a href={act.evidenceUrl} target="_blank" rel="noreferrer" className="text-[#00F5FF] underline">
                          Inspect Evidence File
                        </a>
                      )}
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/eco-actions/${act.id}/verify`, {
                            method: 'POST',
                            body: JSON.stringify({ status: 'verified', reviewerNotes: reviewNote }),
                          });
                          await onRefresh();
                        }}
                        className="p-1.5 rounded bg-emerald-500 text-slate-950"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/eco-actions/${act.id}/verify`, {
                            method: 'POST',
                            body: JSON.stringify({ status: 'rejected', reviewerNotes: reviewNote }),
                          });
                          await onRefresh();
                        }}
                        className="p-1.5 rounded bg-rose-500/20 text-rose-300"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>

            {isAdmin && (
              <div className="space-y-2">
                <div className="font-mono text-[#FF35D3]">
                  Pending Facilities, Orgs & Species ({recyclingCentres.filter((c) => c.verificationStatus === 'pending').length + organisations.filter((o) => o.verificationStatus === 'pending').length + biodiversityRecords.filter((b) => b.reviewStatus === 'pending').length})
                </div>
                {recyclingCentres
                  .filter((c) => c.verificationStatus === 'pending')
                  .slice(0, 4)
                  .map((c) => (
                    <div key={c.id} className="p-3 rounded-lg bg-[#050912] border border-fuchsia-500/20 flex justify-between items-center">
                      <div>
                        <div className="font-semibold text-white">{c.name}</div>
                        <div className="text-slate-400">{c.city} · {c.category}</div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/recycling-centres/${c.id}/verify`, {
                            method: 'POST',
                            body: JSON.stringify({ status: 'verified' }),
                          });
                          await onRefresh();
                        }}
                        className="px-2.5 py-1 rounded bg-emerald-500 text-slate-950 font-semibold"
                      >
                        Verify
                      </button>
                    </div>
                  ))}
                {biodiversityRecords
                  .filter((b) => b.reviewStatus === 'pending')
                  .slice(0, 3)
                  .map((b) => (
                    <div key={b.id} className="p-3 rounded-lg bg-[#050912] border border-emerald-500/20 flex justify-between items-center">
                      <div>
                        <div className="font-semibold text-white">{b.commonName}</div>
                        <div className="text-slate-400">{b.kingdom} · {b.region}</div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/biodiversity/${b.id}/review`, {
                            method: 'POST',
                            body: JSON.stringify({ status: 'approved' }),
                          });
                          await onRefresh();
                        }}
                        className="px-2.5 py-1 rounded bg-emerald-500 text-slate-950 font-semibold"
                      >
                        Approve
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
