import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertOctagon,
  Award,
  BadgeCheck,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Building2,
  Calendar,
  Camera,
  Compass,
  Droplets,
  Globe,
  GraduationCap,
  HeartHandshake,
  HelpCircle,
  Home,
  Leaf,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Radar,
  Recycle,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Store,
  TreePine,
  Truck,
  Wind,
  X,
} from 'lucide-react';
import { AdminCommandCentre } from './components/AdminCommandCentre.tsx';
import {
  AiGreenAssistantView,
  SmartWasteIdentifierView,
  WasteSegregationCentreView,
} from './components/AiModules.tsx';
import { AuthView } from './components/AuthView.tsx';
import {
  CampaignsView,
  CommunityHubView,
  EcoActionTrackerView,
  MarketplaceView,
  PickupsAndBinsView,
  RewardsAndPassportView,
  VolunteerCentreView,
} from './components/EcoOperationsModules.tsx';
import {
  AirQualityAndWeatherView,
  AnalyticsAndPredictionView,
  CalendarNotificationsSupportSettingsView,
  IssueReportingAndHotspotsView,
  TreesWaterBiodiversityView,
} from './components/MonitoringAndRegistryModules.tsx';
import { OrganisationDashboard } from './components/OrganisationDashboard.tsx';
import { PartnerVerificationView } from './components/PartnerVerificationView.tsx';
import { PersonalDashboard, type WorkspaceSnapshot } from './components/PersonalDashboard.tsx';
import { PublicHomepage, type PublicOverviewData } from './components/PublicHomepage.tsx';
import {
  EcoRadarView,
  GlobalAndNeuralNetworkView,
  SmartRecyclingMapView,
} from './components/RecyclingAndRadarModule.tsx';
import { StudentGreenClubDashboard } from './components/StudentGreenClubDashboard.tsx';
import { apiRequest, setMemoryAuthToken } from './lib/api.ts';
import type {
  BiodiversityRecord,
  CommunityPost,
  EcoChallenge,
  EcoGoal,
  EnvironmentalEvent,
  EnvironmentalReport,
  FacilityReview,
  MarketplaceListing,
  OrganisationInvite,
  PartnerProfile,
  PickupRequest,
  SmartBin,
  SupportTicket,
  TreeRecord,
  UserProfile,
  WaterRecord,
} from './types.ts';

interface FullWorkspaceResponse extends WorkspaceSnapshot {
  pickupRequests: PickupRequest[];
  smartBins: SmartBin[];
  marketplaceListings: MarketplaceListing[];
  communityPosts: CommunityPost[];
  environmentalReports: EnvironmentalReport[];
  treeRegistry: TreeRecord[];
  waterRecords: WaterRecord[];
  biodiversityRecords: BiodiversityRecord[];
  supportTickets: SupportTicket[];
  environmentalEvents: EnvironmentalEvent[];
  organisationInvites: OrganisationInvite[];
  partnerProfiles: PartnerProfile[];
  facilityReviews: FacilityReview[];
  ecoGoals: EcoGoal[];
  ecoChallenges: EcoChallenge[];
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen cyber-grid-bg flex items-center justify-center p-6">
          <div className="holo-panel rounded-2xl p-6 max-w-md space-y-3 text-center">
            <h1 className="text-xl font-display font-bold text-white">Interface Recovery</h1>
            <p className="text-xs text-slate-300">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#00F5FF] text-slate-950 text-xs font-semibold"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const NAV_ITEMS = [
  { id: 'dashboard', label: 'My Eco Home', icon: Home },
  { id: 'recycling-map', label: 'Recycling Map', icon: MapPin },
  { id: 'segregation', label: 'Waste Segregation', icon: BookOpen },
  { id: 'ai-assistant', label: 'AI Green Assistant', icon: Bot },
  { id: 'waste-identifier', label: 'Smart Waste ID', icon: Camera },
  { id: 'campaigns', label: 'Green Campaigns', icon: Compass },
  { id: 'volunteer', label: 'Volunteer Centre', icon: HeartHandshake },
  { id: 'eco-tracker', label: 'Eco Action Tracker', icon: Recycle },
  { id: 'organisation-portal', label: 'Organisation Hub', icon: Building2 },
  { id: 'student-club', label: 'Green Club & School', icon: GraduationCap },
  { id: 'partners', label: 'Partner & Verification', icon: BadgeCheck },
  { id: 'passport', label: 'Eco Passport', icon: ShieldCheck },
  { id: 'rewards', label: 'Eco Rewards', icon: Award },
  { id: 'pickups', label: 'Pickups & Smart Bins', icon: Truck },
  { id: 'marketplace', label: 'Marketplace & Repair', icon: Store },
  { id: 'community', label: 'Community Hub', icon: MessageSquare },
  { id: 'eco-radar', label: 'Eco Radar', icon: Radar },
  { id: 'global-network', label: 'Global & Neural Net', icon: Globe },
  { id: 'issue-reports', label: 'Issue Reporting', icon: AlertOctagon },
  { id: 'air-weather', label: 'AQI & Weather', icon: Wind },
  { id: 'trees', label: 'Tree Care Registry', icon: TreePine },
  { id: 'water', label: 'Water Conservation', icon: Droplets },
  { id: 'biodiversity', label: 'Biodiversity Explorer', icon: Leaf },
  { id: 'analytics', label: 'Analytics & Forecast', icon: BarChart3 },
  { id: 'calendar', label: 'Green Calendar', icon: Calendar },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'support', label: 'Help & Support', icon: HelpCircle },
  { id: 'settings', label: 'Profile & Settings', icon: Settings },
];

