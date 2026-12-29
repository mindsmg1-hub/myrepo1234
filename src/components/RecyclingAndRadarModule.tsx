import React, { useMemo, useState } from 'react';
import { Compass, Globe, MapPin, Navigation, Plus, Radar, Search, Share2, Star } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type {
  Campaign,
  EnvironmentalReport,
  FacilityReview,
  Organisation,
  RecyclingCentre,
  UserProfile,
} from '../types.ts';
import { HolographicGlobe, type GlobeNode } from './HolographicGlobe.tsx';

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

interface RecyclingMapProps {
  centres: RecyclingCentre[];
  facilityReviews?: FacilityReview[];
  currentUser: UserProfile | null;
  onRefresh: () => Promise<void>;
}

export const SmartRecyclingMapView: React.FC<RecyclingMapProps> = ({
  centres,
  facilityReviews = [],
  currentUser,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number }>({
    lat: 12.9716,
    lng: 77.5946,
  });
  const [locationNote, setLocationNote] = useState('Reference origin: Bengaluru (Enable GPS for live distance)');
  const [selectedCentre, setSelectedCentre] = useState<RecyclingCentre | null>(centres[0] || null);
  const [showSubmitForm, setShowSubmitForm] = useState(false);

  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('e-waste');
  const [newAddress, setNewAddress] = useState('');
  const [newCity, setNewCity] = useState(currentUser?.city || 'Bengaluru');
  const [newMaterials, setNewMaterials] = useState('Plastic, Paper, E-Waste');
  const [submitStatus, setSubmitStatus] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [placeLookup, setPlaceLookup] = useState('');
  const [geocoding, setGeocoding] = useState(false);

  const mapsApiConfigured = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);

  const filtered = useMemo(() => {
    return centres
      .map((c) => ({
        ...c,
        distanceKm: haversineKm(userCoords.lat, userCoords.lng, c.lat, c.lng),
      }))
      .filter((c) => (categoryFilter === 'all' ? true : c.category === categoryFilter))
      .filter((c) => (verifiedOnly ? c.verificationStatus === 'verified' : true))
      .filter((c) =>
        search.trim()
          ? c.name.toLowerCase().includes(search.toLowerCase()) ||
            c.city.toLowerCase().includes(search.toLowerCase()) ||
            c.acceptedMaterials.some((m) => m.toLowerCase().includes(search.toLowerCase()))
          : true
      )
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [centres, categoryFilter, verifiedOnly, search, userCoords]);

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setLocationNote('Geolocation is not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationNote(
          `GPS active (${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)})`
        );
      },
      () => {
        setLocationNote('Location permission declined. Using city reference coordinates.');
      }
    );
  };

  const handlePlaceGeocode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (placeLookup.trim().length < 2) return;
    setGeocoding(true);
    try {
      const res = await apiRequest<{
        results: { name: string; lat: number; lng: number; source: string }[];
      }>(`/api/env/geocode?q=${encodeURIComponent(placeLookup.trim())}`);
      if (res.results.length > 0) {
        const hit = res.results[0];
        setUserCoords({ lat: hit.lat, lng: hit.lng });
        setLocationNote(`Centered on ${hit.name} via ${hit.source}`);
      } else {
        setLocationNote(`No coordinates matched "${placeLookup.trim()}".`);
      }
    } catch {
      setLocationNote('Geocoding lookup unavailable right now.');
    } finally {
      setGeocoding(false);
    }
  };

  const handleSubmitCentre = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/recycling-centres', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          category: newCategory,
          address: newAddress,
          city: newCity,
          acceptedMaterials: newMaterials.split(',').map((s) => s.trim()).filter(Boolean),
          lat: userCoords.lat + (Math.random() - 0.5) * 0.08,
          lng: userCoords.lng + (Math.random() - 0.5) * 0.08,
        }),
      });
      setNewName('');
      setNewAddress('');
      setSubmitStatus('Facility submitted to Administrator Verification Queue.');
      setShowSubmitForm(false);
      await onRefresh();
    } catch (err) {
      setSubmitStatus(err instanceof Error ? err.message : 'Sign in required to submit a facility.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="holo-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
            <MapPin className="w-6 h-6 text-[#00F5FF]" /> Smart Recycling & Repair Map
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {locationNote} · {mapsApiConfigured ? 'Google Maps key active' : 'Interactive Vector Map + Alternative Geocoding'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form onSubmit={handlePlaceGeocode} className="flex items-center gap-1.5">
            <input
              type="text"
              value={placeLookup}
              onChange={(e) => setPlaceLookup(e.target.value)}
              placeholder="Center city / pin..."
              className="rounded-lg bg-[#050810] border border-cyan-500/35 px-3 py-2 text-xs text-white w-40"
            />
            <button
              type="submit"
              disabled={geocoding}
              className="px-3 py-2 rounded-lg border border-cyan-500/40 text-xs text-cyan-200 hover:bg-cyan-500/10 whitespace-nowrap"
            >
              {geocoding ? '...' : 'Go'}
            </button>
          </form>
          <button
            type="button"
            onClick={requestLocation}
            className="px-3.5 py-2 rounded-lg border border-cyan-500/40 text-xs font-medium text-[#00F5FF] hover:bg-cyan-500/10 flex items-center gap-1.5"
          >
            <Navigation className="w-3.5 h-3.5" /> Use My Location
          </button>
          {currentUser && (
            <button
              type="button"
              onClick={() => setShowSubmitForm((v) => !v)}
              className="px-3.5 py-2 rounded-lg bg-[#00F5FF] text-slate-950 text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Submit Facility
            </button>
          )}
        </div>
      </div>

      {submitStatus && (
        <div className="rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-4 py-2.5 text-xs text-cyan-200">
          {submitStatus}
        </div>
      )}

      {showSubmitForm && (
        <form onSubmit={handleSubmitCentre} className="holo-panel rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Facility Name"
            className="rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            className="rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
          >
            <option value="plastic">Plastic Recycling</option>
            <option value="paper">Paper Collection</option>
            <option value="glass">Glass Recycling</option>
            <option value="metal">Metal Recycling</option>
            <option value="e-waste">Electronic Waste</option>
            <option value="textile">Textile Collection</option>
            <option value="organic">Organic Waste</option>
            <option value="repair">Repair Centre</option>
            <option value="reuse">Reuse Centre</option>
          </select>
          <input
            type="text"
            required
            value={newCity}
            onChange={(e) => setNewCity(e.target.value)}
            placeholder="City"
            className="rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
          />
          <input
            type="text"
            required
            value={newAddress}
            onChange={(e) => setNewAddress(e.target.value)}
            placeholder="Street Address"
            className="rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white sm:col-span-2"
          />
          <input
            type="text"
            value={newMaterials}
            onChange={(e) => setNewMaterials(e.target.value)}
            placeholder="Accepted materials (comma separated)"
            className="rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#00F5FF] text-slate-950 font-semibold text-xs py-2 px-4 sm:col-span-2 lg:col-span-3 justify-self-start"
          >
            Submit for Verification
          </button>
        </form>
      )}

      {/* Search & Material Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by city, facility name, or material (e.g. e-waste, glass)..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#060A13] border border-cyan-500/30 text-xs text-white"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg bg-[#060A13] border border-cyan-500/30 px-3 py-2 text-xs text-white"
        >
          <option value="all">All Categories</option>
          <option value="e-waste">E-Waste</option>
          <option value="plastic">Plastic</option>
          <option value="paper">Paper</option>
          <option value="glass">Glass</option>
          <option value="metal">Metal</option>
          <option value="repair">Repair & Reuse</option>
        </select>
        <button
          type="button"
          onClick={() => setVerifiedOnly((v) => !v)}
          className={`px-3 py-2 rounded-lg text-xs font-medium border ${
            verifiedOnly
              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
              : 'border-white/15 text-slate-300'
          }`}
        >
          {verifiedOnly ? 'Verified Only: ON' : 'Include Pending Entries'}
        </button>
      </div>

      {/* Geospatial Canvas + Directory List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 holo-panel rounded-2xl p-4 space-y-3">
          <div className="relative h-[380px] rounded-xl bg-[#04070D] border border-cyan-500/25 overflow-hidden">
            <svg viewBox="0 0 800 440" className="w-full h-full">
              {/* Coordinate Grid */}
              {[80, 160, 240, 320, 400].map((y) => (
                <line key={y} x1="0" y1={y} x2="800" y2={y} stroke="rgba(0,245,255,0.08)" />
              ))}
              {[100, 200, 300, 400, 500, 600, 700].map((x) => (
                <line key={x} x1={x} y1="0" x2={x} y2="440" stroke="rgba(0,245,255,0.08)" />
              ))}
              {/* India Lat/Lng Bounding Box Projection: lng 68..97 -> x 80..720, lat 36..7 -> y 40..400 */}
              <polygon
                points="260,60 360,55 470,125 585,135 630,185 520,245 430,310 355,395 290,320 225,220 190,155"
                fill="rgba(0, 245, 255, 0.05)"
                stroke="rgba(0, 245, 255, 0.3)"
                strokeWidth="1.5"
              />
              {filtered.map((c) => {
                const x = Math.max(40, Math.min(760, ((c.lng - 68) / 29) * 640 + 80));
                const y = Math.max(30, Math.min(410, ((36 - c.lat) / 29) * 360 + 40));
                const isSel = selectedCentre?.id === c.id;
                const color =
                  c.verificationStatus === 'verified'
                    ? '#10B981'
                    : c.category === 'repair'
                    ? '#FF35D3'
                    : '#00F5FF';
                return (
                  <g
                    key={c.id}
                    className="cursor-pointer"
                    onClick={() => setSelectedCentre(c)}
                  >
                    <circle cx={x} cy={y} r={isSel ? 14 : 9} fill={color} opacity="0.22" />
                    <circle cx={x} cy={y} r={isSel ? 6 : 4.5} fill={color} />
                    <text x={x + 10} y={y + 4} fill="#E2E8F0" fontSize="11" fontFamily="JetBrains Mono">
                      {c.city}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          {selectedCentre && (
            <div className="p-4 rounded-xl bg-[#050810] border border-cyan-500/25 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-semibold text-white text-sm">{selectedCentre.name}</div>
                  <div className="text-slate-400">
                    {selectedCentre.address}, {selectedCentre.city} · Hours: {selectedCentre.openingHours}
                  </div>
                  <div className="text-[#00F5FF]">
                    Accepted: {selectedCentre.acceptedMaterials.join(', ')} · Verification: {selectedCentre.verificationStatus}
                  </div>
                </div>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${selectedCentre.lat},${selectedCentre.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold"
                >
                  Open Directions
                </a>
              </div>

              <div className="pt-2 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-slate-300 flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5 text-amber-400" /> Community Facility Reviews ({facilityReviews.filter((r) => r.centreId === selectedCentre.id).length})
                  </span>
                </div>
                {facilityReviews.filter((r) => r.centreId === selectedCentre.id).slice(0, 3).map((r) => (
                  <div key={r.id} className="p-2 rounded bg-[#080D18] border border-white/5 text-slate-300">
                    <span className="text-amber-300 font-mono">{r.rating}/5</span> · <strong className="text-white">{r.userName}:</strong> {r.comment}
                  </div>
                ))}
                {currentUser && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!reviewComment.trim()) return;
                      await apiRequest(`/api/recycling-centres/${selectedCentre.id}/reviews`, {
                        method: 'POST',
                        body: JSON.stringify({ rating: reviewRating, comment: reviewComment }),
                      });
                      setReviewComment('');
                      setSubmitStatus('Facility review recorded.');
                      await onRefresh();
                    }}
                    className="flex flex-wrap gap-2"
                  >
                    <select
                      value={reviewRating}
                      onChange={(e) => setReviewRating(Number(e.target.value))}
                      className="rounded bg-[#080D18] border border-cyan-500/30 px-2 py-1 text-white"
                    >
                      <option value={5}>5 Stars</option>
                      <option value={4}>4 Stars</option>
                      <option value={3}>3 Stars</option>
                      <option value={2}>2 Stars</option>
                      <option value={1}>1 Star</option>
                    </select>
                    <input
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Leave facility feedback..."
                      className="flex-1 min-w-[160px] rounded bg-[#080D18] border border-cyan-500/30 px-2.5 py-1 text-white"
                    />
                    <button type="submit" className="px-3 py-1 rounded bg-cyan-500/20 border border-cyan-500/40 text-cyan-200 font-semibold">
                      Post Review
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-3 max-h-[520px] overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <div className="holo-panel rounded-xl p-6 text-xs text-slate-400 text-center">
              No facilities match your current filter. Try clearing search or toggling pending entries.
            </div>
          ) : (
            filtered.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCentre(c)}
                className={`w-full text-left p-4 rounded-xl border transition-colors ${
                  selectedCentre?.id === c.id
                    ? 'holo-panel border-[#00F5FF]'
                    : 'bg-[#060A13] border-white/10 hover:border-cyan-500/40'
                }`}
              >
                <div className="flex justify-between items-start gap-2">
                  <span className="text-sm font-semibold text-white">{c.name}</span>
                  <span className="text-xs font-mono text-[#00F5FF] tabular-nums shrink-0">
                    {Math.round(c.distanceKm)} km
                  </span>
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  {c.city} · {c.category} · Status: {c.verificationStatus}
                </div>
                <div className="text-xs text-slate-300 mt-1.5">
                  Materials: {c.acceptedMaterials.join(', ')}
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

interface EcoRadarProps {
  centres: RecyclingCentre[];
  campaigns: Campaign[];
  organisations: Organisation[];
  reports: EnvironmentalReport[];
}

export const EcoRadarView: React.FC<EcoRadarProps> = ({
  centres,
  campaigns,
  organisations,
  reports,
}) => {
  const [radiusKm, setRadiusKm] = useState(1500);
  const [kindFilter, setKindFilter] = useState<'all' | 'centre' | 'campaign' | 'org' | 'report'>('all');

  const items = [
    ...centres.map((c) => ({
      id: c.id,
      kind: 'centre' as const,
      title: c.name,
      city: c.city,
      distKm: Math.round(haversineKm(12.9716, 77.5946, c.lat, c.lng)),
      angle: ((c.lat * 37 + c.lng * 19) % 360 + 360) % 360,
    })),
    ...campaigns.map((c) => ({
      id: c.id,
      kind: 'campaign' as const,
      title: c.title,
      city: c.city,
      distKm: Math.round(haversineKm(12.9716, 77.5946, c.lat, c.lng)),
      angle: ((c.lat * 51 + c.lng * 23) % 360 + 360) % 360,
    })),
    ...organisations.map((o) => ({
      id: o.id,
      kind: 'org' as const,
      title: o.name,
      city: o.city,
      distKm: Math.round(haversineKm(12.9716, 77.5946, o.lat, o.lng)),
      angle: ((o.lat * 43 + o.lng * 29) % 360 + 360) % 360,
    })),
    ...reports.map((r) => ({
      id: r.id,
      kind: 'report' as const,
      title: `${r.category} (${r.status})`,
      city: r.city,
      distKm: Math.round(haversineKm(12.9716, 77.5946, r.lat, r.lng)),
      angle: ((r.lat * 61 + r.lng * 13) % 360 + 360) % 360,
    })),
  ]
    .filter((i) => (kindFilter === 'all' ? true : i.kind === kindFilter))
    .filter((i) => i.distKm <= radiusKm);

  return (
    <div className="space-y-6">
      <div className="holo-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
            <Radar className="w-6 h-6 text-[#00F5FF]" /> Eco Radar Discovery
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Distance-calibrated scan across directory centres, active campaigns, organisations, and issue reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-2 text-slate-300 font-mono">
            Range: {radiusKm} km
            <input
              type="range"
              min={50}
              max={2500}
              step={50}
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
            />
          </label>
          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as typeof kindFilter)}
            className="rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-1.5 text-white"
          >
            <option value="all">All Entities</option>
            <option value="centre">Recycling Centres</option>
            <option value="campaign">Active Campaigns</option>
            <option value="org">Organisations</option>
            <option value="report">Issue Reports</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-5 holo-panel rounded-2xl p-6 flex justify-center">
          <div className="relative w-72 h-72 rounded-full border border-cyan-500/40 bg-[#04070E] overflow-hidden">
            {/* Concentric Rings */}
            <div className="absolute inset-8 rounded-full border border-cyan-500/20" />
            <div className="absolute inset-16 rounded-full border border-cyan-500/20" />
            <div className="absolute inset-24 rounded-full border border-cyan-500/20" />
            <div className="absolute left-1/2 top-0 bottom-0 w-px bg-cyan-500/15" />
            <div className="absolute top-1/2 left-0 right-0 h-px bg-cyan-500/15" />
            {/* Sweeping Arm */}
            <div
              className="absolute inset-0 animate-radar-sweep"
              style={{
                background:
                  'conic-gradient(from 0deg, rgba(0,245,255,0.28) 0deg, rgba(0,245,255,0) 55deg)',
              }}
            />
            {items.map((item) => {
              const rNorm = Math.min(0.92, item.distKm / Math.max(100, radiusKm));
              const rad = (item.angle * Math.PI) / 180;
              const xPct = 50 + Math.cos(rad) * rNorm * 45;
              const yPct = 50 + Math.sin(rad) * rNorm * 45;
              const dotColor =
                item.kind === 'centre'
                  ? 'bg-[#00F5FF]'
                  : item.kind === 'campaign'
                  ? 'bg-[#FF35D3]'
                  : item.kind === 'org'
                  ? 'bg-emerald-400'
                  : 'bg-amber-400';
              return (
                <div
                  key={item.id}
                  title={`${item.title} (${item.distKm} km)`}
                  style={{ left: `${xPct}%`, top: `${yPct}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full ${dotColor}`}
                />
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-3.5 rounded-xl bg-[#060A13] border border-cyan-500/20 flex items-center justify-between gap-3 text-xs"
            >
              <div>
                <div className="font-semibold text-white">{item.title}</div>
                <div className="text-slate-400">
                  {item.kind.toUpperCase()} · {item.city}
                </div>
              </div>
              <span className="font-mono text-[#00F5FF] tabular-nums">{item.distKm} km</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

interface GlobalAndNeuralProps {
  centres: RecyclingCentre[];
  campaigns: Campaign[];
  organisations: Organisation[];
}

export const GlobalAndNeuralNetworkView: React.FC<GlobalAndNeuralProps> = ({
  centres,
  campaigns,
  organisations,
}) => {
  const [selectedEntity, setSelectedEntity] = useState<string>('Select a node in the Neural Eco Network to inspect connections.');

  const globeNodes: GlobeNode[] = [
    ...centres.map((c) => ({
      id: c.id,
      label: c.name,
      kind: 'centre' as const,
      city: c.city,
      country: c.country,
      lat: c.lat,
      lng: c.lng,
      meta: `${c.category} · ${c.acceptedMaterials.join(', ')}`,
    })),
    ...campaigns.map((c) => ({
      id: c.id,
      label: c.title,
      kind: 'campaign' as const,
      city: c.city,
      country: 'India',
      lat: c.lat,
      lng: c.lng,
      meta: `${c.registeredUserIds.length}/${c.volunteerCapacity} volunteers`,
    })),
    ...organisations.map((o) => ({
      id: o.id,
      label: o.name,
      kind: 'organisation' as const,
      city: o.city,
      country: o.country,
      lat: o.lat,
      lng: o.lng,
      meta: `${o.orgType} · ${o.verificationStatus}`,
    })),
  ];

  // Build Neural Eco Network graph nodes
  const neuralNodes = [
    { id: 'core', label: 'Green Connect Core', x: 360, y: 180, color: '#00F5FF', info: 'Central verified sustainability & telemetry bus' },
    ...organisations.slice(0, 3).map((o, i) => ({
      id: o.id,
      label: o.name,
      x: 130,
      y: 75 + i * 105,
      color: '#10B981',
      info: `Organisation (${o.orgType}) in ${o.city} · Status: ${o.verificationStatus}`,
    })),
    ...campaigns.slice(0, 3).map((c, i) => ({
      id: c.id,
      label: c.title.slice(0, 26),
      x: 590,
      y: 75 + i * 105,
      color: '#FF35D3',
      info: `Campaign in ${c.city} · ${c.registeredUserIds.length} registered`,
    })),
  ];

  return (
    <div className="space-y-6">
      <div className="holo-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
            <Globe className="w-6 h-6 text-[#00F5FF]" /> Global Green Network & Neural Eco Graph
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Explore geographic participation clusters and live relational connections across organisations, campaigns, and recovery centres.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5">
          <HolographicGlobe nodes={globeNodes} />
        </div>

        <div className="lg:col-span-7 holo-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
              <Share2 className="w-4 h-4 text-[#FF35D3]" /> Neural Eco Network
            </h2>
            <span className="text-xs font-mono text-slate-400">Click any entity node</span>
          </div>
          <div className="rounded-xl bg-[#04070D] border border-cyan-500/20 p-2">
            <svg viewBox="0 0 720 360" className="w-full h-72">
              {neuralNodes
                .filter((n) => n.id !== 'core')
                .map((n) => (
                  <line
                    key={`edge_${n.id}`}
                    x1={360}
                    y1={180}
                    x2={n.x}
                    y2={n.y}
                    stroke="rgba(0, 245, 255, 0.35)"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />
                ))}
              {neuralNodes.map((n) => (
                <g
                  key={n.id}
                  className="cursor-pointer"
                  onClick={() => setSelectedEntity(`${n.label}: ${n.info}`)}
                >
                  <circle cx={n.x} cy={n.y} r="18" fill={n.color} opacity="0.16" />
                  <circle cx={n.x} cy={n.y} r="7" fill={n.color} />
                  <text
                    x={n.x}
                    y={n.y + 28}
                    textAnchor="middle"
                    fill="#E2E8F0"
                    fontSize="11"
                    fontFamily="Plus Jakarta Sans"
                  >
                    {n.label}
                  </text>
                </g>
              ))}
            </svg>
          </div>
          <div className="p-3 rounded-lg bg-[#050810] border border-cyan-500/20 text-xs text-cyan-200 flex items-center gap-2">
            <Compass className="w-4 h-4 shrink-0 text-[#00F5FF]" />
            <span>{selectedEntity}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
