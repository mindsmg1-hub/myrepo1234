import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  ApiMonitoringLog,
  AuditLogEntry,
  BiodiversityRecord,
  Campaign,
  CommunityPost,
  EcoAction,
  EcoChallenge,
  EcoGoal,
  EnvironmentalEvent,
  EnvironmentalReport,
  FacilityReview,
  MarketplaceListing,
  NotificationItem,
  Organisation,
  OrganisationInvite,
  PartnerProfile,
  PickupRequest,
  RecyclingCentre,
  SmartBin,
  SupportTicket,
  TreeRecord,
  UserProfile,
  UserRole,
  VolunteerRecord,
  WaterRecord,
} from '../src/types.ts';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

export interface SecurityEvent {
  id: string;
  eventType: 'failed_login' | 'duplicate_submission' | 'rate_limit' | 'role_violation' | 'admin_bootstrap';
  actor: string;
  detail: string;
  severity: 'low' | 'medium' | 'high';
  timestamp: string;
}

export interface DataImportRecord {
  id: string;
  fileName: string;
  targetCollection: string;
  rowsProcessed: number;
  rowsFailed: number;
  importedBy: string;
  status: 'completed' | 'partial' | 'failed';
  createdAt: string;
}

export interface PlatformDatabase {
  users: StoredUser[];
  organisations: Organisation[];
  organisationInvites: OrganisationInvite[];
  partnerProfiles: PartnerProfile[];
  recyclingCentres: RecyclingCentre[];
  facilityReviews: FacilityReview[];
  campaigns: Campaign[];
  ecoActions: EcoAction[];
  ecoGoals: EcoGoal[];
  ecoChallenges: EcoChallenge[];
  volunteerRecords: VolunteerRecord[];
  pickupRequests: PickupRequest[];
  smartBins: SmartBin[];
  marketplaceListings: MarketplaceListing[];
  communityPosts: CommunityPost[];
  environmentalReports: EnvironmentalReport[];
  treeRegistry: TreeRecord[];
  waterRecords: WaterRecord[];
  biodiversityRecords: BiodiversityRecord[];
  notifications: NotificationItem[];
  supportTickets: SupportTicket[];
  auditLogs: AuditLogEntry[];
  securityEvents: SecurityEvent[];
  environmentalEvents: EnvironmentalEvent[];
  importHistory: DataImportRecord[];
  apiMonitoringLogs: ApiMonitoringLog[];
  featureFlags: Record<string, boolean>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'greenconnect.db.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function signSessionToken(payload: { userId: string; role: UserRole; exp: number }): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string): { userId: string; role: UserRole; exp: number } | null {
  try {
    const [data, sig] = token.split('.');
    if (!data || !sig) return null;
    const expected = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
    if (sig !== expected) return null;
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as {
      userId: string;
      role: UserRole;
      exp: number;
    };
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function createInitialDb(): PlatformDatabase {
  const now = new Date().toISOString();
  const nextWeek = new Date(Date.now() + 86400000 * 7).toISOString().slice(0, 10);
  const nextMonth = new Date(Date.now() + 86400000 * 30).toISOString().slice(0, 10);
  return {
    users: [],
    organisations: [
      {
        id: 'org_indiranagar_rwa',
        name: 'Indiranagar Zero-Waste Collective',
        orgType: 'rwa',
        city: 'Bengaluru',
        region: 'Karnataka, India',
        country: 'India',
        lat: 12.9784,
        lng: 77.6408,
        verificationStatus: 'pending',
        contactEmail: 'collective@example.org',
        description: 'Residential apartment & neighbourhood segregation and dry-waste coordination hub.',
        memberCount: 1,
        totalKgCollected: 0,
        createdBy: 'system_seed',
        createdAt: now,
      },
      {
        id: 'org_greenwood_school',
        name: 'Greenwood Eco-Scholars Club',
        orgType: 'school',
        city: 'Mumbai',
        region: 'Maharashtra, India',
        country: 'India',
        lat: 19.076,
        lng: 72.8777,
        verificationStatus: 'pending',
        contactEmail: 'ecoclub@example.edu',
        description: 'Student-led campus waste auditing, native tree care, and e-waste collection programme.',
        memberCount: 1,
        totalKgCollected: 0,
        createdBy: 'system_seed',
        createdAt: now,
      },
    ],
    organisationInvites: [],
    partnerProfiles: [],
    recyclingCentres: [
      {
        id: 'rc_blr_ewaste',
        name: 'Bengaluru Urban Material Recovery Point (Reference Entry)',
        category: 'e-waste',
        address: '100 Feet Road Sector, Indiranagar',
        city: 'Bengaluru',
        region: 'Karnataka, India',
        country: 'India',
        lat: 12.9716,
        lng: 77.5946,
        acceptedMaterials: ['E-Waste', 'Dry Plastic', 'Paper', 'Metal'],
        openingHours: 'Mon-Sat 09:00 - 18:00 (Verify locally)',
        contactPhone: 'Pending partner onboarding',
        contactEmail: 'partner-onboarding@greenconnect.local',
        verificationStatus: 'pending',
        submittedBy: 'system_seed',
        createdAt: now,
      },
      {
        id: 'rc_mum_plastic',
        name: 'Mumbai Coastal Plastic & Glass Drop Hub (Reference Entry)',
        category: 'plastic',
        address: 'Bandra Reclamation Precinct',
        city: 'Mumbai',
        region: 'Maharashtra, India',
        country: 'India',
        lat: 19.0544,
        lng: 72.8402,
        acceptedMaterials: ['HDPE/PET Plastic', 'Glass Bottles', 'Paper'],
        openingHours: 'Tue-Sun 08:30 - 17:30 (Verify locally)',
        contactPhone: 'Pending partner onboarding',
        contactEmail: 'partner-onboarding@greenconnect.local',
        verificationStatus: 'pending',
        submittedBy: 'system_seed',
        createdAt: now,
      },
      {
        id: 'rc_del_repair',
        name: 'Delhi NCR Community Repair & Reuse Commons (Reference Entry)',
        category: 'repair',
        address: 'Lodhi Institutional Area',
        city: 'New Delhi',
        region: 'Delhi NCR, India',
        country: 'India',
        lat: 28.5918,
        lng: 77.2273,
        acceptedMaterials: ['Small Appliances', 'Textiles', 'Bicycles', 'Paper'],
        openingHours: 'Sat-Sun 10:00 - 16:00 (Verify locally)',
        contactPhone: 'Pending partner onboarding',
        contactEmail: 'partner-onboarding@greenconnect.local',
        verificationStatus: 'pending',
        submittedBy: 'system_seed',
        createdAt: now,
      },
    ],
    facilityReviews: [],
    campaigns: [
      {
        id: 'camp_wet_dry_drive',
        title: 'Neighbourhood Dry-Waste & E-Waste Recovery Drive',
        category: 'recycling_drive',
        description: 'Community-led segregated dry plastic, cardboard, and obsolete electronics collection with weighing and verification.',
        location: 'Central Community Park, Bengaluru',
        city: 'Bengaluru',
        lat: 12.975,
        lng: 77.605,
        startDate: new Date(Date.now() + 86400000 * 5).toISOString(),
        endDate: new Date(Date.now() + 86400000 * 5 + 14400000).toISOString(),
        volunteerCapacity: 40,
        organiserId: 'system_seed',
        organiserName: 'Green Connect Community Seed',
        organisationId: 'org_indiranagar_rwa',
        requiredMaterials: ['PET Bottles', 'Cardboard', 'Small E-Waste', 'Gloves'],
        objectives: 'Collect and weigh clean segregated recyclables for partner pickup.',
        status: 'active',
        registeredUserIds: [],
        checkedInUserIds: [],
        createdAt: now,
      },
      {
        id: 'camp_sapling_care',
        title: 'Urban Native Canopy Watering & Mulching Shift',
        category: 'tree_planting',
        description: 'Routine survival inspection, soil mulching, and watering for native urban saplings.',
        location: 'Mithi Greenway Buffer, Mumbai',
        city: 'Mumbai',
        lat: 19.08,
        lng: 72.88,
        startDate: new Date(Date.now() + 86400000 * 9).toISOString(),
        endDate: new Date(Date.now() + 86400000 * 9 + 10800000).toISOString(),
        volunteerCapacity: 25,
        organiserId: 'system_seed',
        organiserName: 'Greenwood Eco-Scholars Club',
        organisationId: 'org_greenwood_school',
        requiredMaterials: ['Watering Cans', 'Organic Mulch', 'Field Log Sheet'],
        objectives: 'Verify sapling survival rates and complete quarterly watering.',
        status: 'active',
        registeredUserIds: [],
        checkedInUserIds: [],
        createdAt: now,
      },
    ],
    ecoActions: [],
    ecoGoals: [],
    ecoChallenges: [
      {
        id: 'chl_weekly_segregation',
        title: 'Weekly Clean Dry-Stream Challenge',
        cadence: 'weekly',
        description: 'Log at least one verified clean dry-waste or e-waste segregation action with photo evidence.',
        rewardPoints: 50,
        startsAt: now.slice(0, 10),
        endsAt: nextWeek,
        participantIds: [],
      },
      {
        id: 'chl_monthly_steward',
        title: 'Monthly Community Repair & Tree Care Sprint',
        cadence: 'monthly',
        description: 'Participate in a repair workshop, volunteer shift, or sapling survival check this month.',
        rewardPoints: 120,
        startsAt: now.slice(0, 10),
        endsAt: nextMonth,
        participantIds: [],
      },
    ],
    volunteerRecords: [],
    pickupRequests: [],
    smartBins: [
      {
        id: 'bin_01',
        location: 'Central Civic Plaza — North Gate',
        city: 'Bengaluru',
        category: 'E-Waste',
        reportedCapacityPct: null,
        collectionStatus: 'offline_unreported',
        maintenanceStatus: 'operational',
        sourceType: 'iot_unconnected',
        lastUpdatedBy: 'System (No IoT Sensor Paired)',
        lastUpdatedAt: now,
      },
      {
        id: 'bin_02',
        location: 'Community Learning Centre — Courtyard',
        city: 'Mumbai',
        category: 'Dry Waste',
        reportedCapacityPct: null,
        collectionStatus: 'offline_unreported',
        maintenanceStatus: 'operational',
        sourceType: 'iot_unconnected',
        lastUpdatedBy: 'System (Manual Update Required)',
        lastUpdatedAt: now,
      },
    ],
    marketplaceListings: [],
    communityPosts: [],
    environmentalReports: [],
    treeRegistry: [],
    waterRecords: [],
    biodiversityRecords: [
      {
        id: 'bio_neem',
        commonName: 'Indian Neem (Azadirachta indica)',
        scientificName: 'Azadirachta indica',
        kingdom: 'flora',
        region: 'Pan-India Urban & Semi-Arid Zones',
        description: 'Drought-resilient native shade tree supporting urban cooling and local pollinators.',
        sensitiveLocationMasked: false,
        reviewStatus: 'approved',
        submittedBy: 'Curated Knowledge Base',
        createdAt: now,
      },
      {
        id: 'bio_sunbird',
        commonName: 'Purple Sunbird',
        scientificName: 'Cinnyris asiaticus',
        kingdom: 'bird',
        region: 'South Asia Gardens & Woodlands',
        description: 'Important urban nectar pollinator thriving in native flowering shrub corridors.',
        sensitiveLocationMasked: false,
        reviewStatus: 'approved',
        submittedBy: 'Curated Knowledge Base',
        createdAt: now,
      },
    ],
    notifications: [],
    supportTickets: [],
    auditLogs: [
      {
        id: 'audit_init',
        actorEmail: 'system',
        actorRole: 'system',
        category: 'admin',
        event: 'Green Connect operational store initialized. Zero fabricated metrics active.',
        severity: 'info',
        timestamp: now,
      },
    ],
    securityEvents: [],
    environmentalEvents: [
      {
        id: 'evt_world_water',
        title: 'World Water Day',
        eventDate: '2027-03-22',
        eventType: 'global_observance',
        description: 'Annual UN observance highlighting freshwater conservation and rainwater harvesting.',
        isGlobalObservance: true,
        registeredUserIds: [],
      },
      {
        id: 'evt_forests',
        title: 'International Day of Forests',
        eventDate: '2027-03-21',
        eventType: 'global_observance',
        description: 'Celebrate native urban forestry, biodiversity corridors, and tree survival stewardship.',
        isGlobalObservance: true,
        registeredUserIds: [],
      },
      {
        id: 'evt_earth_day',
        title: 'Earth Day',
        eventDate: '2027-04-22',
        eventType: 'global_observance',
        description: 'Global day of community climate action, waste audits, and repair workshops.',
        isGlobalObservance: true,
        registeredUserIds: [],
      },
      {
        id: 'evt_world_env',
        title: 'World Environment Day',
        eventDate: '2027-06-05',
        eventType: 'global_observance',
        description: 'Flagship global environmental action day led by UNEP.',
        isGlobalObservance: true,
        registeredUserIds: [],
      },
      {
        id: 'evt_world_cleanup',
        title: 'World Cleanup Day',
        eventDate: '2027-09-18',
        eventType: 'global_observance',
        description: 'Coordinated local civic cleanups and waste mapping drives worldwide.',
        isGlobalObservance: true,
        registeredUserIds: [],
      },
    ],
    importHistory: [],
    apiMonitoringLogs: [],
    featureFlags: {
      aiAssistant: true,
      smartWasteIdentifier: true,
      communityHub: true,
      marketplaceEnquiries: true,
      publicEcoPassport: true,
      iotBinIngestion: false,
    },
  };
}

let cachedDb: PlatformDatabase | null = null;

export function loadDb(): PlatformDatabase {
  if (cachedDb) return cachedDb;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const initial = createInitialDb();
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    cachedDb = initial;
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PlatformDatabase>;
    cachedDb = {
      ...initial,
      ...parsed,
      organisationInvites: parsed.organisationInvites || [],
      partnerProfiles: parsed.partnerProfiles || [],
      facilityReviews: parsed.facilityReviews || [],
      ecoGoals: parsed.ecoGoals || [],
      ecoChallenges: parsed.ecoChallenges?.length ? parsed.ecoChallenges : initial.ecoChallenges,
      apiMonitoringLogs: parsed.apiMonitoringLogs || [],
    };
    return cachedDb;
  } catch {
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    cachedDb = initial;
    return initial;
  }
}

export function saveDb(db: PlatformDatabase): void {
  cachedDb = db;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tempFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tempFile, DB_FILE);
}

export function sanitizeUser(user: StoredUser): UserProfile {
  const { passwordHash: _ignored, ...profile } = user;
  return profile;
}

export function addAuditLog(
  db: PlatformDatabase,
  actorEmail: string,
  actorRole: string,
  category: AuditLogEntry['category'],
  event: string,
  severity: AuditLogEntry['severity'] = 'info'
): void {
  db.auditLogs.unshift({
    id: `aud_${crypto.randomUUID().slice(0, 8)}`,
    actorEmail,
    actorRole,
    category,
    event,
    severity,
    timestamp: new Date().toISOString(),
  });
  if (db.auditLogs.length > 300) {
    db.auditLogs.length = 300;
  }
}
