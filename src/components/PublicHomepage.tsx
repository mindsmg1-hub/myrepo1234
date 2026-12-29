import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  Bot,
  Building2,
  Calendar,
  Compass,
  Cpu,
  Leaf,
  MapPin,
  Recycle,
  Send,
  ShieldCheck,
  TreePine,
  Users,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type {
  Campaign,
  EnvironmentalEvent,
  Organisation,
  PartnerProfile,
  RecyclingCentre,
  UserProfile,
} from '../types.ts';
import { HolographicGlobe, type GlobeNode } from './HolographicGlobe.tsx';

export interface PublicOverviewData {
  hasSuperAdmin: boolean;
  stats: {
    registeredMembers: number;
    organisations: number;
    recyclingCentresTotal: number;
    recyclingCentresVerified: number;
    activeCampaigns: number;
    verifiedActionsCount: number;
    verifiedMaterialKg: number;
    treesRegistered: number;
    treesConfirmedSurviving: number;
  };
  featuredCampaigns: Campaign[];
  centresPreview: RecyclingCentre[];
  organisations: Organisation[];
  partnerProfiles?: PartnerProfile[];
  topContributors?: { id: string; fullName: string; city: string; ecoPoints: number; level: number }[];
  events: EnvironmentalEvent[];
}

interface PublicHomepageProps {
  overview: PublicOverviewData | null;
  currentUser: UserProfile | null;
  onNavigate: (view: string) => void;
  onOpenAuth: (mode?: 'login' | 'register' | 'admin') => void;
}

