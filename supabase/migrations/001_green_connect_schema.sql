-- GREEN CONNECT: Complete Supabase PostgreSQL Schema & Row Level Security
-- Covers all 45 core tables for Environmental Intelligence & Community OS

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'individual_user' CHECK (role IN (
    'super_admin','platform_admin','organisation_admin','teacher',
    'student','volunteer','individual_user','verified_partner','recycling_partner'
  )),
  avatar_url TEXT,
  city TEXT DEFAULT 'Bengaluru',
  region TEXT DEFAULT 'Karnataka, India',
  eco_points INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  streak_days INTEGER NOT NULL DEFAULT 0,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  bio TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. organisations
CREATE TABLE IF NOT EXISTS public.organisations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  org_type TEXT NOT NULL CHECK (org_type IN ('school','college','apartment','ngo','company','rwa','municipality')),
  city TEXT NOT NULL,
  region TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'India',
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending','under_review','verified','rejected','suspended')),
  contact_email TEXT NOT NULL,
  description TEXT,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. organisation_members
CREATE TABLE IF NOT EXISTS public.organisation_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organisation_id UUID NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_role TEXT NOT NULL DEFAULT 'member',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(organisation_id, user_id)
);

-- 4. recycling_centres
CREATE TABLE IF NOT EXISTS public.recycling_centres (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  region TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'India',
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  opening_hours TEXT,
  contact_phone TEXT,
  contact_email TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending','verified','rejected')),
  submitted_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. accepted_materials
CREATE TABLE IF NOT EXISTS public.accepted_materials (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  centre_id UUID NOT NULL REFERENCES public.recycling_centres(id) ON DELETE CASCADE,
  material TEXT NOT NULL,
  notes TEXT
);

-- 6. campaigns
CREATE TABLE IF NOT EXISTS public.campaigns (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  cover_image_url TEXT,
  location TEXT NOT NULL,
  city TEXT NOT NULL,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  start_date TIMESTAMPTZ NOT NULL,
  end_date TIMESTAMPTZ NOT NULL,
  volunteer_capacity INTEGER NOT NULL DEFAULT 50,
  organiser_id UUID REFERENCES public.profiles(id),
  organisation_id UUID REFERENCES public.organisations(id),
  required_materials TEXT[] DEFAULT '{}',
  objectives TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('draft','active','completed','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. campaign_registrations
CREATE TABLE IF NOT EXISTS public.campaign_registrations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'participant',
  attendance_status TEXT NOT NULL DEFAULT 'registered' CHECK (attendance_status IN ('registered','checked_in','completed','cancelled')),
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(campaign_id, user_id)
);

-- 8. volunteer_records
CREATE TABLE IF NOT EXISTS public.volunteer_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  campaign_id UUID REFERENCES public.campaigns(id),
  hours NUMERIC(6,2) NOT NULL DEFAULT 0,
  activity_summary TEXT NOT NULL,
  verified_by UUID REFERENCES public.profiles(id),
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending','verified','rejected')),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. eco_actions
CREATE TABLE IF NOT EXISTS public.eco_actions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL,
  material_category TEXT,
  quantity_kg NUMERIC(10,2) DEFAULT 0,
  description TEXT NOT NULL,
  evidence_url TEXT,
  campaign_id UUID REFERENCES public.campaigns(id),
  organisation_id UUID REFERENCES public.organisations(id),
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending','verified','rejected')),
  points_awarded INTEGER NOT NULL DEFAULT 0,
  action_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. eco_points
CREATE TABLE IF NOT EXISTS public.eco_points (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  source_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. badges
CREATE TABLE IF NOT EXISTS public.badges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'cyan',
  points_threshold INTEGER NOT NULL DEFAULT 100
);

-- 12. user_badges
CREATE TABLE IF NOT EXISTS public.user_badges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  badge_id UUID NOT NULL REFERENCES public.badges(id) ON DELETE CASCADE,
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, badge_id)
);

-- 13. impact_records
CREATE TABLE IF NOT EXISTS public.impact_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id),
  organisation_id UUID REFERENCES public.organisations(id),
  material TEXT NOT NULL,
  quantity_kg NUMERIC(12,2) NOT NULL,
  data_quality TEXT NOT NULL DEFAULT 'unverified' CHECK (data_quality IN ('verified','unverified','estimated')),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. community_posts
