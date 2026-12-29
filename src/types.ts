export type UserRole =
  | 'super_admin'
  | 'platform_admin'
  | 'organisation_admin'
  | 'teacher'
  | 'student'
  | 'volunteer'
  | 'individual_user'
  | 'verified_partner'
  | 'recycling_partner';

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Administrator',
  platform_admin: 'Platform Administrator',
  organisation_admin: 'Organisation Administrator',
  teacher: 'Teacher / Faculty Lead',
  student: 'Student / Green Club',
  volunteer: 'Eco Volunteer',
  individual_user: 'Individual Citizen',
  verified_partner: 'Verified Environmental Partner',
  recycling_partner: 'Recycling Collection Partner',
};

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  city: string;
  region: string;
  ecoPoints: number;
  level: number;
  streakDays: number;
  emailVerified: boolean;
  isSuspended: boolean;
  organisationId?: string;
  bio?: string;
  avatarUrl?: string;
  twoFactorEnabled?: boolean;
  createdAt: string;
}

export interface Organisation {
  id: string;
  name: string;
  orgType: 'school' | 'college' | 'apartment' | 'ngo' | 'company' | 'rwa' | 'municipality';
  city: string;
  region: string;
  country: string;
  lat: number;
  lng: number;
  verificationStatus: 'pending' | 'under_review' | 'verified' | 'rejected' | 'suspended';
  contactEmail: string;
  description: string;
  memberCount: number;
  totalKgCollected: number;
  createdBy: string;
  createdAt: string;
}

export interface OrganisationInvite {
  id: string;
  organisationId: string;
  organisationName: string;
  invitedEmail: string;
  assignedRole: UserRole;
  inviteCode: string;
  status: 'pending' | 'accepted';
  invitedBy: string;
  createdAt: string;
}

export interface PartnerProfile {
  id: string;
  userId: string;
  organisationName: string;
  contactEmail: string;
  contactPhone: string;
  serviceCategories: string[];
  operatingAreas: string[];
  acceptedMaterials: string[];
  documentName?: string;
  documentUrl?: string;
  verificationStatus: 'pending' | 'under_review' | 'needs_documents' | 'verified' | 'rejected' | 'suspended';
  reviewerNotes?: string;
  createdAt: string;
}

export interface RecyclingCentre {
  id: string;
  name: string;
  category:
    | 'plastic'
    | 'paper'
    | 'glass'
    | 'metal'
    | 'e-waste'
    | 'textile'
    | 'organic'
    | 'repair'
    | 'reuse'
    | 'community_drive';
  address: string;
  city: string;
  region: string;
  country: string;
  lat: number;
  lng: number;
  acceptedMaterials: string[];
  openingHours: string;
  contactPhone: string;
  contactEmail: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  submittedBy: string;
  createdAt: string;
}