export const PublicHomepage: React.FC<PublicHomepageProps> = ({
  overview,
  currentUser,
  onNavigate,
  onOpenAuth,
}) => {
  const [aiPreviewInput, setAiPreviewInput] = useState('How should I segregate dry plastic and small e-waste in India?');
  const [aiPreviewReply, setAiPreviewReply] = useState<string | null>(null);
  const [aiPreviewLoading, setAiPreviewLoading] = useState(false);

  const handleAiPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPreviewInput.trim()) return;
    setAiPreviewLoading(true);
    try {
      const res = await apiRequest<{ reply: string }>('/api/ai/assistant', {
        method: 'POST',
        body: JSON.stringify({ message: aiPreviewInput.trim(), history: [] }),
      });
      setAiPreviewReply(res.reply);
    } catch (err) {
      setAiPreviewReply(err instanceof Error ? err.message : 'AI assistant unavailable.');
    } finally {
      setAiPreviewLoading(false);
    }
  };

  const globeNodes: GlobeNode[] = [
    ...(overview?.centresPreview || []).map((c) => ({
      id: c.id,
      label: c.name,
      kind: 'centre' as const,
      city: c.city,
      country: c.country,
      lat: c.lat,
      lng: c.lng,
      meta: `${c.category.toUpperCase()} · ${c.acceptedMaterials.join(', ')}`,
    })),
    ...(overview?.featuredCampaigns || []).map((camp) => ({
      id: camp.id,
      label: camp.title,
      kind: 'campaign' as const,
      city: camp.city,
      country: 'India',
      lat: camp.lat,
      lng: camp.lng,
      meta: `${camp.registeredUserIds.length}/${camp.volunteerCapacity} volunteers registered`,
    })),
    ...(overview?.organisations || []).map((org) => ({
      id: org.id,
      label: org.name,
      kind: 'organisation' as const,
      city: org.city,
      country: org.country,
      lat: org.lat,
      lng: org.lng,
      meta: `${org.orgType.toUpperCase()} · Verification: ${org.verificationStatus}`,
    })),
  ];

  const stats = overview?.stats;

  return (
    <div className="min-h-screen cyber-grid-bg text-slate-100 flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 border-b border-cyan-500/20 bg-[#030508]/90 backdrop-blur-md">
        <div className="max-w-[1360px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="text-xl font-display font-bold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-[#00F5FF] transition-colors"
          >
            Green Connect
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
            <button
              type="button"
              onClick={() => onNavigate('recycling-map')}
              className="hover:text-[#00F5FF] transition-colors whitespace-nowrap shrink-0"
            >
              Recycling Map
            </button>
            <button
              type="button"
              onClick={() => onNavigate('ai-assistant')}
              className="hover:text-[#00F5FF] transition-colors whitespace-nowrap shrink-0"
            >
              AI Assistant
            </button>
            <button
              type="button"
              onClick={() => onNavigate('segregation')}
              className="hover:text-[#00F5FF] transition-colors whitespace-nowrap shrink-0"
            >
              Segregation Guide
            </button>
            <button
              type="button"
              onClick={() => onNavigate('global-network')}
              className="hover:text-[#00F5FF] transition-colors whitespace-nowrap shrink-0"
            >
              Global Network
            </button>
            <button
              type="button"
              onClick={() => (currentUser ? onNavigate('admin') : onOpenAuth('admin'))}
              className="hover:text-[#FF35D3] transition-colors whitespace-nowrap shrink-0"
            >
              Command Centre
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            {currentUser ? (
              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    currentUser.role === 'super_admin' || currentUser.role === 'platform_admin'
                      ? 'admin'
                      : 'dashboard'
                  )
                }
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#00F5FF] text-slate-950 hover:bg-cyan-300 transition-colors whitespace-nowrap shrink-0"
              >
                Open Workspace
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#00F5FF] text-slate-950 hover:bg-cyan-300 transition-colors whitespace-nowrap shrink-0"
              >
                Sign In / Join
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-[1360px] mx-auto px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            {/* Animated SVG Green Connect Emblem */}
            <div className="flex items-center gap-3">
              <svg width="42" height="42" viewBox="0 0 42 42" fill="none" aria-hidden="true">
                <circle cx="21" cy="21" r="19" stroke="#00F5FF" strokeWidth="1.5" strokeDasharray="5 3" />
                <circle cx="21" cy="21" r="13" stroke="#FF35D3" strokeWidth="1.2" opacity="0.8" />
                <path
                  d="M21 10C15.5 14 14 20.5 17 26C19.2 29.8 24.5 29.5 26.8 25.8C29.5 21.5 27.5 14.5 21 10Z"
                  stroke="#10B981"
                  strokeWidth="1.8"
                  fill="rgba(16, 185, 129, 0.14)"
                />
                <path d="M21 15V28" stroke="#00F5FF" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
              <span className="text-xs font-mono tracking-wider text-[#00F5FF]">
                ENVIRONMENTAL INTELLIGENCE AND COMMUNITY OPERATING SYSTEM
              </span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-display font-extrabold tracking-tight text-white leading-[1.08] text-balance">
              Connect Locally.{' '}
              <span className="text-[#00F5FF] neon-text-cyan">Act Sustainably.</span>{' '}
              <span className="text-[#FF35D3] neon-text-magenta">Grow Globally.</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
              Green Connect unites citizens, students, teachers, schools, residential communities, NGOs, and verified recycling partners into one measurable climate action network powered by Gemini AI and verified impact ledgers.
            </p>

            {/* Required Hero Action Buttons */}
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => (currentUser ? onNavigate('dashboard') : onOpenAuth('register'))}
                className="px-5 py-3 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold text-xs sm:text-sm tracking-wide hover:bg-cyan-300 transition-colors flex items-center gap-2 whitespace-nowrap"
              >
                EXPLORE GREEN CONNECT <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('recycling-map')}
                className="px-5 py-3 rounded-lg border border-[#00F5FF]/50 text-[#00F5FF] font-semibold text-xs sm:text-sm tracking-wide hover:bg-[#00F5FF]/10 transition-colors whitespace-nowrap"
              >
                DISCOVER RECYCLING
              </button>
              <button
                type="button"
                onClick={() => (currentUser ? onNavigate('community') : onOpenAuth('register'))}
                className="px-5 py-3 rounded-lg border border-[#FF35D3]/50 text-[#FF35D3] font-semibold text-xs sm:text-sm tracking-wide hover:bg-[#FF35D3]/10 transition-colors whitespace-nowrap"
              >
                JOIN COMMUNITY
              </button>
              <button
                type="button"
                onClick={() => onNavigate('ai-assistant')}
                className="px-5 py-3 rounded-lg border border-emerald-400/50 text-emerald-300 font-semibold text-xs sm:text-sm tracking-wide hover:bg-emerald-500/10 transition-colors whitespace-nowrap"
              >
                ACCESS AI ASSISTANT
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <HolographicGlobe
              nodes={globeNodes}
              onSelectNode={() => onNavigate('global-network')}
            />
          </div>
        </section>

        {/* Live Database-Backed Telemetry Strip */}
        <section className="border-y border-cyan-500/15 bg-[#05080F]">
          <div className="max-w-[1360px] mx-auto px-6 py-8">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="text-sm font-mono text-[#00F5FF] uppercase tracking-wider">
                Live Operational Ledger (Verified Database Records Only)
              </h2>
              <span className="text-xs text-slate-400 font-mono">
                Unverified claims separated from verified totals
              </span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="holo-panel rounded-xl p-4">
                <div className="text-xs text-slate-400">Registered Members</div>
                <div className="text-2xl sm:text-3xl font-mono font-bold text-white tabular-nums mt-1">
                  {stats ? stats.registeredMembers : '—'}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {stats ? `${stats.organisations} organisations` : 'Loading records'}
                </div>
              </div>
              <div className="holo-panel rounded-xl p-4">
                <div className="text-xs text-slate-400">Verified Material Recycled</div>
                <div className="text-2xl sm:text-3xl font-mono font-bold text-[#00F5FF] tabular-nums mt-1">
                  {stats ? `${stats.verifiedMaterialKg} kg` : '—'}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {stats ? `${stats.verifiedActionsCount} verified actions` : 'Loading records'}
                </div>
              </div>
              <div className="holo-panel rounded-xl p-4">
                <div className="text-xs text-slate-400">Active Campaigns</div>
                <div className="text-2xl sm:text-3xl font-mono font-bold text-[#FF35D3] tabular-nums mt-1">
                  {stats ? stats.activeCampaigns : '—'}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {stats ? `${stats.recyclingCentresTotal} listed recovery hubs` : 'Loading records'}
                </div>
              </div>
              <div className="holo-panel rounded-xl p-4">
                <div className="text-xs text-slate-400">Tree Survival Registry</div>
                <div className="text-2xl sm:text-3xl font-mono font-bold text-emerald-400 tabular-nums mt-1">
                  {stats ? stats.treesConfirmedSurviving : '—'}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {stats ? `Confirmed surviving / ${stats.treesRegistered} planted` : 'Loading records'}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Ecosystem Modules Grid */}
        <section className="max-w-[1360px] mx-auto px-6 py-14 space-y-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-white">
              One Operating System for Verified Environmental Action
            </h2>
            <p className="text-slate-400 mt-2 text-sm sm:text-base">
              Purpose-built interfaces for citizens, student green clubs, volunteer teams, institutions, recycling partners, and platform administrators.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                icon: MapPin,
                title: 'Smart Recycling Map & Eco Radar',
                desc: 'Locate material-specific drop-off points, repair collectives, and active cleanups with distance filtering and partner verification badges.',
                action: 'Open Map',
                target: 'recycling-map',
              },
              {
                icon: Bot,
                title: 'Gemini AI Green Assistant & Waste ID',
                desc: 'Ask sustainability questions or photograph waste items for instant material classification, bin guidance, and uncertainty notes.',
                action: 'Launch AI Tools',
                target: 'waste-identifier',
              },
              {
                icon: Recycle,
                title: 'Segregation Learning & Pickup Scheduler',
                desc: 'Master wet, dry, e-waste, and hazardous separation, then schedule verified partner collections with live status tracking.',
                action: 'Explore Guide',
                target: 'segregation',
              },
              {
                icon: Users,
                title: 'Campaigns, Schools & Volunteer Hub',
                desc: 'Organise neighbourhood drives, manage student Green Clubs, track attendance, and issue verifiable participation certificates.',
                action: 'View Campaigns',
                target: 'campaigns',
              },
              {
                icon: TreePine,
                title: 'Climate Telemetry, Trees & Water',
                desc: 'Monitor real atmospheric weather & AQI feeds, log rainwater harvesting initiatives, and audit planted tree survival over time.',
                action: 'Open Telemetry',
                target: 'air-weather',
              },
              {
                icon: ShieldCheck,
                title: 'Cybernetic Admin Command Centre',
                desc: 'Dedicated multi-panel command workspace with system resonance diagnostics, threat vector logs, CSV ingest, and evidence verification.',
                action: 'Admin Auth',
                target: 'admin-auth',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="holo-panel rounded-xl p-6 flex flex-col justify-between gap-4 transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div className="space-y-3">
                    <Icon className="w-6 h-6 text-[#00F5FF]" />
                    <h3 className="text-lg font-display font-semibold text-white">{item.title}</h3>
                    <p className="text-sm text-slate-400 leading-relaxed">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      item.target === 'admin-auth'
                        ? currentUser
                          ? onNavigate('admin')
                          : onOpenAuth('admin')
                        : onNavigate(item.target)
                    }
                    className="self-start text-xs font-mono font-semibold text-[#00F5FF] hover:text-white flex items-center gap-1.5"
                  >
                    {item.action} <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Preview Strip: Featured Campaigns, Recycling Hubs & Observances */}
        <section className="max-w-[1360px] mx-auto px-6 pb-16 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="holo-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-white flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#FF35D3]" /> Active Community Campaigns
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('campaigns')}
                className="text-xs text-[#00F5FF] hover:underline"
              >
                View all
              </button>
            </div>
            <div className="space-y-3">
              {(overview?.featuredCampaigns || []).map((c) => (
                <div key={c.id} className="p-3 rounded-lg bg-[#060A13] border border-cyan-500/15 space-y-1">
                  <div className="text-sm font-medium text-white">{c.title}</div>
                  <div className="text-xs text-slate-400">
                    {c.city} · {new Date(c.startDate).toLocaleDateString()} · {c.registeredUserIds.length}/{c.volunteerCapacity} registered
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="holo-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#00F5FF]" /> Recovery & Repair Directory
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('recycling-map')}
                className="text-xs text-[#00F5FF] hover:underline"
              >
                Explore map
              </button>
            </div>
            <div className="space-y-3">
              {(overview?.centresPreview || []).slice(0, 3).map((rc) => (
                <div key={rc.id} className="p-3 rounded-lg bg-[#060A13] border border-cyan-500/15 space-y-1">
                  <div className="text-sm font-medium text-white">{rc.name}</div>
                  <div className="text-xs text-slate-400">
                    {rc.city} · {rc.acceptedMaterials.join(', ')} · Status: {rc.verificationStatus}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="holo-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-400" /> Global Environmental Calendar
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="text-xs text-[#00F5FF] hover:underline"
              >
                Full calendar
              </button>
            </div>
            <div className="space-y-3">
              {(overview?.events || []).slice(0, 3).map((evt) => (
                <div key={evt.id} className="p-3 rounded-lg bg-[#060A13] border border-cyan-500/15 space-y-1">
                  <div className="text-sm font-medium text-white">{evt.title}</div>
                  <div className="text-xs text-slate-400">
                    {evt.eventDate} · {evt.description}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive AI Assistant Preview + Partner Organisations + Community Achievements */}
        <section className="max-w-[1360px] mx-auto px-6 pb-16 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 holo-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-semibold text-white flex items-center gap-2">
                <Bot className="w-4 h-4 text-[#00F5FF]" /> AI Sustainability Assistant Preview
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('ai-assistant')}
                className="text-xs text-[#00F5FF] hover:underline whitespace-nowrap"
              >
                Full assistant
              </button>
            </div>
            <form onSubmit={handleAiPreview} className="space-y-2.5">
              <input
                value={aiPreviewInput}
                onChange={(e) => setAiPreviewInput(e.target.value)}
                placeholder="Ask about recycling prep, e-waste, or composting..."
                className="w-full rounded-lg bg-[#050912] border border-cyan-500/30 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#00F5FF]"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={aiPreviewLoading}
                  className="px-3.5 py-2 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" /> {aiPreviewLoading ? 'Asking Gemini...' : 'Ask AI Preview'}
                </button>
                <button
                  type="button"
                  onClick={() => setAiPreviewInput('What items belong in domestic hazardous waste in Indian cities?')}
                  className="px-2.5 py-1.5 rounded border border-cyan-500/25 text-[11px] text-slate-300 hover:border-[#00F5FF]"
                >
                  Hazardous rules
                </button>
              </div>
            </form>
            <div className="rounded-lg bg-[#050912] border border-white/10 p-3 text-xs text-slate-300 min-h-[110px] max-h-44 overflow-y-auto whitespace-pre-wrap">
              {aiPreviewReply ||
                'Try a live question above powered by server-side Gemini AI, or open Smart Waste Identifier to upload an item photo.'}
            </div>
          </div>

          <div className="lg:col-span-4 holo-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-semibold text-white flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#FF35D3]" /> Partner Organisations
              </h3>
              <button
                type="button"
                onClick={() => (currentUser ? onNavigate('partners') : onOpenAuth('register'))}
                className="text-xs text-[#FF35D3] hover:underline whitespace-nowrap"
              >
                Apply as partner
              </button>
            </div>
            <div className="space-y-2.5">
              {(overview?.partnerProfiles || []).length > 0 ? (
                (overview?.partnerProfiles || []).map((p) => (
                  <div key={p.id} className="p-3 rounded-lg bg-[#060A13] border border-fuchsia-500/20 space-y-1">
                    <div className="text-sm font-medium text-white">{p.organisationName}</div>
                    <div className="text-xs text-slate-400">
                      {p.serviceCategories.join(', ')} · {p.operatingAreas.join(', ')} · Verified
                    </div>
                  </div>
                ))
              ) : (
                (overview?.organisations || []).slice(0, 3).map((org) => (
                  <div key={org.id} className="p-3 rounded-lg bg-[#060A13] border border-cyan-500/15 space-y-1">
                    <div className="text-sm font-medium text-white">{org.name}</div>
                    <div className="text-xs text-slate-400">
                      {org.orgType.toUpperCase()} · {org.city} · Status: {org.verificationStatus}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-3 holo-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-semibold text-white flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-400" /> Community Achievements
              </h3>
            </div>
            {(overview?.topContributors || []).length > 0 ? (
              <div className="space-y-2.5">
                {(overview?.topContributors || []).map((c, idx) => (
                  <div key={c.id} className="p-3 rounded-lg bg-[#060A13] border border-emerald-500/20 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-white">#{idx + 1} {c.fullName}</div>
                      <div className="text-slate-400">{c.city} · Level {c.level}</div>
                    </div>
                    <div className="font-mono font-bold text-[#00F5FF] tabular-nums">{c.ecoPoints} pts</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-lg bg-[#060A13] border border-white/10 text-xs text-slate-400 space-y-2">
                <p>No verified member points awarded yet.</p>
                <p className="text-slate-500">
                  Submit a recycling or volunteering action and complete verification to appear on the real impact leaderboard.
                </p>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-cyan-500/20 bg-[#030508]">
        <div className="max-w-[1360px] mx-auto px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-xs text-slate-400">
          <div className="col-span-2 md:col-span-1 space-y-2">
            <div className="text-base font-display font-bold text-white flex items-center gap-2">
              <Leaf className="w-4 h-4 text-emerald-400" /> Green Connect
            </div>
            <p className="text-slate-500 leading-relaxed">
              Connect locally. Act sustainably. Grow globally. Built for India and scalable worldwide.
            </p>
          </div>
          <div className="space-y-2">
            <div className="font-semibold text-slate-200">Core Modules</div>
            <div className="flex flex-col gap-1.5 items-start">
              <button type="button" onClick={() => onNavigate('recycling-map')} className="hover:text-[#00F5FF]">Smart Recycling Map</button>
              <button type="button" onClick={() => onNavigate('segregation')} className="hover:text-[#00F5FF]">Waste Segregation Centre</button>
              <button type="button" onClick={() => onNavigate('ai-assistant')} className="hover:text-[#00F5FF]">AI Green Assistant</button>
              <button type="button" onClick={() => onNavigate('waste-identifier')} className="hover:text-[#00F5FF]">Smart Waste Identifier</button>
            </div>
          </div>
          <div className="space-y-2">
            <div className="font-semibold text-slate-200">Community & Monitoring</div>
            <div className="flex flex-col gap-1.5 items-start">
              <button type="button" onClick={() => onNavigate('campaigns')} className="hover:text-[#00F5FF]">Campaigns & Volunteers</button>
              <button type="button" onClick={() => onNavigate('air-weather')} className="hover:text-[#00F5FF]">Air Quality & Weather</button>
              <button type="button" onClick={() => onNavigate('biodiversity')} className="hover:text-[#00F5FF]">Biodiversity Explorer</button>
              <button type="button" onClick={() => onNavigate('calendar')} className="hover:text-[#00F5FF]">Green Calendar</button>
            </div>
          </div>
          <div className="space-y-2">
            <div className="font-semibold text-slate-200">Portals & Support</div>
            <div className="flex flex-col gap-1.5 items-start">
              <button type="button" onClick={() => onOpenAuth('login')} className="hover:text-[#00F5FF]">Member Sign In</button>
              <button type="button" onClick={() => onOpenAuth('register')} className="hover:text-[#00F5FF]">Register Organisation / Club</button>
              <button type="button" onClick={() => onOpenAuth('admin')} className="hover:text-[#FF35D3]">Admin Command Centre</button>
              <button type="button" onClick={() => onNavigate('support')} className="hover:text-[#00F5FF]">Help & Support</button>
            </div>
          </div>
        </div>
        <div className="border-t border-cyan-500/10 py-4 px-6 max-w-[1360px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>Green Connect Environmental Intelligence OS</span>
          <span className="flex items-center gap-1.5 font-mono">
            <Cpu className="w-3.5 h-3.5 text-[#00F5FF]" /> Server-side Gemini & Supabase-ready Architecture
          </span>
        </div>
      </footer>
    </div>
  );
};
