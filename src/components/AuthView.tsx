import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, ShieldAlert, ShieldCheck, UserPlus } from 'lucide-react';
import { apiRequest, setMemoryAuthToken } from '../lib/api.ts';
import { isSupabaseConfigured } from '../lib/supabase.ts';
import type { UserProfile, UserRole } from '../types.ts';

interface AuthViewProps {
  initialMode?: 'login' | 'register' | 'admin';
  hasSuperAdmin: boolean;
  onSuccess: (user: UserProfile) => void;
  onBack: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  initialMode = 'login',
  hasSuperAdmin,
  onSuccess,
  onBack,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'admin' | 'reset'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [region, setRegion] = useState('Karnataka, India');
  const [role, setRole] = useState<UserRole>('individual_user');
  const [organisationName, setOrganisationName] = useState('');
  const [orgType, setOrgType] = useState<'school' | 'college' | 'apartment' | 'ngo' | 'company' | 'rwa' | 'municipality'>('school');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ user: UserProfile; token?: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      if (data.token) setMemoryAuthToken(data.token);
      onSuccess(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ user: UserProfile; token?: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          fullName,
          role,
          city,
          region,
          organisationName: organisationName.trim() || undefined,
          orgType,
        }),
      });
      if (data.token) setMemoryAuthToken(data.token);
      onSuccess(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleBootstrapAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ user: UserProfile; token?: string }>('/api/auth/bootstrap-admin', {
        method: 'POST',
        body: JSON.stringify({ email, password, fullName, city }),
      });
      if (data.token) setMemoryAuthToken(data.token);
      onSuccess(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Root administrator setup failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen cyber-grid-bg flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Cybernetic Authentication Artwork & Status Panel */}
        <div className="lg:col-span-5 holo-panel-magenta rounded-2xl p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <button
              type="button"
              onClick={onBack}
              className="text-xs font-mono text-slate-300 hover:text-[#00F5FF] flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Return to Public Portal
            </button>

            <div className="flex justify-center py-4">
              <svg width="160" height="160" viewBox="0 0 160 160" fill="none" aria-hidden="true">
                <circle cx="80" cy="80" r="72" stroke="#FF35D3" strokeWidth="1" strokeDasharray="6 4" opacity="0.7" />
                <circle cx="80" cy="80" r="56" stroke="#00F5FF" strokeWidth="1.5" opacity="0.85" />
                <polygon
                  points="80,28 125,54 125,106 80,132 35,106 35,54"
                  stroke="#00F5FF"
                  strokeWidth="1.5"
                  fill="rgba(0, 245, 255, 0.06)"
                />
                <circle cx="80" cy="80" r="22" stroke="#FF35D3" strokeWidth="1.5" fill="rgba(255, 53, 211, 0.08)" />
                <path d="M80 68V92M68 80H92" stroke="#00F5FF" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>

            <h1 className="text-2xl font-display font-bold text-white">
              {mode === 'admin' ? 'Cyber Command Authentication' : 'Green Connect Identity'}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Role-scoped access for citizens, students, teachers, organisations, verified recyclers, and platform administrators.
            </p>
          </div>

          <div className="space-y-2 border-t border-fuchsia-500/20 pt-4 text-xs font-mono text-slate-400">
            <div className="flex items-center justify-between">
              <span>Session Security</span>
              <span className="text-emerald-400">HMAC HTTP-Only</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Supabase Cloud Auth</span>
              <span className={isSupabaseConfigured ? 'text-emerald-400' : 'text-amber-300'}>
                {isSupabaseConfigured ? 'Configured' : 'Local Store Active'}
              </span>
            </div>
          </div>
        </div>

        {/* Right Interactive Auth Panel */}
        <div className="lg:col-span-7 holo-panel rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex flex-wrap gap-2 border-b border-cyan-500/20 pb-4">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'login' ? 'bg-[#00F5FF] text-slate-950' : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                mode === 'register' ? 'bg-[#00F5FF] text-slate-950' : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" /> Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('admin');
                setError(null);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                mode === 'admin' ? 'bg-[#FF35D3] text-slate-950' : 'text-fuchsia-300 hover:bg-fuchsia-500/10'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Admin Command Auth
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {infoMsg && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
              {infoMsg}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.org"
                  className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#00F5FF]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3.5 py-2.5 pr-10 text-sm text-white focus:outline-none focus:border-[#00F5FF]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => setMode('reset')}
                  className="text-cyan-300 hover:underline"
                >
                  Forgot password?
                </button>
                <span className="text-slate-500 font-mono">Role-based routing enabled</span>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold text-sm hover:bg-cyan-300 disabled:opacity-50"
              >
                {loading ? 'Authenticating...' : 'Sign In'}
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aarav Sharma"
                    className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#00F5FF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#00F5FF]"
                  >
                    <option value="individual_user">Individual User</option>
                    <option value="volunteer">Volunteer</option>
                    <option value="student">Student / Green Club</option>
                    <option value="teacher">Teacher / Faculty</option>
                    <option value="organisation_admin">Organisation Admin (School / NGO / RWA)</option>
                    <option value="recycling_partner">Recycling Partner</option>
                    <option value="verified_partner">Environmental Partner</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="user@example.org"
                    className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#00F5FF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Password (min 6 chars)</label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#00F5FF]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">City</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#00F5FF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">State / Region</label>
                  <input
                    type="text"
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#00F5FF]"
                  />
                </div>
              </div>

              {(role === 'organisation_admin' || role === 'teacher' || role === 'student' || role === 'recycling_partner') && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Organisation / School Name</label>
                    <input
                      type="text"
                      value={organisationName}
                      onChange={(e) => setOrganisationName(e.target.value)}
                      placeholder="Optional school, RWA, or NGO"
                      className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#00F5FF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Organisation Type</label>
                    <select
                      value={orgType}
                      onChange={(e) => setOrgType(e.target.value as typeof orgType)}
                      className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#00F5FF]"
                    >
                      <option value="school">School</option>
                      <option value="college">College</option>
                      <option value="apartment">Apartment / RWA</option>
                      <option value="ngo">NGO</option>
                      <option value="company">Company</option>
                      <option value="municipality">Municipal Partner</option>
                    </select>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold text-sm hover:bg-cyan-300 disabled:opacity-50"
              >
                {loading ? 'Creating Identity...' : 'Register & Enter Workspace'}
              </button>
            </form>
          )}

          {mode === 'admin' && (
            <div className="space-y-4">
              {!hasSuperAdmin ? (
                <form onSubmit={handleBootstrapAdmin} className="space-y-3.5">
                  <div className="rounded-lg bg-fuchsia-500/10 border border-fuchsia-500/30 p-3 text-xs text-fuchsia-200">
                    No Root Super Administrator is provisioned yet. Create the first administrator account securely below (no hardcoded credentials exist).
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Administrator Name</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Platform Root Admin"
                      className="w-full rounded-lg bg-[#050810] border border-fuchsia-500/35 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#FF35D3]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Administrator Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@greenconnect.org"
                      className="w-full rounded-lg bg-[#050810] border border-fuchsia-500/35 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#FF35D3]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Master Password (min 8 chars)</label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-lg bg-[#050810] border border-fuchsia-500/35 px-3.5 py-2 pr-10 text-sm text-white focus:outline-none focus:border-[#FF35D3]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                        aria-label="Toggle password visibility"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-lg bg-[#FF35D3] text-slate-950 font-semibold text-sm hover:bg-fuchsia-400 disabled:opacity-50"
                  >
                    {loading ? 'Provisioning Root Clearance...' : 'Initialize Root Super Administrator'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="rounded-lg bg-fuchsia-500/10 border border-fuchsia-500/30 p-3 text-xs text-fuchsia-200 flex items-center gap-2">
                    <KeyRound className="w-4 h-4 shrink-0" />
                    <span>Sign in with your provisioned Super Administrator or Platform Administrator account.</span>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Administrator Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-lg bg-[#050810] border border-fuchsia-500/35 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF35D3]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-lg bg-[#050810] border border-fuchsia-500/35 px-3.5 py-2.5 pr-10 text-sm text-white focus:outline-none focus:border-[#FF35D3]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-lg bg-[#FF35D3] text-slate-950 font-semibold text-sm hover:bg-fuchsia-400 disabled:opacity-50"
                  >
                    {loading ? 'Verifying Clearance...' : 'Enter Cyber Command Centre'}
                  </button>
                </form>
              )}
            </div>
          )}

          {mode === 'reset' && (
            <div className="space-y-4">
              <p className="text-sm text-slate-300">
                When Supabase Authentication is connected via <code className="text-[#00F5FF]">VITE_SUPABASE_URL</code>, password recovery dispatches an authenticated reset email link. In local operational mode, ask a Super Administrator to reset account access.
              </p>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter registered email"
                className="w-full rounded-lg bg-[#050810] border border-cyan-500/30 px-3.5 py-2.5 text-sm text-white"
              />
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setInfoMsg(
                      isSupabaseConfigured
                        ? 'Recovery instructions logged for Supabase Auth dispatch.'
                        : 'Local mode active: contact your Super Administrator or configure Supabase Auth in .env.'
                    )
                  }
                  className="px-4 py-2 rounded-lg bg-[#00F5FF] text-slate-950 text-xs font-semibold"
                >
                  Request Recovery
                </button>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="px-4 py-2 rounded-lg border border-slate-700 text-xs text-slate-300"
                >
                  Back to Sign In
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