export interface FacilityReview {
  id: string;
  centreId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface Campaign {
  id: string;
  title: string;
  category: 'cleanup' | 'recycling_drive' | 'tree_planting' | 'water_conservation' | 'awareness' | 'repair_workshop';
  description: string;
  location: string;
  city: string;
  lat: number;
  lng: number;
  startDate: string;
  endDate: string;
  volunteerCapacity: number;
  organiserId: string;
  organiserName: string;
  organisationId?: string;
  requiredMaterials: string[];
  objectives: string;
  status: 'draft' | 'active' | 'completed' | 'cancelled';
  registeredUserIds: string[];
  checkedInUserIds: string[];
  createdAt: string;
}

export interface EcoAction {
  id: string;
  userId: string;
  userName: string;
  actionType:
    | 'recycling'
    | 'reuse'
    | 'repair'
    | 'tree_planting'
    | 'tree_maintenance'
    | 'water_conservation'
    | 'cleanup'
    | 'awareness'
    | 'volunteering';
  materialCategory: string;
  quantityKg: number;
  description: string;
  evidenceName?: string;
  evidenceUrl?: string;
  campaignId?: string;
  organisationId?: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  verifiedBy?: string;
  reviewerNotes?: string;
  pointsAwarded: number;
  actionDate: string;
  fingerprint: string;
  createdAt: string;
}

export interface EcoGoal {
  id: string;
  userId: string;
  title: string;
  targetValue: number;
  currentValue: number;
  unit: string;
  createdAt: string;
}

export interface EcoChallenge {
  id: string;
  title: string;
  cadence: 'weekly' | 'monthly';
  description: string;
  rewardPoints: number;
  startsAt: string;
  endsAt: string;
  participantIds: string[];
}

export interface VolunteerRecord {
  id: string;
  userId: string;
  userName: string;
  campaignId: string;
  campaignTitle: string;
  hours: number;
  activitySummary: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  verifiedBy?: string;
  recordedAt: string;
}

export interface PickupRequest {
  id: string;
  userId: string;
  userName: string;
  materialCategory: string;
  estimatedKg: number;
  verifiedKg?: number;
  address: string;
  city: string;
  preferredDate: string;
  partnerId?: string;
  partnerName?: string;
  status: 'requested' | 'confirmed' | 'in_transit' | 'completed' | 'cancelled';
  notes?: string;
  createdAt: string;
}

export interface SmartBin {
  id: string;
  location: string;
  city: string;
  category: 'Dry Waste' | 'Wet Waste' | 'Plastic' | 'E-Waste' | 'Glass & Metal';
  reportedCapacityPct: number | null;
  collectionStatus: 'nominal' | 'collection_due' | 'collected' | 'offline_unreported';
  maintenanceStatus: 'operational' | 'inspection_required';
  sourceType: 'manual_authorised' | 'iot_unconnected';
  lastUpdatedBy: string;
  lastUpdatedAt: string;
}

export interface MarketplaceListing {
  id: string;
  partnerName: string;
  partnerVerified: boolean;
  listingKind: 'recycling_supply' | 'material_acceptance' | 'repair_service' | 'reuse_exchange' | 'donation' | 'workshop';
  title: string;
  materialOrCategory: string;
  quantityNote: string;
  city: string;
  contact: string;
  moderationStatus: 'approved' | 'pending' | 'flagged';
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  category: 'tip' | 'campaign' | 'achievement' | 'discussion' | 'partner_update';
  title: string;
  content: string;
  likes: string[];
  comments: { id: string; authorName: string; body: string; createdAt: string }[];
  moderationStatus: 'published' | 'flagged' | 'removed';
  createdAt: string;
}

export interface EnvironmentalReport {
  id: string;
  reporterId: string;
  reporterName: string;
  category:
    | 'Overflowing waste bins'
    | 'Littering'
    | 'Illegal dumping'
    | 'Unmanaged waste'
    | 'Water pollution'
    | 'Blocked drainage'
    | 'Public cleanliness'
    | 'Damaged collection facility';
  description: string;
  locationText: string;
  city: string;
  lat: number;
  lng: number;
  photoName?: string;
  photoUrl?: string;
  status: 'submitted' | 'under_review' | 'verified' | 'assigned' | 'in_progress' | 'resolved' | 'rejected';
  moderatorNotes?: string;
  createdAt: string;
}

export interface TreeRecord {
  id: string;
  species: string;
  plantedDate: string;
  locationText: string;
  city: string;
  organisationName?: string;
  plantedBy: string;
  survivalStatus: 'planted' | 'thriving' | 'needs_care' | 'confirmed_surviving';
  photoUrl?: string;
  maintenanceLogs: { id: string; careType: string; notes: string; performedBy: string; date: string }[];
  createdAt: string;
}

export interface WaterRecord {
  id: string;
  userId: string;
  userName: string;
  initiativeType: 'rainwater_harvesting' | 'greywater_reuse' | 'leak_repair' | 'awareness_drive';
  description: string;
  estimatedLitres: number | null;
  calculationMethod: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  recordedAt: string;
}

export interface BiodiversityRecord {
  id: string;
  commonName: string;
  scientificName: string;
  kingdom: 'flora' | 'bird' | 'pollinator' | 'fauna';
  region: string;
  description: string;
  sensitiveLocationMasked: boolean;
  reviewStatus: 'pending' | 'approved' | 'rejected';
  submittedBy: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  category: 'campaign' | 'verification' | 'collection' | 'reward' | 'system' | 'security';
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  userName: string;
  category: string;
  subject: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  adminReply?: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorEmail: string;
  actorRole: string;
  category: 'auth' | 'verification' | 'campaign' | 'admin' | 'ingest' | 'security' | 'api';
  event: string;
  severity: 'info' | 'warning' | 'critical';
  timestamp: string;
}

export interface EnvironmentalEvent {
  id: string;
  title: string;
  eventDate: string;
  eventType: 'global_observance' | 'campaign' | 'school_drive' | 'workshop';
  description: string;
  isGlobalObservance: boolean;
  registeredUserIds: string[];
}

export interface ApiMonitoringLog {
  id: string;
  endpoint: string;
  method: string;
  statusCode: number;
  latencyMs: number;
  timestamp: string;
}

export interface SystemHealthSnapshot {
  status: 'operational' | 'degraded';
  uptimeSeconds: number;
  storageMode: 'local_persistent_json' | 'supabase_connected';
  supabaseConfigured: boolean;
  geminiConfigured: boolean;
  mapsConfigured: boolean;
  iqAirConfigured: boolean;
  waqiConfigured: boolean;
  openWeatherConfigured: boolean;
  weatherApiConfigured: boolean;
  openAqConfigured: boolean;
  alternativeGeoConfigured: boolean;
  s3StorageConfigured: boolean;
  dbLatencyMs: number;
  lastCheckedAt: string;
}

export interface WasteIdentificationResult {
  primaryCategory: string;
  likelyItems: string[];
  segregationBin: string;
  confidenceLevel: 'high' | 'medium' | 'low';
  preparationSteps: string[];
  recyclingGuidance: string;
  uncertaintyNotes: string;
  localCheckAdvice: string;
}