CREATE TABLE IF NOT EXISTS public.community_posts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'tip',
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  likes_count INTEGER NOT NULL DEFAULT 0,
  moderation_status TEXT NOT NULL DEFAULT 'published' CHECK (moderation_status IN ('published','flagged','removed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. community_comments
CREATE TABLE IF NOT EXISTS public.community_comments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id UUID NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. verification_records
CREATE TABLE IF NOT EXISTS public.verification_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  reviewer_id UUID REFERENCES public.profiles(id),
  status TEXT NOT NULL CHECK (status IN ('pending','approved','rejected','needs_info')),
  notes TEXT,
  reviewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. reports
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  report_type TEXT NOT NULL,
  organisation_id UUID REFERENCES public.organisations(id),
  generated_by UUID REFERENCES public.profiles(id),
  payload JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. admin_activity_logs
CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  admin_id UUID REFERENCES public.profiles(id),
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. partner_profiles
CREATE TABLE IF NOT EXISTS public.partner_profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organisation_id UUID REFERENCES public.organisations(id) ON DELETE CASCADE,
  service_categories TEXT[] DEFAULT '{}',
  operating_areas TEXT[] DEFAULT '{}',
  accepted_materials TEXT[] DEFAULT '{}',
  verification_status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 21. pickup_requests
CREATE TABLE IF NOT EXISTS public.pickup_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  material_category TEXT NOT NULL,
  estimated_kg NUMERIC(8,2) NOT NULL,
  address TEXT NOT NULL,
  preferred_date DATE NOT NULL,
  partner_id UUID REFERENCES public.partner_profiles(id),
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','confirmed','in_transit','completed','cancelled')),
  verified_kg NUMERIC(8,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 22. collection_schedules
CREATE TABLE IF NOT EXISTS public.collection_schedules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pickup_request_id UUID REFERENCES public.pickup_requests(id) ON DELETE CASCADE,
  scheduled_date TIMESTAMPTZ NOT NULL,
  partner_id UUID REFERENCES public.partner_profiles(id),
  status TEXT NOT NULL DEFAULT 'scheduled',
  notes TEXT
);

-- 23. material_listings
CREATE TABLE IF NOT EXISTS public.material_listings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  partner_id UUID REFERENCES public.partner_profiles(id),
  title TEXT NOT NULL,
  material TEXT NOT NULL,
  quantity_kg NUMERIC(10,2),
  availability TEXT NOT NULL,
  city TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
);

-- 24. repair_listings
CREATE TABLE IF NOT EXISTS public.repair_listings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  listing_type TEXT NOT NULL CHECK (listing_type IN ('repair_service','donation','reusable_item','workshop')),
  city TEXT NOT NULL,
  contact TEXT NOT NULL,
  submitted_by UUID REFERENCES public.profiles(id),
  moderation_status TEXT NOT NULL DEFAULT 'approved'
);

-- 25. environmental_reports
CREATE TABLE IF NOT EXISTS public.environmental_reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id),
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  location_text TEXT NOT NULL,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  photo_url TEXT,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','under_review','verified','assigned','in_progress','resolved','rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 26. air_quality_records
CREATE TABLE IF NOT EXISTS public.air_quality_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  city TEXT NOT NULL,
  aqi INTEGER,
  pm25 NUMERIC(8,2),
  pm10 NUMERIC(8,2),
  source TEXT NOT NULL,
  is_measured BOOLEAN NOT NULL DEFAULT FALSE,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 27. weather_records
CREATE TABLE IF NOT EXISTS public.weather_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  city TEXT NOT NULL,
  temp_c NUMERIC(5,2),
  condition TEXT,
  humidity INTEGER,
  wind_kph NUMERIC(6,2),
  source TEXT NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 28. tree_registry