export default function App() {
  const [view, setView] = useState<string>('home');
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'admin'>('login');
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [overview, setOverview] = useState<PublicOverviewData | null>(null);
  const [workspace, setWorkspace] = useState<FullWorkspaceResponse | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const loadPublic = useCallback(async () => {
    try {
      const [ov, sess] = await Promise.all([
        apiRequest<PublicOverviewData>('/api/public/overview'),
        apiRequest<{ user: UserProfile | null; hasSuperAdmin: boolean }>('/api/auth/session'),
      ]);
      setOverview(ov);
      setCurrentUser(sess.user);
    } catch (err) {
      console.error('Failed to load initial state:', err);
    }
  }, []);

  const loadWorkspace = useCallback(async () => {
    try {
      const ws = await apiRequest<FullWorkspaceResponse>('/api/workspace');
      setWorkspace(ws);
      setCurrentUser(ws.user);
    } catch {
      setWorkspace(null);
    }
  }, []);

  useEffect(() => {
    void loadPublic();
  }, [loadPublic]);

  useEffect(() => {
    if (currentUser) {
      void loadWorkspace();
    } else {
      setWorkspace(null);
    }
  }, [currentUser?.id, loadWorkspace]);

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } finally {
      setMemoryAuthToken(null);
      setCurrentUser(null);
      setWorkspace(null);
      setView('home');
      await loadPublic();
    }
  };

  const handleAuthSuccess = async (user: UserProfile) => {
    setCurrentUser(user);
    await loadPublic();
    await loadWorkspace();
    if (user.role === 'super_admin' || user.role === 'platform_admin') {
      setView('admin');
    } else {
      setView('dashboard');
    }
  };

  const openAuth = (mode: 'login' | 'register' | 'admin' = 'login') => {
    setAuthMode(mode);
    setView('auth');
  };

  const navigateTo = (target: string) => {
    setMobileMenuOpen(false);
    const protectedViews = [
      'dashboard',
      'eco-tracker',
      'organisation-portal',
      'student-club',
      'partners',
      'volunteer',
      'passport',
      'rewards',
      'pickups',
      'marketplace',
      'community',
      'issue-reports',
      'trees',
      'water',
      'biodiversity',
      'analytics',
      'notifications',
      'settings',
      'admin',
    ];
    if (protectedViews.includes(target) && !currentUser) {
      openAuth(target === 'admin' ? 'admin' : 'login');
      return;
    }
    if (
      target === 'admin' &&
      currentUser &&
      currentUser.role !== 'super_admin' &&
      currentUser.role !== 'platform_admin'
    ) {
      setView('dashboard');
      return;
    }
    setView(target);
  };

  // Dedicated Admin Cyber Command Centre (Distinct Layout)
  if (
    view === 'admin' &&
    currentUser &&
    (currentUser.role === 'super_admin' || currentUser.role === 'platform_admin')
  ) {
    return (
      <AppErrorBoundary>
        <AdminCommandCentre
          currentUser={currentUser}
          onNavigate={navigateTo}
          onLogout={() => void handleLogout()}
        />
      </AppErrorBoundary>
    );
  }

  // Auth Portal
  if (view === 'auth') {
    return (
      <AppErrorBoundary>
        <AuthView
          initialMode={authMode}
          hasSuperAdmin={overview?.hasSuperAdmin ?? false}
          onSuccess={(u) => void handleAuthSuccess(u)}
          onBack={() => setView('home')}
        />
      </AppErrorBoundary>
    );
  }

  // Public Homepage
  if (view === 'home') {
    return (
      <AppErrorBoundary>
        <PublicHomepage
          overview={overview}
          currentUser={currentUser}
          onNavigate={navigateTo}
          onOpenAuth={openAuth}
        />
      </AppErrorBoundary>
    );
  }

  // Render active workspace or public-accessible module
  const centres = workspace?.recyclingCentres || overview?.centresPreview || [];
  const campaigns = workspace?.campaigns || overview?.featuredCampaigns || [];
  const organisations = workspace?.organisations || overview?.organisations || [];
  const events = workspace?.environmentalEvents || overview?.events || [];

  const unreadNotifications = workspace?.notifications.filter((n) => !n.isRead).length || 0;

  const filteredSearchMatches =
    globalSearch.trim().length > 1
      ? [
          ...centres
            .filter((c) => c.name.toLowerCase().includes(globalSearch.toLowerCase()) || c.city.toLowerCase().includes(globalSearch.toLowerCase()))
            .map((c) => ({ label: c.name, type: 'Recycling Centre', target: 'recycling-map' })),
          ...campaigns
            .filter((c) => c.title.toLowerCase().includes(globalSearch.toLowerCase()))
            .map((c) => ({ label: c.title, type: 'Campaign', target: 'campaigns' })),
          ...organisations
            .filter((o) => o.name.toLowerCase().includes(globalSearch.toLowerCase()))
            .map((o) => ({ label: o.name, type: 'Organisation', target: 'global-network' })),
          ...NAV_ITEMS.filter((n) => n.label.toLowerCase().includes(globalSearch.toLowerCase())).map((n) => ({
            label: n.label,
            type: 'Module',
            target: n.id,
          })),
        ].slice(0, 6)
      : [];

  return (
    <AppErrorBoundary>
      <div className="min-h-screen cyber-grid-bg text-slate-100 flex flex-col lg:flex-row">
        {/* Desktop Sidebar (260px) */}
        <aside className="hidden lg:flex lg:w-[260px] lg:shrink-0 flex-col border-r border-cyan-500/20 bg-[#04070D]/95">
          <div className="p-5 border-b border-cyan-500/15 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setView('home')}
              className="text-lg font-display font-bold text-white hover:text-[#00F5FF] transition-colors"
            >
              Green Connect
            </button>
          </div>
          <nav className="flex-1 overflow-y-auto p-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#00F5FF]/15 text-[#00F5FF] border border-[#00F5FF]/40'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'notifications' && unreadNotifications > 0 && (
                    <span className="font-mono text-[11px] text-[#FF35D3]">{unreadNotifications}</span>
                  )}
                </button>
              );
            })}
            {currentUser && (currentUser.role === 'super_admin' || currentUser.role === 'platform_admin') && (
              <button
                type="button"
                onClick={() => setView('admin')}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-[#FF35D3] border border-fuchsia-500/30 hover:bg-fuchsia-500/10 mt-3"
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span>Admin Command Centre</span>
              </button>
            )}
          </nav>
          {currentUser && (
            <div className="p-3 border-t border-cyan-500/15">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-rose-300 hover:bg-rose-500/10"
              >
                <LogOut className="w-4 h-4" /> Sign Out
              </button>
            </div>
          )}
        </aside>

        {/* Main Content Viewport */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Workspace Header */}
          <header className="sticky top-0 z-30 border-b border-cyan-500/20 bg-[#04070D]/90 backdrop-blur-md px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="lg:hidden p-2 rounded-lg border border-cyan-500/30 text-cyan-300"
                aria-label="Toggle navigation"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setView('home')}
                className="lg:hidden text-base font-display font-bold text-white"
              >
                Green Connect
              </button>

              {/* Global Advanced Search */}
              <div className="relative hidden sm:block">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Global search: centres, campaigns, modules..."
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-[#070B14] border border-cyan-500/30 text-xs text-white w-64 md:w-80 focus:outline-none focus:border-[#00F5FF]"
                />
                {filteredSearchMatches.length > 0 && (
                  <div className="absolute left-0 right-0 mt-1.5 rounded-xl bg-[#070B14] border border-cyan-500/40 shadow-2xl p-1.5 z-50 space-y-1">
                    {filteredSearchMatches.map((m, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setGlobalSearch('');
                          navigateTo(m.target);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-cyan-500/15 text-xs flex justify-between"
                      >
                        <span className="text-white truncate">{m.label}</span>
                        <span className="text-[#00F5FF] font-mono shrink-0 ml-2">{m.type}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {currentUser ? (
                <>
                  <button
                    type="button"
                    onClick={() => navigateTo('notifications')}
                    className="p-2 rounded-lg border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/10 relative"
                    aria-label="Notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadNotifications > 0 && (
                      <span className="absolute -top-1 -right-1 text-[10px] font-mono bg-[#FF35D3] text-slate-950 font-bold rounded px-1">
                        {unreadNotifications}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('settings')}
                    className="px-3 py-1.5 rounded-lg border border-cyan-500/30 text-xs text-white hover:border-[#00F5FF] whitespace-nowrap"
                  >
                    {currentUser.fullName}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuth('login')}
                  className="px-4 py-2 rounded-lg bg-[#00F5FF] text-slate-950 text-xs font-semibold whitespace-nowrap"
                >
                  Sign In / Join
                </button>
              )}
            </div>
          </header>

          {/* Mobile Drawer Navigation */}
          {mobileMenuOpen && (
            <div className="lg:hidden border-b border-cyan-500/20 bg-[#04070D] p-3 grid grid-cols-2 gap-1.5 max-h-80 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#070B14] border border-white/10 text-xs text-slate-200 text-left"
                  >
                    <Icon className="w-3.5 h-3.5 text-[#00F5FF] shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Active Module Content */}
          <main className="flex-1 p-4 sm:p-6 max-w-[1320px] w-full mx-auto">
            {view === 'dashboard' && workspace && (
              <PersonalDashboard
                workspace={workspace}
                onNavigate={navigateTo}
                onRefresh={loadWorkspace}
              />
            )}

            {view === 'recycling-map' && (
              <SmartRecyclingMapView
                centres={centres}
                facilityReviews={workspace?.facilityReviews || []}
                currentUser={currentUser}
                onRefresh={async () => {
                  await loadPublic();
                  if (currentUser) await loadWorkspace();
                }}
              />
            )}

            {view === 'segregation' && <WasteSegregationCentreView />}
            {view === 'ai-assistant' && <AiGreenAssistantView />}
            {view === 'waste-identifier' && <SmartWasteIdentifierView />}

            {view === 'eco-radar' && (
              <EcoRadarView
                centres={centres}
                campaigns={campaigns}
                organisations={organisations}
                reports={workspace?.environmentalReports || []}
              />
            )}

            {view === 'global-network' && (
              <GlobalAndNeuralNetworkView
                centres={centres}
                campaigns={campaigns}
                organisations={organisations}
              />
            )}

            {view === 'air-weather' && (
              <AirQualityAndWeatherView defaultCity={currentUser?.city || 'Bengaluru'} />
            )}

            {view === 'campaigns' && currentUser && workspace && (
              <CampaignsView
                campaigns={workspace.campaigns}
                currentUser={currentUser}
                onRefresh={loadWorkspace}
              />
            )}

            {view === 'campaigns' && !currentUser && (
              <div className="holo-panel rounded-2xl p-8 text-center space-y-4">
                <h1 className="text-2xl font-display font-bold text-white">Community Campaigns</h1>
                <p className="text-sm text-slate-400">Sign in to register for local campaigns or create an initiative.</p>
                <button
                  type="button"
                  onClick={() => openAuth('login')}
                  className="px-5 py-2.5 rounded-lg bg-[#00F5FF] text-slate-950 font-semibold text-xs"
                >
                  Sign In to Participate
                </button>
              </div>
            )}

            {view === 'volunteer' && currentUser && workspace && (
              <VolunteerCentreView
                volunteerRecords={workspace.volunteerRecords}
                campaigns={workspace.campaigns}
                currentUser={currentUser}
                onRefresh={loadWorkspace}
              />
            )}

            {view === 'eco-tracker' && currentUser && workspace && (
              <EcoActionTrackerView
                ecoActions={workspace.ecoActions}
                currentUser={currentUser}
                onRefresh={loadWorkspace}
              />
            )}

            {view === 'organisation-portal' && currentUser && workspace && (
              <OrganisationDashboard
                currentUser={currentUser}
                organisations={workspace.organisations}
                invites={workspace.organisationInvites || []}
                campaigns={workspace.campaigns}
                ecoActions={workspace.ecoActions}
                ecoChallenges={workspace.ecoChallenges || []}
                onRefresh={loadWorkspace}
                onNavigate={navigateTo}
              />
            )}

            {view === 'student-club' && currentUser && workspace && (
              <StudentGreenClubDashboard
                currentUser={currentUser}
                organisations={workspace.organisations}
                ecoActions={workspace.ecoActions}
                volunteerRecords={workspace.volunteerRecords}
                trees={workspace.treeRegistry}
                onRefresh={loadWorkspace}
                onNavigate={navigateTo}
              />
            )}

            {view === 'partners' && currentUser && workspace && (
              <PartnerVerificationView
                currentUser={currentUser}
                partners={workspace.partnerProfiles || []}
                organisations={workspace.organisations}
                recyclingCentres={workspace.recyclingCentres}
                ecoActions={workspace.ecoActions}
                biodiversityRecords={workspace.biodiversityRecords}
                onRefresh={loadWorkspace}
              />
            )}

            {(view === 'rewards' || view === 'passport') && currentUser && workspace && (
              <RewardsAndPassportView
                user={currentUser}
                ecoActions={workspace.ecoActions}
                volunteerRecords={workspace.volunteerRecords}
                ecoGoals={workspace.ecoGoals || []}
                ecoChallenges={workspace.ecoChallenges || []}
                leaderboard={workspace.leaderboard}
                onRefresh={loadWorkspace}
              />
            )}

            {view === 'pickups' && currentUser && workspace && (
              <PickupsAndBinsView
                pickups={workspace.pickupRequests}
                smartBins={workspace.smartBins}
                currentUser={currentUser}
                onRefresh={loadWorkspace}
              />
            )}

            {view === 'marketplace' && currentUser && workspace && (
              <MarketplaceView
                listings={workspace.marketplaceListings}
                currentUser={currentUser}
                onRefresh={loadWorkspace}
              />
            )}

            {view === 'community' && currentUser && workspace && (
              <CommunityHubView
                posts={workspace.communityPosts}
                currentUser={currentUser}
                onRefresh={loadWorkspace}
              />
            )}

            {view === 'issue-reports' && currentUser && workspace && (
              <IssueReportingAndHotspotsView
                reports={workspace.environmentalReports}
                currentUser={currentUser}
                onRefresh={loadWorkspace}
              />
            )}

            {(view === 'trees' || view === 'water' || view === 'biodiversity') && currentUser && workspace && (
              <TreesWaterBiodiversityView
                trees={workspace.treeRegistry}
                waterRecords={workspace.waterRecords}
                biodiversity={workspace.biodiversityRecords}
                currentUser={currentUser}
                onRefresh={loadWorkspace}
                initialTab={view}
              />
            )}

            {view === 'analytics' && currentUser && workspace && (
              <AnalyticsAndPredictionView
                ecoActions={workspace.ecoActions}
                campaigns={workspace.campaigns}
              />
            )}

            {(view === 'calendar' || view === 'notifications' || view === 'support' || view === 'settings') && (
              <CalendarNotificationsSupportSettingsView
                section={view}
                events={events}
                notifications={workspace?.notifications || []}
                tickets={workspace?.supportTickets || []}
                currentUser={
                  currentUser || {
                    id: 'guest',
                    email: '',
                    fullName: 'Guest Visitor',
                    role: 'individual_user',
                    city: 'Bengaluru',
                    region: 'India',
                    ecoPoints: 0,
                    level: 1,
                    streakDays: 0,
                    emailVerified: false,
                    isSuspended: false,
                    createdAt: new Date().toISOString(),
                  }
                }
                onRefresh={async () => {
                  await loadPublic();
                  if (currentUser) await loadWorkspace();
                }}
              />
            )}
          </main>
        </div>
      </div>
    </AppErrorBoundary>
  );
}
