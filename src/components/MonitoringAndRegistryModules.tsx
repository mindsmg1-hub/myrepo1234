import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  BarChart3,
  Bell,
  Bot,
  Calendar,
  CloudSun,
  Droplets,
  HelpCircle,
  Leaf,
  Printer,
  Settings,
  ShieldCheck,
  TreePine,
  Upload,
  Wind,
} from 'lucide-react';
import { apiRequest, uploadPlatformFile } from '../lib/api.ts';
import type {
  BiodiversityRecord,
  Campaign,
  EcoAction,
  EnvironmentalEvent,
  EnvironmentalReport,
  NotificationItem,
  SupportTicket,
  TreeRecord,
  UserProfile,
  WaterRecord,
} from '../types.ts';

interface RefreshProps {
  currentUser: UserProfile;
  onRefresh: () => Promise<void>;
}

export const IssueReportingAndHotspotsView: React.FC<
  RefreshProps & { reports: EnvironmentalReport[] }
> = ({ reports, currentUser, onRefresh }) => {
  const [category, setCategory] = useState<EnvironmentalReport['category']>('Overflowing waste bins');
  const [locationText, setLocationText] = useState('');
  const [city, setCity] = useState(currentUser.city);
  const [description, setDescription] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      let photoUrl: string | undefined;
      if (photoFile) {
        const up = await uploadPlatformFile(photoFile, 'issue-reports');
        photoUrl = up.url;
      }
      await apiRequest('/api/reports', {
        method: 'POST',
        body: JSON.stringify({
          category,
          locationText,
          city,
          description,
          photoName: photoFile?.name,
          photoUrl,
        }),
      });
      setLocationText('');
      setDescription('');
      setPhotoFile(null);
      setMsg('Issue submitted for moderator review. Unverified reports are labelled separately.');
      await onRefresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Submission failed.');
    }
  };

  const visibleReports = reports.filter((r) =>
    statusFilter === 'all' ? true : r.status === statusFilter
  );

  return (
    <div className="space-y-6">
      <div className="holo-panel rounded-2xl p-6">
        <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
          <AlertOctagon className="w-6 h-6 text-[#FF35D3]" /> Environmental Issue Reporting & Hotspot Map
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Submit local waste or water pollution concerns. Submissions remain clearly marked as unverified until reviewed by administrators.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleReport} className="lg:col-span-5 holo-panel rounded-2xl p-5 space-y-3.5">
          <h2 className="text-base font-display font-bold text-white">Report Local Issue</h2>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as EnvironmentalReport['category'])}
            className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
          >
            <option>Overflowing waste bins</option>
            <option>Littering</option>
            <option>Illegal dumping</option>
            <option>Unmanaged waste</option>
            <option>Water pollution</option>
            <option>Blocked drainage</option>
            <option>Public cleanliness</option>
            <option>Damaged collection facility</option>
          </select>
          <input
            type="text"
            required
            value={locationText}
            onChange={(e) => setLocationText(e.target.value)}
            placeholder="Street / Ward / Landmark"
            className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
          />
          <input
            type="text"
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City"
            className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
          />
          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the environmental issue..."
            className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
          />
          <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-cyan-500/35 text-xs text-cyan-200 cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>{photoFile ? photoFile.name : 'Attach Issue Photo (Optional)'}</span>
            <input type="file" accept="image/*" className="hidden" onChange={(e) => setPhotoFile(e.target.files?.[0] || null)} />
          </label>
          <button type="submit" className="w-full py-2.5 rounded-lg bg-[#FF35D3] text-slate-950 font-semibold text-xs">
            Submit Issue Report
          </button>
          {msg && <div className="text-xs text-cyan-200">{msg}</div>}
        </form>

        <div className="lg:col-span-7 holo-panel rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-display font-bold text-white">Hotspot Feed ({visibleReports.length})</h2>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-1.5 text-xs text-white"
            >
              <option value="all">All Statuses</option>
              <option value="submitted">Submitted (Unverified)</option>
              <option value="verified">Verified</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>
          {visibleReports.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No environmental issue reports match this filter.</p>
          ) : (
            <div className="space-y-2.5 max-h-[400px] overflow-y-auto pr-1">
              {visibleReports.map((r) => (
                <div key={r.id} className="p-3.5 rounded-xl bg-[#050810] border border-white/10 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="font-semibold text-white">{r.category} · {r.city}</span>
                    <span className="font-mono text-[#FF35D3]">{r.status.toUpperCase()}</span>
                  </div>
                  <p className="text-slate-300">{r.description}</p>
                  <div className="text-slate-500">
                    Location: {r.locationText} · Reported by {r.reporterName} on {new Date(r.createdAt).toLocaleDateString()}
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

export const AirQualityAndWeatherView: React.FC<{ defaultCity: string }> = ({ defaultCity }) => {
  const [city, setCity] = useState(defaultCity?.trim() || 'Bengaluru');
  const [customCity, setCustomCity] = useState('');
  const [telemetry, setTelemetry] = useState<{
    city: string;
    weatherSource: string;
    aqiSource: string;
    activeProviders?: string[];
    iqAirStation?: {
      city: string;
      state: string;
      country: string;
      aqius: number;
      aqicn: number;
      mainPollutant: string;
      ts: string;
    } | null;
    nearbyStations?: { name: string; source: string }[];
    isMeasuredOrModelled: string;
    fetchedAt: string;
    weather?: {
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        wind_speed_10m?: number;
        precipitation?: number;
      };
      daily?: {
        temperature_2m_max?: number[];
        precipitation_probability_max?: number[];
      };
    };
    airQuality?: {
      current?: {
        us_aqi?: number;
        pm2_5?: number;
        pm10?: number;
        nitrogen_dioxide?: number;
        ozone?: number;
        carbon_monoxide?: number;
      };
    };
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadTelemetry = async (selectedCity: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<typeof telemetry>(`/api/env/telemetry?city=${encodeURIComponent(selectedCity)}`);
      setTelemetry(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch telemetry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTelemetry(city);
  }, [city]);

  const aqi = telemetry?.airQuality?.current?.us_aqi ?? null;
  const aqiAdvice =
    aqi === null
      ? 'Awaiting reading'
      : aqi <= 50
      ? 'Good — Favourable for outdoor cleanups and tree-care shifts.'
      : aqi <= 100
      ? 'Moderate — Safe for general outdoor community activities.'
      : aqi <= 150
      ? 'Sensitive groups should limit prolonged outdoor exertion.'
      : 'Unhealthy — Recommend N95 masks or rescheduling strenuous outdoor drives.';

  const handleSearchCity = (e: React.FormEvent) => {
    e.preventDefault();
    if (customCity.trim().length >= 2) {
      setCity(customCity.trim());
    }
  };

  return (
    <div className="space-y-6">
      <div className="holo-panel rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
            <Wind className="w-6 h-6 text-[#00F5FF]" /> Air Quality & Weather Intelligence
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Multi-provider live telemetry (IQAir, WAQI, OpenWeather, WeatherAPI, OpenAQ & Open-Meteo).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form onSubmit={handleSearchCity} className="flex items-center gap-1.5">
            <input
              type="text"
              value={customCity}
              onChange={(e) => setCustomCity(e.target.value)}
              placeholder="Search any city..."
              className="rounded-lg bg-[#050810] border border-cyan-500/35 px-3 py-2 text-xs text-white w-44"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-lg bg-[#00F5FF] text-slate-950 text-xs font-semibold whitespace-nowrap"
            >
              Check
            </button>
          </form>
          <select
            value={['Bengaluru', 'Mumbai', 'New Delhi', 'Chennai', 'Hyderabad', 'Pune', 'Kolkata', 'Ahmedabad'].includes(city) ? city : 'custom'}
            onChange={(e) => {
              if (e.target.value !== 'custom') setCity(e.target.value);
            }}
            className="rounded-lg bg-[#050810] border border-cyan-500/35 px-3 py-2 text-xs text-white"
          >
            {!['Bengaluru', 'Mumbai', 'New Delhi', 'Chennai', 'Hyderabad', 'Pune', 'Kolkata', 'Ahmedabad'].includes(city) && (
              <option value="custom">{city}</option>
            )}
            <option>Bengaluru</option>
            <option>Mumbai</option>
            <option>New Delhi</option>
            <option>Chennai</option>
            <option>Hyderabad</option>
            <option>Pune</option>
            <option>Kolkata</option>
            <option>Ahmedabad</option>
          </select>
        </div>
      </div>

      {loading && <div className="text-xs font-mono text-[#00F5FF]">Fetching live meteorological & AQI feed...</div>}
      {error && <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">{error}</div>}

      {telemetry && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="holo-panel rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
              <Wind className="w-4 h-4 text-[#FF35D3]" /> Air Quality Monitor — {telemetry.city}
            </h2>
            <div className="grid grid-cols-3 gap-3 text-xs font-mono">
              <div className="p-3 rounded-xl bg-[#050810] border border-white/10">
                <div className="text-slate-400">US AQI</div>
                <div className="text-2xl font-bold text-[#00F5FF] tabular-nums mt-1">{aqi ?? '—'}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#050810] border border-white/10">
                <div className="text-slate-400">PM2.5</div>
                <div className="text-2xl font-bold text-white tabular-nums mt-1">
                  {telemetry.airQuality?.current?.pm2_5 ?? '—'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#050810] border border-white/10">
                <div className="text-slate-400">PM10</div>
                <div className="text-2xl font-bold text-white tabular-nums mt-1">
                  {telemetry.airQuality?.current?.pm10 ?? '—'}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
              <div className="p-2.5 rounded-xl bg-[#050810] border border-white/10 flex justify-between">
                <span className="text-slate-400">O₃ (Ozone)</span>
                <span className="text-white tabular-nums">{telemetry.airQuality?.current?.ozone ?? '—'} µg/m³</span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#050810] border border-white/10 flex justify-between">
                <span className="text-slate-400">NO₂</span>
                <span className="text-white tabular-nums">{telemetry.airQuality?.current?.nitrogen_dioxide ?? '—'} µg/m³</span>
              </div>
            </div>
            {telemetry.iqAirStation && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 space-y-1">
                <div className="font-semibold">
                  IQAir Station Active: {telemetry.iqAirStation.city}
                  {telemetry.iqAirStation.state ? `, ${telemetry.iqAirStation.state}` : ''}
                </div>
                <div className="text-[11px] font-mono text-emerald-300/90">
                  Main Pollutant: {telemetry.iqAirStation.mainPollutant.toUpperCase()} · US AQI {telemetry.iqAirStation.aqius} · CN AQI {telemetry.iqAirStation.aqicn}
                </div>
              </div>
            )}
            <div className="p-3 rounded-xl bg-[#050810] border border-cyan-500/20 text-xs text-slate-300 space-y-1">
              <div><strong>Campaign Health Guidance:</strong> {aqiAdvice}</div>
              <div className="text-slate-500">
                Primary Source: {telemetry.aqiSource} ({telemetry.isMeasuredOrModelled}) · Updated {new Date(telemetry.fetchedAt).toLocaleTimeString()}
              </div>
              {telemetry.activeProviders && telemetry.activeProviders.length > 0 && (
                <div className="text-slate-500 font-mono text-[11px]">
                  Active Feeds: {telemetry.activeProviders.join(' · ')}
                </div>
              )}
            </div>
          </div>

          <div className="holo-panel rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
              <CloudSun className="w-4 h-4 text-emerald-400" /> Weather Intelligence
            </h2>
            <div className="grid grid-cols-3 gap-3 text-xs font-mono">
              <div className="p-3 rounded-xl bg-[#050810] border border-white/10">
                <div className="text-slate-400">Temp</div>
                <div className="text-2xl font-bold text-emerald-400 tabular-nums mt-1">
                  {telemetry.weather?.current?.temperature_2m ?? '—'}°C
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#050810] border border-white/10">
                <div className="text-slate-400">Humidity</div>
                <div className="text-2xl font-bold text-white tabular-nums mt-1">
                  {telemetry.weather?.current?.relative_humidity_2m ?? '—'}%
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#050810] border border-white/10">
                <div className="text-slate-400">Wind</div>
                <div className="text-2xl font-bold text-white tabular-nums mt-1">
                  {telemetry.weather?.current?.wind_speed_10m ?? '—'} km/h
                </div>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#050810] border border-cyan-500/20 text-xs text-slate-300 space-y-1.5">
              <div className="flex flex-wrap gap-4">
                <span>
                  Forecast High:{' '}
                  <strong className="text-emerald-300">
                    {telemetry.weather?.daily?.temperature_2m_max?.[0] ?? '—'}°C
                  </strong>
                </span>
                <span>
                  Max Rain Probability Today:{' '}
                  <strong className="text-[#00F5FF]">
                    {telemetry.weather?.daily?.precipitation_probability_max?.[0] ?? '—'}%
                  </strong>
                </span>
              </div>
              <div className="text-slate-500">Weather Source: {telemetry.weatherSource}</div>
            </div>
            {telemetry.nearbyStations && telemetry.nearbyStations.length > 0 && (
              <div className="p-3 rounded-xl bg-[#050810] border border-white/10 text-xs space-y-1">
                <div className="text-slate-400 font-mono text-[11px]">CORROBORATING GROUND STATIONS</div>
                {telemetry.nearbyStations.map((st, idx) => (
                  <div key={idx} className="text-slate-200 flex justify-between">
                    <span className="truncate">{st.name}</span>
                    <span className="text-[#00F5FF] font-mono shrink-0 ml-2">{st.source}</span>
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

export const TreesWaterBiodiversityView: React.FC<
  RefreshProps & {
    trees: TreeRecord[];
    waterRecords: WaterRecord[];
    biodiversity: BiodiversityRecord[];
    initialTab?: 'trees' | 'water' | 'biodiversity';
  }
> = ({ trees, waterRecords, biodiversity, currentUser, onRefresh, initialTab = 'trees' }) => {
  const [tab, setTab] = useState<'trees' | 'water' | 'biodiversity'>(initialTab);

  // Tree form
  const [species, setSpecies] = useState('');
  const [treeLoc, setTreeLoc] = useState('');

  // Water form
  const [waterType, setWaterType] = useState('rainwater_harvesting');
  const [waterDesc, setWaterDesc] = useState('');
  const [waterLitres, setWaterLitres] = useState('');
  const [waterMethod, setWaterMethod] = useState('');

  // Bio form
  const [bioName, setBioName] = useState('');
  const [bioKingdom, setBioKingdom] = useState('bird');
  const [bioDesc, setBioDesc] = useState('');
  const [maskLoc, setMaskLoc] = useState(true);

  return (
    <div className="space-y-6">
      <div className="holo-panel rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
            <TreePine className="w-6 h-6 text-emerald-400" /> Natural Stewardship Registries
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Tree survival auditing, verified water conservation logs, and protected biodiversity observations.
          </p>
        </div>
        <div className="flex gap-2">
          {(['trees', 'water', 'biodiversity'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold capitalize ${
                tab === t ? 'bg-[#00F5FF] text-slate-950' : 'border border-white/15 text-slate-300'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {tab === 'trees' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiRequest('/api/trees', {
                method: 'POST',
                body: JSON.stringify({ species, locationText: treeLoc, city: currentUser.city }),
              });
              setSpecies('');
              setTreeLoc('');
              await onRefresh();
            }}
            className="lg:col-span-4 holo-panel rounded-2xl p-5 space-y-3"
          >
            <h2 className="text-base font-display font-bold text-white">Register Planted Tree</h2>
            <input
              type="text"
              required
              value={species}
              onChange={(e) => setSpecies(e.target.value)}
              placeholder="Species (e.g. Neem, Banyan, Pongamia)"
              className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              value={treeLoc}
              onChange={(e) => setTreeLoc(e.target.value)}
              placeholder="Planting Location"
              className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
            />
            <button type="submit" className="w-full py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs">
              Register Sapling
            </button>
          </form>

          <div className="lg:col-span-8 holo-panel rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-display font-bold text-white">
              Tree Care Registry ({trees.filter((t) => t.survivalStatus === 'confirmed_surviving').length} confirmed surviving / {trees.length} planted)
            </h2>
            {trees.length === 0 ? (
              <p className="text-xs text-slate-400">No trees registered yet.</p>
            ) : (
              trees.map((t) => (
                <div key={t.id} className="p-3.5 rounded-xl bg-[#050810] border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-white">{t.species} · {t.city}</div>
                    <div className="text-slate-400">
                      {t.locationText} · Planted {t.plantedDate} · Care logs: {t.maintenanceLogs.length} · Status: {t.survivalStatus}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest(`/api/trees/${t.id}/care`, {
                        method: 'POST',
                        body: JSON.stringify({ careType: 'Watering & Mulch Check', survivalStatus: 'thriving' }),
                      });
                      await onRefresh();
                    }}
                    className="px-3 py-1.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300"
                  >
                    Log Watering Check
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'water' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiRequest('/api/water', {
                method: 'POST',
                body: JSON.stringify({
                  initiativeType: waterType,
                  description: waterDesc,
                  estimatedLitres: waterLitres ? Number(waterLitres) : null,
                  calculationMethod: waterMethod,
                }),
              });
              setWaterDesc('');
              setWaterLitres('');
              setWaterMethod('');
              await onRefresh();
            }}
            className="lg:col-span-5 holo-panel rounded-2xl p-5 space-y-3"
          >
            <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
              <Droplets className="w-4 h-4 text-[#00F5FF]" /> Log Water Conservation Initiative
            </h2>
            <select
              value={waterType}
              onChange={(e) => setWaterType(e.target.value)}
              className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
            >
              <option value="rainwater_harvesting">Rainwater Harvesting</option>
              <option value="greywater_reuse">Greywater Reuse</option>
              <option value="leak_repair">Leak Repair</option>
              <option value="awareness_drive">Awareness Drive</option>
            </select>
            <textarea
              rows={2}
              required
              value={waterDesc}
              onChange={(e) => setWaterDesc(e.target.value)}
              placeholder="Describe initiative..."
              className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
            />
            <input
              type="number"
              value={waterLitres}
              onChange={(e) => setWaterLitres(e.target.value)}
              placeholder="Estimated litres saved (optional, leave blank if unmeasured)"
              className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={waterMethod}
              onChange={(e) => setWaterMethod(e.target.value)}
              placeholder="Calculation method (e.g. roof area × rainfall mm)"
              className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
            />
            <button type="submit" className="w-full py-2 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold text-xs">
              Save Water Log
            </button>
          </form>

          <div className="lg:col-span-7 holo-panel rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-display font-bold text-white">Water Conservation Records</h2>
            {waterRecords.length === 0 ? (
              <p className="text-xs text-slate-400">No water conservation records logged yet.</p>
            ) : (
              waterRecords.map((w) => (
                <div key={w.id} className="p-3 rounded-xl bg-[#050810] border border-white/10 text-xs space-y-1">
                  <div className="font-semibold text-white">
                    {w.initiativeType.replace('_', ' ')} · {w.estimatedLitres ? `${w.estimatedLitres} L` : 'Qualitative'}
                  </div>
                  <div className="text-slate-300">{w.description}</div>
                  <div className="text-slate-500">Method: {w.calculationMethod} · Status: {w.verificationStatus}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'biodiversity' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiRequest('/api/biodiversity', {
                method: 'POST',
                body: JSON.stringify({
                  commonName: bioName,
                  kingdom: bioKingdom,
                  description: bioDesc,
                  sensitiveLocationMasked: maskLoc,
                }),
              });
              setBioName('');
              setBioDesc('');
              await onRefresh();
            }}
            className="lg:col-span-4 holo-panel rounded-2xl p-5 space-y-3"
          >
            <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
              <Leaf className="w-4 h-4 text-emerald-400" /> Submit Sighting (Moderated)
            </h2>
            <input
              type="text"
              required
              value={bioName}
              onChange={(e) => setBioName(e.target.value)}
              placeholder="Species Name"
              className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
            />
            <select
              value={bioKingdom}
              onChange={(e) => setBioKingdom(e.target.value)}
              className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
            >
              <option value="bird">Bird</option>
              <option value="flora">Plant / Tree</option>
              <option value="pollinator">Pollinator / Insect</option>
              <option value="fauna">Fauna</option>
            </select>
            <textarea
              rows={2}
              required
              value={bioDesc}
              onChange={(e) => setBioDesc(e.target.value)}
              placeholder="Habitat notes..."
              className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
            />
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input type="checkbox" checked={maskLoc} onChange={(e) => setMaskLoc(e.target.checked)} />
              Mask exact GPS coordinates to protect sensitive wildlife
            </label>
            <button type="submit" className="w-full py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs">
              Submit for Review
            </button>
          </form>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {biodiversity.map((b) => (
              <div key={b.id} className="holo-panel rounded-xl p-4 text-xs space-y-1.5">
                <div className="flex justify-between font-mono text-[#00F5FF]">
                  <span>{b.kingdom.toUpperCase()}</span>
                  <span>{b.reviewStatus}</span>
                </div>
                <div className="text-sm font-semibold text-white">{b.commonName}</div>
                <div className="italic text-slate-400">{b.scientificName}</div>
                <p className="text-slate-300">{b.description}</p>
                <div className="text-slate-500">{b.region}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const AnalyticsAndPredictionView: React.FC<{
  ecoActions: EcoAction[];
  campaigns: Campaign[];
}> = ({ ecoActions, campaigns }) => {
  const [prediction, setPrediction] = useState<{
    summary: string;
    assumptions: string[];
    limitations: string[];
    recommendations: string[];
  } | null>(null);
  const [loadingPred, setLoadingPred] = useState(false);
  const [predErr, setPredErr] = useState<string | null>(null);

  const verifiedKg = ecoActions
    .filter((a) => a.verificationStatus === 'verified')
    .reduce((s, a) => s + a.quantityKg, 0);
  const pendingKg = ecoActions
    .filter((a) => a.verificationStatus === 'pending')
    .reduce((s, a) => s + a.quantityKg, 0);

  const byCategory = ecoActions.reduce<Record<string, number>>((acc, a) => {
    const key = a.materialCategory || 'General';
    acc[key] = (acc[key] || 0) + a.quantityKg;
    return acc;
  }, {});
  const maxCatVal = Math.max(1, ...Object.values(byCategory));

  const runPrediction = async () => {
    setLoadingPred(true);
    setPredErr(null);
    try {
      const res = await apiRequest<{ prediction: typeof prediction }>('/api/ai/predict', {
        method: 'POST',
      });
      setPrediction(res.prediction);
    } catch (err) {
      setPredErr(err instanceof Error ? err.message : 'Prediction failed.');
    } finally {
      setLoadingPred(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="holo-panel rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-[#00F5FF]" /> Environmental Analytics & AI Prediction Engine
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            All metrics derived exclusively from database records. Verified totals are separated from unverified submissions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="px-4 py-2 rounded-lg border border-cyan-500/35 text-xs text-cyan-300 flex items-center gap-1.5"
        >
          <Printer className="w-3.5 h-3.5" /> Print / Save PDF Report
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono">
        <div className="holo-panel rounded-xl p-5">
          <div className="text-xs text-slate-400">Verified Material Collected</div>
          <div className="text-3xl font-bold text-emerald-400 tabular-nums mt-1">{verifiedKg.toFixed(1)} kg</div>
        </div>
        <div className="holo-panel rounded-xl p-5">
          <div className="text-xs text-slate-400">Unverified Pending Claims</div>
          <div className="text-3xl font-bold text-amber-300 tabular-nums mt-1">{pendingKg.toFixed(1)} kg</div>
        </div>
        <div className="holo-panel rounded-xl p-5">
          <div className="text-xs text-slate-400">Active Campaigns</div>
          <div className="text-3xl font-bold text-[#FF35D3] tabular-nums mt-1">{campaigns.length}</div>
        </div>
      </div>

      {/* Material Breakdown Bar Chart */}
      <div className="holo-panel rounded-2xl p-5 space-y-4">
        <h2 className="text-base font-display font-bold text-white">Material Distribution (kg recorded)</h2>
        {Object.keys(byCategory).length === 0 ? (
          <p className="text-xs text-slate-400">No material records submitted yet. Log eco actions to populate charts.</p>
        ) : (
          <div className="space-y-3">
            {Object.entries(byCategory).map(([cat, kg]) => (
              <div key={cat} className="space-y-1 text-xs">
                <div className="flex justify-between font-mono">
                  <span className="text-slate-200">{cat}</span>
                  <span className="text-[#00F5FF] tabular-nums">{kg.toFixed(1)} kg</span>
                </div>
                <div className="h-2.5 rounded-full bg-[#060A13] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#00F5FF] to-[#FF35D3]"
                    style={{ width: `${Math.round((kg / maxCatVal) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* AI Eco Prediction Engine */}
      <div className="holo-panel-magenta rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
              <Bot className="w-5 h-5 text-[#FF35D3]" /> AI Eco Prediction Engine
            </h2>
            <p className="text-xs text-slate-400">
              Analyses historical participation & collection records with explicit assumptions and confidence limits.
            </p>
          </div>
          <button
            type="button"
            disabled={loadingPred}
            onClick={() => void runPrediction()}
            className="px-4 py-2 rounded-lg bg-[#FF35D3] text-slate-950 font-semibold text-xs"
          >
            {loadingPred ? 'Analysing History...' : 'Generate Forecast'}
          </button>
        </div>
        {predErr && <div className="text-xs text-rose-300">{predErr}</div>}
        {prediction && (
          <div className="space-y-3 text-xs">
            <p className="text-slate-200 leading-relaxed">{prediction.summary}</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-3 rounded-lg bg-[#050810] border border-white/10">
                <div className="font-semibold text-[#00F5FF] mb-1">Assumptions</div>
                <ul className="list-disc list-inside text-slate-300 space-y-1">
                  {prediction.assumptions.map((a, i) => <li key={i}>{a}</li>)}
                </ul>
              </div>
              <div className="p-3 rounded-lg bg-[#050810] border border-white/10">
                <div className="font-semibold text-amber-300 mb-1">Confidence Limitations</div>
                <ul className="list-disc list-inside text-slate-300 space-y-1">
                  {prediction.limitations.map((l, i) => <li key={i}>{l}</li>)}
                </ul>
              </div>
              <div className="p-3 rounded-lg bg-[#050810] border border-white/10">
                <div className="font-semibold text-emerald-300 mb-1">Recommendations</div>
                <ul className="list-disc list-inside text-slate-300 space-y-1">
                  {prediction.recommendations.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const CalendarNotificationsSupportSettingsView: React.FC<
  RefreshProps & {
    section: 'calendar' | 'notifications' | 'support' | 'settings';
    events: EnvironmentalEvent[];
    notifications: NotificationItem[];
    tickets: SupportTicket[];
  }
> = ({ section, events, notifications, tickets, currentUser, onRefresh }) => {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState('General Support');
  const [fullName, setFullName] = useState(currentUser.fullName);
  const [city, setCity] = useState(currentUser.city);
  const [bio, setBio] = useState(currentUser.bio || '');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  if (section === 'calendar') {
    return (
      <div className="space-y-6">
        <div className="holo-panel rounded-2xl p-6">
          <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
            <Calendar className="w-6 h-6 text-[#00F5FF]" /> Green Calendar & Global Observances
          </h1>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {events.map((ev) => {
            const joined = ev.registeredUserIds.includes(currentUser.id);
            return (
              <div key={ev.id} className="holo-panel rounded-xl p-5 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-mono text-[#00F5FF]">{ev.eventDate}</div>
                  <h2 className="text-base font-bold text-white">{ev.title}</h2>
                  <p className="text-xs text-slate-400">{ev.description}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/api/events/${ev.id}/register`, { method: 'POST' });
                    await onRefresh();
                  }}
                  className={`self-start px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
                    joined ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-[#00F5FF] text-slate-950'
                  }`}
                >
                  {joined ? 'Reminder Active' : 'Set Reminder & RSVP'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (section === 'notifications') {
    return (
      <div className="space-y-5 max-w-4xl mx-auto">
        <div className="holo-panel rounded-2xl p-6">
          <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
            <Bell className="w-6 h-6 text-[#FF35D3]" /> Notifications Centre
          </h1>
        </div>
        {notifications.length === 0 ? (
          <div className="holo-panel rounded-xl p-6 text-xs text-slate-400 text-center">No notifications yet.</div>
        ) : (
          notifications.map((n) => (
            <div key={n.id} className="holo-panel rounded-xl p-4 flex items-center justify-between gap-3 text-xs">
              <div>
                <div className="font-semibold text-white">{n.title}</div>
                <div className="text-slate-400 mt-0.5">{n.message}</div>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/api/notifications/${n.id}/read`, { method: 'POST' });
                    await onRefresh();
                  }}
                  className="px-3 py-1 rounded border border-cyan-500/35 text-cyan-300 shrink-0"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    );
  }

  if (section === 'support') {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="holo-panel rounded-2xl p-6">
          <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
            <HelpCircle className="w-6 h-6 text-[#00F5FF]" /> Help & Support Centre
          </h1>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiRequest('/api/support', {
              method: 'POST',
              body: JSON.stringify({ category, subject, message }),
            });
            setSubject('');
            setMessage('');
            setSavedMsg('Support ticket submitted.');
            await onRefresh();
          }}
          className="holo-panel rounded-2xl p-5 space-y-3"
        >
          <h2 className="text-base font-bold text-white">Submit a Support Ticket</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
            >
              <option>General Support</option>
              <option>Verification Enquiry</option>
              <option>Partner Onboarding</option>
              <option>Technical Issue</option>
            </select>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Ticket Subject"
              className="sm:col-span-2 rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
            />
          </div>
          <textarea
            rows={3}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe your question or issue..."
            className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-xs text-white"
          />
          <button type="submit" className="px-5 py-2 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold text-xs">
            Open Ticket
          </button>
          {savedMsg && <div className="text-xs text-emerald-300">{savedMsg}</div>}
        </form>

        <div className="space-y-2.5">
          {tickets.map((t) => (
            <div key={t.id} className="holo-panel rounded-xl p-4 text-xs space-y-1">
              <div className="flex justify-between font-semibold text-white">
                <span>{t.subject}</span>
                <span className="font-mono text-[#00F5FF]">{t.status.toUpperCase()}</span>
              </div>
              <p className="text-slate-300">{t.message}</p>
              {t.adminReply && <div className="text-emerald-300 pt-1">Admin Reply: {t.adminReply}</div>}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="holo-panel rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {currentUser.avatarUrl && (
            <img src={currentUser.avatarUrl} alt={currentUser.fullName} className="w-12 h-12 rounded-full object-cover border border-[#00F5FF]/40" />
          )}
          <div>
            <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
              <Settings className="w-6 h-6 text-[#00F5FF]" /> Profile & Security Settings
            </h1>
            <p className="text-xs text-slate-400">
              {currentUser.email} · Email Verified: {currentUser.emailVerified ? 'Yes' : 'Pending'} · 2FA: {currentUser.twoFactorEnabled ? 'Enabled' : 'Disabled'}
            </p>
          </div>
        </div>
        <div className="flex gap-2 text-xs">
          {!currentUser.emailVerified && (
            <button
              type="button"
              onClick={async () => {
                await apiRequest('/api/auth/verify-email', { method: 'POST' });
                setSavedMsg('Email verification confirmed.');
                await onRefresh();
              }}
              className="px-3 py-1.5 rounded-lg border border-emerald-500/40 text-emerald-300"
            >
              Verify Email
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              await apiRequest('/api/auth/2fa-toggle', { method: 'POST' });
              setSavedMsg('Updated 2FA security preference.');
              await onRefresh();
            }}
            className="px-3 py-1.5 rounded-lg border border-cyan-500/40 text-cyan-300 flex items-center gap-1"
          >
            <ShieldCheck className="w-3.5 h-3.5" /> {currentUser.twoFactorEnabled ? 'Disable 2FA' : 'Enable 2FA'}
          </button>
        </div>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await apiRequest('/api/auth/profile', {
            method: 'PATCH',
            body: JSON.stringify({ fullName, city, bio }),
          });
          setSavedMsg('Profile settings saved.');
          await onRefresh();
        }}
        className="holo-panel rounded-2xl p-6 space-y-4"
      >
        <div>
          <label className="block text-xs text-slate-400 mb-1">Full Name</label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">City</label>
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Sustainability Bio</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-sm text-white"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="px-5 py-2 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold text-xs">
            Save Profile
          </button>
          <label className="px-4 py-2 rounded-lg border border-cyan-500/35 text-xs text-cyan-300 cursor-pointer flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5" /> Upload Avatar Photo
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const up = await uploadPlatformFile(file, 'avatars');
                await apiRequest('/api/auth/profile', {
                  method: 'PATCH',
                  body: JSON.stringify({ avatarUrl: up.url }),
                });
                setSavedMsg('Profile avatar updated.');
                await onRefresh();
              }}
            />
          </label>
        </div>
        {savedMsg && <div className="text-xs text-emerald-300">{savedMsg}</div>}
      </form>
    </div>
  );
};