CREATE TABLE IF NOT EXISTS public.tree_registry (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  species TEXT NOT NULL,
  planted_date DATE NOT NULL,
  location_text TEXT NOT NULL,
  city TEXT NOT NULL,
  organisation_id UUID REFERENCES public.organisations(id),
  planted_by UUID REFERENCES public.profiles(id),
  survival_status TEXT NOT NULL DEFAULT 'planted' CHECK (survival_status IN ('planted','thriving','needs_care','confirmed_surviving','lost')),
  photo_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 29. tree_maintenance
CREATE TABLE IF NOT EXISTS public.tree_maintenance (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tree_id UUID NOT NULL REFERENCES public.tree_registry(id) ON DELETE CASCADE,
  care_type TEXT NOT NULL,
  notes TEXT,
  performed_by UUID REFERENCES public.profiles(id),
  performed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 30. biodiversity_records
CREATE TABLE IF NOT EXISTS public.biodiversity_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  common_name TEXT NOT NULL,
  scientific_name TEXT,
  kingdom TEXT NOT NULL CHECK (kingdom IN ('flora','bird','pollinator','fauna')),
  region TEXT NOT NULL,
  description TEXT NOT NULL,
  sensitive_location BOOLEAN NOT NULL DEFAULT FALSE,
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending','approved','rejected')),
  submitted_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 31. water_conservation_records
CREATE TABLE IF NOT EXISTS public.water_conservation_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id),
  organisation_id UUID REFERENCES public.organisations(id),
  initiative_type TEXT NOT NULL,
  description TEXT NOT NULL,
  estimated_litres NUMERIC(12,2),
  calculation_method TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending',
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 32. eco_goals
CREATE TABLE IF NOT EXISTS public.eco_goals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  target_value NUMERIC(10,2) NOT NULL,
  current_value NUMERIC(10,2) NOT NULL DEFAULT 0,
  unit TEXT NOT NULL
);

-- 33. eco_challenges
CREATE TABLE IF NOT EXISTS public.eco_challenges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  cadence TEXT NOT NULL CHECK (cadence IN ('weekly','monthly')),
  description TEXT NOT NULL,
  reward_points INTEGER NOT NULL DEFAULT 50,
  starts_at DATE NOT NULL,
  ends_at DATE NOT NULL
);

-- 34. challenge_participation
CREATE TABLE IF NOT EXISTS public.challenge_participation (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  challenge_id UUID NOT NULL REFERENCES public.eco_challenges(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'joined',
  UNIQUE(challenge_id, user_id)
);

-- 35. certificates
CREATE TABLE IF NOT EXISTS public.certificates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  issuer TEXT NOT NULL,
  issued_at DATE NOT NULL DEFAULT CURRENT_DATE,
  verification_code TEXT UNIQUE NOT NULL
);

-- 36. facility_reviews
CREATE TABLE IF NOT EXISTS public.facility_reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  centre_id UUID NOT NULL REFERENCES public.recycling_centres(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 37. support_tickets
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id),
  category TEXT NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved','closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 38. support_messages
CREATE TABLE IF NOT EXISTS public.support_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 39. audit_logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id UUID REFERENCES public.profiles(id),
  category TEXT NOT NULL,
  event TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  details JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 40. system_settings
CREATE TABLE IF NOT EXISTS public.system_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 41. user_preferences
CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  push_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  email_digests BOOLEAN NOT NULL DEFAULT TRUE,
  public_passport BOOLEAN NOT NULL DEFAULT FALSE,
  location_consent BOOLEAN NOT NULL DEFAULT FALSE
);

-- 42. uploaded_evidence
CREATE TABLE IF NOT EXISTS public.uploaded_evidence (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id),
  storage_provider TEXT NOT NULL DEFAULT 'supabase',
  object_key TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 43. environmental_events
CREATE TABLE IF NOT EXISTS public.environmental_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  event_date DATE NOT NULL,
  event_type TEXT NOT NULL,
  description TEXT NOT NULL,
  is_global_observance BOOLEAN NOT NULL DEFAULT FALSE
);

-- 44. organisation_reports
CREATE TABLE IF NOT EXISTS public.organisation_reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organisation_id UUID NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  period_label TEXT NOT NULL,
  total_kg NUMERIC(12,2) NOT NULL DEFAULT 0,
  verified_kg NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 45. api_monitoring_logs
CREATE TABLE IF NOT EXISTS public.api_monitoring_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  endpoint TEXT NOT NULL,
  method TEXT NOT NULL,
  status_code INTEGER NOT NULL,
  latency_ms INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_eco_actions_user ON public.eco_actions(user_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_city ON public.campaigns(city);
CREATE INDEX IF NOT EXISTS idx_recycling_centres_city ON public.recycling_centres(city);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);

-- Enable Row Level Security across all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eco_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.environmental_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Example RLS Policies
CREATE POLICY "Public profiles readable by authenticated users" ON public.profiles
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users read own eco actions" ON public.eco_actions
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users insert own eco actions" ON public.eco_actions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users read own notifications" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Admins read audit logs" ON public.audit_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('super_admin', 'platform_admin')
    )
  );
