import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  draftCampaignCopy,
  identifyWasteFromImage,
  isGeminiConfigured,
  runAdminCommandAssistant,
  runEcoAssistant,
  runEcoPredictionEngine,
} from './server/ai.ts';
import {
  addAuditLog,
  hashPassword,
  loadDb,
  sanitizeUser,
  saveDb,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
  type StoredUser,
} from './server/db.ts';
import type { UserRole } from './src/types.ts';

dotenv.config();

const PORT = 3000;
const START_TIME = Date.now();

interface AuthedRequest extends Request {
  user?: StoredUser;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

function isAdminRole(role: UserRole): boolean {
  return role === 'super_admin' || role === 'platform_admin';
}

function isStaffOrOrgRole(role: UserRole): boolean {
  return isAdminRole(role) || role === 'organisation_admin' || role === 'teacher';
}

function attachUser(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const bearerToken =
    typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : null;
  const cookies = parseCookies(req.headers.cookie);
  const token = bearerToken || cookies.gc_session;
  if (token) {
    const verified = verifySessionToken(token);
    if (verified) {
      const db = loadDb();
      const found = db.users.find((u) => u.id === verified.userId && !u.isSuspended);
      if (found) {
        req.user = found;
      }
    }
  }
  next();
}

function csrfProtection(req: AuthedRequest, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }
  const hasBearer =
    typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ');
  if (hasBearer) {
    next();
    return;
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies.gc_session) {
    const xrw = req.headers['x-requested-with'];
    if (xrw !== 'GreenConnect') {
      res.status(403).json({ error: 'Invalid request origin header.' });
      return;
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || !isAdminRole(req.user.role)) {
    const db = loadDb();
    db.securityEvents.unshift({
      id: `sec_${crypto.randomUUID().slice(0, 8)}`,
      eventType: 'role_violation',
      actor: req.user?.email || 'anonymous',
      detail: `Unauthorized admin endpoint access attempt: ${req.method} ${req.path}`,
      severity: 'high',
      timestamp: new Date().toISOString(),
    });
    saveDb(db);
    res.status(403).json({ error: 'Administrator clearance required.' });
    return;
  }
  next();
}

function issueSessionToken(req: Request, res: Response, user: StoredUser): string {
  const token = signSessionToken({
    userId: user.id,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  });
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';
  res.setHeader(
    'Set-Cookie',
    `gc_session=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${60 * 60 * 24 * 7}; ${
      isHttps ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax'
    }`
  );
  return token;
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';
  res.setHeader(
    'Set-Cookie',
    `gc_session=; HttpOnly; Path=/; Max-Age=0; ${isHttps ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax'}`
  );
}

function awardPoints(db: ReturnType<typeof loadDb>, userId: string, delta: number, reason: string): void {
  const user = db.users.find((u) => u.id === userId);
  if (!user) return;
  user.ecoPoints = Math.max(0, user.ecoPoints + delta);
  user.level = Math.max(1, Math.floor(user.ecoPoints / 250) + 1);
  db.notifications.unshift({
    id: `notif_${crypto.randomUUID().slice(0, 8)}`,
    userId,
    category: 'reward',
    title: `+${delta} Verified Eco Points`,
    message: reason,
    isRead: false,
    createdAt: new Date().toISOString(),
  });
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));
  app.use(attachUser);
  app.use('/api', csrfProtection);

  app.use('/api', (req, res, next) => {
    const started = performance.now();
    res.on('finish', () => {
      if (req.path === '/health') return;
      const db = loadDb();
      db.apiMonitoringLogs.unshift({
        id: `api_${crypto.randomUUID().slice(0, 8)}`,
        endpoint: req.originalUrl.split('?')[0],
        method: req.method,
        statusCode: res.statusCode,
        latencyMs: Math.max(1, Math.round(performance.now() - started)),
        timestamp: new Date().toISOString(),
      });
      if (db.apiMonitoringLogs.length > 150) {
        db.apiMonitoringLogs.length = 150;
      }
    });
    next();
  });

  // 1. Health & System Resonance (Real measured diagnostics)
  app.get('/api/health', (_req, res) => {
    const t0 = performance.now();
    const db = loadDb();
    const dbLatencyMs = Math.max(1, Math.round(performance.now() - t0));
    const supabaseConfigured = Boolean(
      process.env.VITE_SUPABASE_URL &&
        process.env.VITE_SUPABASE_ANON_KEY &&
        process.env.VITE_SUPABASE_URL.startsWith('http')
    );
    res.json({
      status: 'operational',
      uptimeSeconds: Math.floor((Date.now() - START_TIME) / 1000),
      storageMode: supabaseConfigured ? 'supabase_connected' : 'local_persistent_json',
      supabaseConfigured,
      geminiConfigured: isGeminiConfigured(),
      mapsConfigured: Boolean(process.env.VITE_GOOGLE_MAPS_API_KEY),
      iqAirConfigured: Boolean(process.env.IQAIR_API_KEY),
      waqiConfigured: Boolean(process.env.WAQI_API_KEY),
      openWeatherConfigured: Boolean(process.env.OPENWEATHER_API_KEY),
      weatherApiConfigured: Boolean(process.env.WEATHERAPI_KEY),
      openAqConfigured: Boolean(process.env.OPENAQ_API_KEY),
      alternativeGeoConfigured: Boolean(process.env.LOCATIONIQ_API_KEY || process.env.GEOAPIFY_API_KEY),
      s3StorageConfigured: Boolean(process.env.S3_ENDPOINT && process.env.S3_BUCKET),
      dbLatencyMs,
      recordCounts: {
        users: db.users.length,
        organisations: db.organisations.length,
        centres: db.recyclingCentres.length,
        campaigns: db.campaigns.length,
        ecoActions: db.ecoActions.length,
      },
      lastCheckedAt: new Date().toISOString(),
    });
  });

  // 2. Public Overview (Sourced strictly from real DB records)
  app.get('/api/public/overview', (_req, res) => {
    const db = loadDb();
    const verifiedActions = db.ecoActions.filter((a) => a.verificationStatus === 'verified');
    const verifiedKg = verifiedActions.reduce((acc, a) => acc + (a.quantityKg || 0), 0);
    const verifiedCentres = db.recyclingCentres.filter((c) => c.verificationStatus === 'verified').length;
    const topContributors = [...db.users]
      .filter((u) => !u.isSuspended && u.ecoPoints > 0)
      .sort((a, b) => b.ecoPoints - a.ecoPoints)
      .slice(0, 5)
      .map((u) => ({
        id: u.id,
        fullName: u.fullName,
        city: u.city,
        ecoPoints: u.ecoPoints,
        level: u.level,
      }));
    res.json({
      hasSuperAdmin: db.users.some((u) => u.role === 'super_admin'),
      stats: {
        registeredMembers: db.users.length,
        organisations: db.organisations.length,
        recyclingCentresTotal: db.recyclingCentres.length,
        recyclingCentresVerified: verifiedCentres,
        activeCampaigns: db.campaigns.filter((c) => c.status === 'active').length,
        verifiedActionsCount: verifiedActions.length,
        verifiedMaterialKg: Number(verifiedKg.toFixed(2)),
        treesRegistered: db.treeRegistry.length,
        treesConfirmedSurviving: db.treeRegistry.filter((t) => t.survivalStatus === 'confirmed_surviving').length,
      },
      featuredCampaigns: db.campaigns.slice(0, 4),
      centresPreview: db.recyclingCentres.slice(0, 6),
      organisations: db.organisations.slice(0, 6),
      partnerProfiles: db.partnerProfiles.filter((p) => p.verificationStatus === 'verified').slice(0, 6),
      topContributors,
      events: db.environmentalEvents,
      featureFlags: db.featureFlags,
    });
  });

  // 3. Authentication Routes
  app.get('/api/auth/session', (req: AuthedRequest, res) => {
    const db = loadDb();
    res.json({
      user: req.user ? sanitizeUser(req.user) : null,
      hasSuperAdmin: db.users.some((u) => u.role === 'super_admin'),
    });
  });

  // Secure First-Run Root Admin Initialization (No hardcoded credentials)
  app.post('/api/auth/bootstrap-admin', (req, res) => {
    const db = loadDb();
    if (db.users.some((u) => u.role === 'super_admin')) {
      res.status(409).json({ error: 'A Super Administrator already exists. Sign in with your credentials.' });
      return;
    }
    const { email, password, fullName, city } = req.body as {
      email?: string;
      password?: string;
      fullName?: string;
      city?: string;
    };
    if (!email || !password || password.length < 8 || !fullName) {
      res.status(400).json({ error: 'Full name, valid email, and password (min 8 chars) are required.' });
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    const adminUser: StoredUser = {
      id: `usr_${crypto.randomUUID().slice(0, 10)}`,
      email: normalizedEmail,
      fullName: fullName.trim(),
      role: 'super_admin',
      city: city?.trim() || 'Bengaluru',
      region: 'India',
      ecoPoints: 0,
      level: 1,
      streakDays: 0,
      emailVerified: true,
      isSuspended: false,
      twoFactorEnabled: false,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    db.users.push(adminUser);
    db.securityEvents.unshift({
      id: `sec_${crypto.randomUUID().slice(0, 8)}`,
      eventType: 'admin_bootstrap',
      actor: normalizedEmail,
      detail: 'Root Super Administrator account initialized.',
      severity: 'medium',
      timestamp: new Date().toISOString(),
    });
    addAuditLog(db, normalizedEmail, 'super_admin', 'auth', 'Initialized Root Super Administrator account.');
    saveDb(db);
    const token = issueSessionToken(req, res, adminUser);
    res.status(201).json({ user: sanitizeUser(adminUser), token });
  });

  app.post('/api/auth/register', (req, res) => {
    const db = loadDb();
    const { email, password, fullName, role, city, region, organisationName, orgType } = req.body as {
      email?: string;
      password?: string;
      fullName?: string;
      role?: UserRole;
      city?: string;
      region?: string;
      organisationName?: string;
      orgType?: 'school' | 'college' | 'apartment' | 'ngo' | 'company' | 'rwa' | 'municipality';
    };

    if (!email || !password || password.length < 6 || !fullName) {
      res.status(400).json({ error: 'Full name, email, and password (min 6 chars) are required.' });
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (db.users.some((u) => u.email === normalizedEmail)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    // Security: prevent self-assigning admin privileges on public registration
    const requestedRole: UserRole = role || 'individual_user';
    const safeRole: UserRole =
      requestedRole === 'super_admin' || requestedRole === 'platform_admin' ? 'individual_user' : requestedRole;

    let linkedOrgId: string | undefined;
    if (organisationName && organisationName.trim()) {
      const existingOrg = db.organisations.find(
        (o) => o.name.toLowerCase() === organisationName.trim().toLowerCase()
      );
      if (existingOrg) {
        linkedOrgId = existingOrg.id;
        existingOrg.memberCount += 1;
      } else {
        const newOrgId = `org_${crypto.randomUUID().slice(0, 8)}`;
        db.organisations.push({
          id: newOrgId,
          name: organisationName.trim(),
          orgType: orgType || 'ngo',
          city: city?.trim() || 'Bengaluru',
          region: region?.trim() || 'Karnataka, India',
          country: 'India',
          lat: 12.9716,
          lng: 77.5946,
          verificationStatus: 'pending',
          contactEmail: normalizedEmail,
          description: `${organisationName.trim()} registered on Green Connect.`,
          memberCount: 1,
          totalKgCollected: 0,
          createdBy: normalizedEmail,
          createdAt: new Date().toISOString(),
        });
        linkedOrgId = newOrgId;
      }
    }

    const newUser: StoredUser = {
      id: `usr_${crypto.randomUUID().slice(0, 10)}`,
      email: normalizedEmail,
      fullName: fullName.trim(),
      role: safeRole,
      city: city?.trim() || 'Bengaluru',
      region: region?.trim() || 'Karnataka, India',
      ecoPoints: 0,
      level: 1,
      streakDays: 1,
      emailVerified: true,
      isSuspended: false,
      organisationId: linkedOrgId,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    db.notifications.unshift({
      id: `notif_${crypto.randomUUID().slice(0, 8)}`,
      userId: newUser.id,
      category: 'system',
      title: 'Welcome to Green Connect',
      message: 'Your sustainability profile is active. Log verified actions or join a local campaign to earn Eco Points.',
      isRead: false,
      createdAt: new Date().toISOString(),
    });
    addAuditLog(db, normalizedEmail, safeRole, 'auth', `New account registered (${safeRole}).`);
    saveDb(db);
    const token = issueSessionToken(req, res, newUser);
    res.status(201).json({ user: sanitizeUser(newUser), token });
  });

  app.post('/api/auth/login', (req, res) => {
    const db = loadDb();
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    const user = db.users.find((u) => u.email === normalizedEmail);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      db.securityEvents.unshift({
        id: `sec_${crypto.randomUUID().slice(0, 8)}`,
        eventType: 'failed_login',
        actor: normalizedEmail,
        detail: 'Invalid email or password attempt.',
        severity: 'medium',
        timestamp: new Date().toISOString(),
      });
      addAuditLog(db, normalizedEmail, 'unknown', 'security', 'Failed login attempt.', 'warning');
      saveDb(db);
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }
    if (user.isSuspended) {
      res.status(403).json({ error: 'Account is suspended. Contact platform administration.' });
      return;
    }
    addAuditLog(db, user.email, user.role, 'auth', 'User authenticated successfully.');
    saveDb(db);
    const token = issueSessionToken(req, res, user);
    res.json({ user: sanitizeUser(user), token });
  });

  app.post('/api/auth/logout', (req: AuthedRequest, res) => {
    if (req.user) {
      const db = loadDb();
      addAuditLog(db, req.user.email, req.user.role, 'auth', 'User signed out.');
      saveDb(db);
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.patch('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = db.users.find((u) => u.id === req.user!.id);
    if (!user) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    const { fullName, city, region, bio, avatarUrl } = req.body as {
      fullName?: string;
      city?: string;
      region?: string;
      bio?: string;
      avatarUrl?: string;
    };
    if (fullName?.trim()) user.fullName = fullName.trim();
    if (city?.trim()) user.city = city.trim();
    if (region?.trim()) user.region = region.trim();
    if (typeof bio === 'string') user.bio = bio.trim().slice(0, 400);
    if (typeof avatarUrl === 'string' && (avatarUrl.startsWith('/api/storage/') || avatarUrl.startsWith('https://'))) {
      user.avatarUrl = avatarUrl;
    }
    saveDb(db);
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/auth/verify-email', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = db.users.find((u) => u.id === req.user!.id);
    if (!user) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    user.emailVerified = true;
    addAuditLog(db, user.email, user.role, 'auth', 'Verified account email status.');
    saveDb(db);
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/auth/2fa-toggle', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = db.users.find((u) => u.id === req.user!.id);
    if (!user) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    user.twoFactorEnabled = !user.twoFactorEnabled;
    addAuditLog(db, user.email, user.role, 'security', `2FA preference set to ${user.twoFactorEnabled}.`);
    saveDb(db);
    res.json({ user: sanitizeUser(user) });
  });

  // 3b. Secure File Upload & Retrieval (Supabase Storage if configured, else confined local /data/uploads/)
  const UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');
  const ALLOWED_UPLOAD_MIMES: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'application/pdf': 'pdf',
    'text/csv': 'csv',
  };

  app.post('/api/storage/upload', requireAuth, async (req: AuthedRequest, res) => {
    const { fileName, mimeType, base64Data, folder } = req.body as {
      fileName?: string;
      mimeType?: string;
      base64Data?: string;
      folder?: string;
    };
    if (!mimeType || !ALLOWED_UPLOAD_MIMES[mimeType]) {
      res.status(400).json({ error: 'Unsupported file type. Allowed: JPEG, PNG, WebP, PDF, CSV.' });
      return;
    }
    if (!base64Data || typeof base64Data !== 'string') {
      res.status(400).json({ error: 'File content is required.' });
      return;
    }
    const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    const buffer = Buffer.from(cleanBase64, 'base64');
    if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'File must be between 1 byte and 5 MB.' });
      return;
    }
    const safeFolder = (folder || 'evidence').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'evidence';
    const baseName = path.basename(fileName || 'upload', path.extname(fileName || ''))
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40) || 'file';
    const ext = ALLOWED_UPLOAD_MIMES[mimeType];
    const storageKey = `${safeFolder}_${Date.now()}_${crypto.randomUUID().slice(0, 6)}_${baseName}.${ext}`;

    const supabaseUrl = process.env.VITE_SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'green-connect-media';
    if (supabaseUrl && supabaseUrl.startsWith('http') && supabaseServiceKey) {
      try {
        const upRes = await fetch(`${supabaseUrl}/storage/v1/object/${bucket}/${storageKey}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${supabaseServiceKey}`,
            apikey: supabaseServiceKey,
            'Content-Type': mimeType,
            'x-upsert': 'true',
          },
          body: buffer,
        });
        if (upRes.ok) {
          const publicUrl = `${supabaseUrl}/storage/v1/object/public/${bucket}/${storageKey}`;
          res.status(201).json({ key: storageKey, url: publicUrl, provider: 'supabase_storage' });
          return;
        }
      } catch {
        // Fallback to local persistent storage when Supabase bucket is unreachable
      }
    }

    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    const targetPath = path.resolve(UPLOADS_DIR, storageKey);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({
      key: storageKey,
      url: `/api/storage/files/${encodeURIComponent(storageKey)}`,
      provider: 'local_persistent_storage',
    });
  });

  app.get('/api/storage/files/:key', (req, res) => {
    const rawKey = path.basename(req.params.key || '');
    if (!rawKey || rawKey.includes('..') || rawKey.includes('/') || rawKey.includes('\\')) {
      res.status(400).json({ error: 'Invalid file key.' });
      return;
    }
    const targetPath = path.resolve(UPLOADS_DIR, rawKey);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    const ext = path.extname(rawKey).toLowerCase();
    const contentType =
      ext === '.png'
        ? 'image/png'
        : ext === '.jpg' || ext === '.jpeg'
          ? 'image/jpeg'
          : ext === '.webp'
            ? 'image/webp'
            : ext === '.pdf'
              ? 'application/pdf'
              : 'text/csv';
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(targetPath);
  });

  // 4. Unified Workspace Snapshot for Authenticated Users
  app.get('/api/workspace', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = req.user!;
    const myActions = db.ecoActions.filter((a) => a.userId === user.id);
    const myNotifications = db.notifications.filter((n) => n.userId === user.id);
    const leaderboard = [...db.users]
      .filter((u) => !u.isSuspended)
      .sort((a, b) => b.ecoPoints - a.ecoPoints)
      .slice(0, 15)
      .map((u) => ({
        id: u.id,
        fullName: u.fullName,
        role: u.role,
        city: u.city,
        ecoPoints: u.ecoPoints,
        level: u.level,
      }));

    res.json({
      user: sanitizeUser(user),
      organisations: db.organisations,
      organisationInvites: isAdminRole(user.role)
        ? db.organisationInvites
        : db.organisationInvites.filter(
            (i) => i.organisationId === user.organisationId || i.invitedEmail.toLowerCase() === user.email.toLowerCase()
          ),
      partnerProfiles: isAdminRole(user.role)
        ? db.partnerProfiles
        : db.partnerProfiles.filter((p) => p.verificationStatus === 'verified' || p.userId === user.id),
      recyclingCentres: db.recyclingCentres,
      facilityReviews: db.facilityReviews,
      campaigns: db.campaigns,
      ecoActions: isAdminRole(user.role) || isStaffOrOrgRole(user.role) ? db.ecoActions : myActions,
      ecoGoals: db.ecoGoals.filter((g) => g.userId === user.id),
      ecoChallenges: db.ecoChallenges,
      allVerifiedActionsCount: db.ecoActions.filter((a) => a.verificationStatus === 'verified').length,
      volunteerRecords: isAdminRole(user.role) || isStaffOrOrgRole(user.role)
        ? db.volunteerRecords
        : db.volunteerRecords.filter((v) => v.userId === user.id),
      pickupRequests:
        isAdminRole(user.role) || user.role === 'recycling_partner'
          ? db.pickupRequests
          : db.pickupRequests.filter((p) => p.userId === user.id),
      smartBins: db.smartBins,
      marketplaceListings: db.marketplaceListings,
      communityPosts: db.communityPosts.filter((p) => p.moderationStatus !== 'removed'),
      environmentalReports: db.environmentalReports,
      treeRegistry: db.treeRegistry,
      waterRecords: db.waterRecords,
      biodiversityRecords: isAdminRole(user.role)
        ? db.biodiversityRecords
        : db.biodiversityRecords.filter((b) => b.reviewStatus === 'approved' || b.submittedBy === user.fullName),
      notifications: myNotifications,
      supportTickets: isAdminRole(user.role)
        ? db.supportTickets
        : db.supportTickets.filter((t) => t.userId === user.id),
      environmentalEvents: db.environmentalEvents,
      leaderboard,
      featureFlags: db.featureFlags,
    });
  });

  // 5. Organisations
  app.post('/api/organisations', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const { name, orgType, city, region, country, contactEmail, description } = req.body as {
      name?: string;
      orgType?: 'school' | 'college' | 'apartment' | 'ngo' | 'company' | 'rwa' | 'municipality';
      city?: string;
      region?: string;
      country?: string;
      contactEmail?: string;
      description?: string;
    };
    if (!name?.trim() || !city?.trim() || !contactEmail?.trim()) {
      res.status(400).json({ error: 'Organisation name, city, and contact email are required.' });
      return;
    }
    const org = {
      id: `org_${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      orgType: orgType || 'ngo',
      city: city.trim(),
      region: region?.trim() || 'India',
      country: country?.trim() || 'India',
      lat: 12.9716 + (Math.random() - 0.5) * 0.2,
      lng: 77.5946 + (Math.random() - 0.5) * 0.2,
      verificationStatus: 'pending' as const,
      contactEmail: contactEmail.trim(),
      description: description?.trim() || '',
      memberCount: 1,
      totalKgCollected: 0,
      createdBy: req.user!.id,
      createdAt: new Date().toISOString(),
    };
    db.organisations.unshift(org);
    const user = db.users.find((u) => u.id === req.user!.id);
    if (user && !user.organisationId) {
      user.organisationId = org.id;
    }
    addAuditLog(db, req.user!.email, req.user!.role, 'admin', `Registered organisation: ${org.name}`);
    saveDb(db);
    res.status(201).json({ organisation: org });
  });

  app.post('/api/organisations/:id/verify', requireAdmin, (req: AuthedRequest, res) => {
    const db = loadDb();
    const org = db.organisations.find((o) => o.id === req.params.id);
    if (!org) {
      res.status(404).json({ error: 'Organisation not found.' });
      return;
    }
    const { status } = req.body as { status?: 'verified' | 'rejected' | 'suspended' | 'under_review' };
    if (!status) {
      res.status(400).json({ error: 'Status is required.' });
      return;
    }
    org.verificationStatus = status;
    addAuditLog(db, req.user!.email, req.user!.role, 'verification', `Organisation ${org.name} set to ${status}`);
    saveDb(db);
    res.json({ organisation: org });
  });

  app.post('/api/organisations/:id/invite', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const org = db.organisations.find((o) => o.id === req.params.id);
    if (!org) {
      res.status(404).json({ error: 'Organisation not found.' });
      return;
    }
    if (!isAdminRole(req.user!.role) && req.user!.organisationId !== org.id && org.createdBy !== req.user!.id) {
      res.status(403).json({ error: 'Only organisation leads or administrators can issue invites.' });
      return;
    }
    const { invitedEmail, assignedRole } = req.body as { invitedEmail?: string; assignedRole?: UserRole };
    if (!invitedEmail?.trim()) {
      res.status(400).json({ error: 'Invitee email is required.' });
      return;
    }
    const safeRole: UserRole =
      assignedRole === 'super_admin' || assignedRole === 'platform_admin'
        ? 'individual_user'
        : assignedRole || 'volunteer';
    const invite = {
      id: `inv_${crypto.randomUUID().slice(0, 8)}`,
      organisationId: org.id,
      organisationName: org.name,
      invitedEmail: invitedEmail.trim().toLowerCase(),
      assignedRole: safeRole,
      inviteCode: `GC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      status: 'pending' as const,
      invitedBy: req.user!.fullName,
      createdAt: new Date().toISOString(),
    };
    db.organisationInvites.unshift(invite);
    addAuditLog(db, req.user!.email, req.user!.role, 'admin', `Invited ${invite.invitedEmail} to ${org.name}`);
    saveDb(db);
    res.status(201).json({ invite });
  });

  app.post('/api/organisations/accept-invite', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const { inviteCode } = req.body as { inviteCode?: string };
    if (!inviteCode?.trim()) {
      res.status(400).json({ error: 'Invite code is required.' });
      return;
    }
    const invite = db.organisationInvites.find(
      (i) => i.inviteCode.toUpperCase() === inviteCode.trim().toUpperCase() && i.status === 'pending'
    );
    if (!invite) {
      res.status(404).json({ error: 'Active invite code not found.' });
      return;
    }
    const user = db.users.find((u) => u.id === req.user!.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    user.organisationId = invite.organisationId;
    if (!isAdminRole(user.role) && invite.assignedRole !== 'super_admin' && invite.assignedRole !== 'platform_admin') {
      user.role = invite.assignedRole;
    }
    invite.status = 'accepted';
    const org = db.organisations.find((o) => o.id === invite.organisationId);
    if (org) org.memberCount += 1;
    addAuditLog(db, user.email, user.role, 'auth', `Joined ${invite.organisationName} via invite ${invite.inviteCode}`);
    saveDb(db);
    res.json({ invite, user: sanitizeUser(user) });
  });

  // 5b. Partner Profiles & Verification
  app.post('/api/partners', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const {
      organisationName,
      contactEmail,
      contactPhone,
      serviceCategories,
      operatingAreas,
      acceptedMaterials,
      documentName,
      documentUrl,
    } = req.body as {
      organisationName?: string;
      contactEmail?: string;
      contactPhone?: string;
      serviceCategories?: string[];
      operatingAreas?: string[];
      acceptedMaterials?: string[];
      documentName?: string;
      documentUrl?: string;
    };
    if (!organisationName?.trim() || !contactEmail?.trim() || !contactPhone?.trim()) {
      res.status(400).json({ error: 'Partner name, contact email, and phone are required.' });
      return;
    }
    const partner = {
      id: `prt_${crypto.randomUUID().slice(0, 8)}`,
      userId: req.user!.id,
      organisationName: organisationName.trim(),
      contactEmail: contactEmail.trim(),
      contactPhone: contactPhone.trim(),
      serviceCategories: serviceCategories?.length ? serviceCategories : ['Recycling Collection'],
      operatingAreas: operatingAreas?.length ? operatingAreas : [req.user!.city],
      acceptedMaterials: acceptedMaterials?.length ? acceptedMaterials : ['Dry Recyclables'],
      documentName: documentName?.trim(),
      documentUrl: documentUrl?.trim(),
      verificationStatus: 'pending' as const,
      createdAt: new Date().toISOString(),
    };
    db.partnerProfiles.unshift(partner);
    addAuditLog(db, req.user!.email, req.user!.role, 'verification', `Submitted partner verification: ${partner.organisationName}`);
    saveDb(db);
    res.status(201).json({ partner });
  });

  app.post('/api/partners/:id/verify', requireAdmin, (req: AuthedRequest, res) => {
    const db = loadDb();
    const partner = db.partnerProfiles.find((p) => p.id === req.params.id);
    if (!partner) {
      res.status(404).json({ error: 'Partner profile not found.' });
      return;
    }
    const { status, reviewerNotes } = req.body as {
      status?: 'verified' | 'rejected' | 'needs_documents' | 'suspended' | 'under_review';
      reviewerNotes?: string;
    };
    if (!status) {
      res.status(400).json({ error: 'Status is required.' });
      return;
    }
    partner.verificationStatus = status;
    if (reviewerNotes !== undefined) partner.reviewerNotes = reviewerNotes.trim();
    if (status === 'verified') {
      const applicant = db.users.find((u) => u.id === partner.userId);
      if (applicant && !isAdminRole(applicant.role) && applicant.role !== 'recycling_partner') {
        applicant.role = 'verified_partner';
      }
      db.notifications.unshift({
        id: `notif_${crypto.randomUUID().slice(0, 8)}`,
        userId: partner.userId,
        category: 'verification',
        title: 'Partner Verification Approved',
        message: `${partner.organisationName} is now verified on Green Connect.`,
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    }
    addAuditLog(db, req.user!.email, req.user!.role, 'verification', `Partner ${partner.organisationName} marked ${status}`);
    saveDb(db);
    res.json({ partner });
  });

  // 6. Recycling Centres
  app.post('/api/recycling-centres', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const { name, category, address, city, region, acceptedMaterials, openingHours, contactPhone, contactEmail, lat, lng } =
      req.body as {
        name?: string;
        category?: string;
        address?: string;
        city?: string;
        region?: string;
        acceptedMaterials?: string[];
        openingHours?: string;
        contactPhone?: string;
        contactEmail?: string;
        lat?: number;
        lng?: number;
      };
    if (!name?.trim() || !address?.trim() || !city?.trim()) {
      res.status(400).json({ error: 'Facility name, address, and city are required.' });
      return;
    }
    const centre = {
      id: `rc_${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      category: (category || 'plastic') as typeof db.recyclingCentres[number]['category'],
      address: address.trim(),
      city: city.trim(),
      region: region?.trim() || 'India',
      country: 'India',
      lat: typeof lat === 'number' ? lat : 12.9716,
      lng: typeof lng === 'number' ? lng : 77.5946,
      acceptedMaterials: acceptedMaterials?.length ? acceptedMaterials : ['Dry Recyclables'],
      openingHours: openingHours?.trim() || 'Mon-Sat 09:00 - 18:00',
      contactPhone: contactPhone?.trim() || 'Not provided',
      contactEmail: contactEmail?.trim() || req.user!.email,
      verificationStatus: isAdminRole(req.user!.role) ? ('verified' as const) : ('pending' as const),
      submittedBy: req.user!.email,
      createdAt: new Date().toISOString(),
    };
    db.recyclingCentres.unshift(centre);
    addAuditLog(db, req.user!.email, req.user!.role, 'verification', `Submitted recycling centre: ${centre.name}`);
    saveDb(db);
    res.status(201).json({ centre });
  });

  app.post('/api/recycling-centres/:id/verify', requireAdmin, (req: AuthedRequest, res) => {
    const db = loadDb();
    const centre = db.recyclingCentres.find((c) => c.id === req.params.id);
    if (!centre) {
      res.status(404).json({ error: 'Recycling centre not found.' });
      return;
    }
    const { status } = req.body as { status?: 'verified' | 'rejected' };
    if (!status) {
      res.status(400).json({ error: 'Verification status required.' });
      return;
    }
    centre.verificationStatus = status;
    addAuditLog(db, req.user!.email, req.user!.role, 'verification', `Recycling centre ${centre.name} marked ${status}`);
    saveDb(db);
    res.json({ centre });
  });

  app.post('/api/recycling-centres/:id/reviews', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const centre = db.recyclingCentres.find((c) => c.id === req.params.id);
    if (!centre) {
      res.status(404).json({ error: 'Recycling centre not found.' });
      return;
    }
    const { rating, comment } = req.body as { rating?: number; comment?: string };
    const cleanRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)));
    if (!comment?.trim()) {
      res.status(400).json({ error: 'Review feedback text is required.' });
      return;
    }
    const review = {
      id: `rev_${crypto.randomUUID().slice(0, 8)}`,
      centreId: centre.id,
      userId: req.user!.id,
      userName: req.user!.fullName,
      rating: cleanRating,
      comment: comment.trim().slice(0, 500),
      createdAt: new Date().toISOString(),
    };
    db.facilityReviews.unshift(review);
    saveDb(db);
    res.status(201).json({ review });
  });

  // 7. Campaigns
  app.post('/api/campaigns', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const { title, category, description, location, city, startDate, endDate, volunteerCapacity, requiredMaterials, objectives } =
      req.body as {
        title?: string;
        category?: string;
        description?: string;
        location?: string;
        city?: string;
        startDate?: string;
        endDate?: string;
        volunteerCapacity?: number;
        requiredMaterials?: string[];
        objectives?: string;
      };
    if (!title?.trim() || !description?.trim() || !location?.trim() || !city?.trim()) {
      res.status(400).json({ error: 'Title, description, location, and city are required.' });
      return;
    }
    const campaign = {
      id: `camp_${crypto.randomUUID().slice(0, 8)}`,
      title: title.trim(),
      category: (category || 'cleanup') as typeof db.campaigns[number]['category'],
      description: description.trim(),
      location: location.trim(),
      city: city.trim(),
      lat: 12.9716,
      lng: 77.5946,
      startDate: startDate || new Date(Date.now() + 86400000 * 3).toISOString(),
      endDate: endDate || new Date(Date.now() + 86400000 * 3 + 10800000).toISOString(),
      volunteerCapacity: Number(volunteerCapacity) || 30,
      organiserId: req.user!.id,
      organiserName: req.user!.fullName,
      organisationId: req.user!.organisationId,
      requiredMaterials: requiredMaterials || [],
      objectives: objectives?.trim() || 'Community sustainability action.',
      status: 'active' as const,
      registeredUserIds: [],
      checkedInUserIds: [],
      createdAt: new Date().toISOString(),
    };
    db.campaigns.unshift(campaign);
    addAuditLog(db, req.user!.email, req.user!.role, 'campaign', `Created campaign: ${campaign.title}`);
    saveDb(db);
    res.status(201).json({ campaign });
  });

  app.post('/api/campaigns/:id/register', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const campaign = db.campaigns.find((c) => c.id === req.params.id);
    if (!campaign) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    const uid = req.user!.id;
    const exists = campaign.registeredUserIds.includes(uid);
    if (exists) {
      campaign.registeredUserIds = campaign.registeredUserIds.filter((id) => id !== uid);
    } else {
      if (campaign.registeredUserIds.length >= campaign.volunteerCapacity) {
        res.status(400).json({ error: 'Campaign volunteer capacity reached.' });
        return;
      }
      campaign.registeredUserIds.push(uid);
      db.notifications.unshift({
        id: `notif_${crypto.randomUUID().slice(0, 8)}`,
        userId: uid,
        category: 'campaign',
        title: 'Campaign Registration Confirmed',
        message: `You are registered for "${campaign.title}" in ${campaign.city}.`,
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    }
    addAuditLog(db, req.user!.email, req.user!.role, 'campaign', `${exists ? 'Unregistered from' : 'Registered for'} ${campaign.title}`);
    saveDb(db);
    res.json({ campaign });
  });

  app.post('/api/campaigns/:id/checkin', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const campaign = db.campaigns.find((c) => c.id === req.params.id);
    if (!campaign) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    if (!isStaffOrOrgRole(req.user!.role) && campaign.organiserId !== req.user!.id) {
      res.status(403).json({ error: 'Only campaign organisers or administrators can check in participants.' });
      return;
    }
    const { userId, hours } = req.body as { userId?: string; hours?: number };
    const targetUserId = userId || req.user!.id;
    if (!campaign.checkedInUserIds.includes(targetUserId)) {
      campaign.checkedInUserIds.push(targetUserId);
      const targetUser = db.users.find((u) => u.id === targetUserId);
      db.volunteerRecords.unshift({
        id: `vol_${crypto.randomUUID().slice(0, 8)}`,
        userId: targetUserId,
        userName: targetUser?.fullName || 'Participant',
        campaignId: campaign.id,
        campaignTitle: campaign.title,
        hours: Number(hours) || 2,
        activitySummary: `Verified attendance at ${campaign.title}`,
        verificationStatus: 'verified',
        verifiedBy: req.user!.fullName,
        recordedAt: new Date().toISOString(),
      });
      awardPoints(db, targetUserId, 50, `Verified participation in ${campaign.title}`);
    }
    saveDb(db);
    res.json({ campaign });
  });

  app.post('/api/campaigns/:id/status', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const campaign = db.campaigns.find((c) => c.id === req.params.id);
    if (!campaign) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    if (!isAdminRole(req.user!.role) && campaign.organiserId !== req.user!.id) {
      res.status(403).json({ error: 'Only campaign organisers or administrators can update campaign status.' });
      return;
    }
    const { status } = req.body as { status?: 'active' | 'completed' | 'cancelled' };
    if (!status) {
      res.status(400).json({ error: 'Campaign status is required.' });
      return;
    }
    campaign.status = status;
    addAuditLog(db, req.user!.email, req.user!.role, 'campaign', `Campaign "${campaign.title}" status -> ${status}`);
    saveDb(db);
    res.json({ campaign });
  });

  // 8. Eco Actions & Duplicate Prevention & Verification
  app.post('/api/eco-actions', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const { actionType, materialCategory, quantityKg, description, evidenceName, evidenceUrl, actionDate, campaignId } = req.body as {
      actionType?: string;
      materialCategory?: string;
      quantityKg?: number;
      description?: string;
      evidenceName?: string;
      evidenceUrl?: string;
      actionDate?: string;
      campaignId?: string;
    };
    if (!actionType || !description?.trim()) {
      res.status(400).json({ error: 'Action type and description are required.' });
      return;
    }
    const safeDate = actionDate || new Date().toISOString().slice(0, 10);
    const fingerprint = crypto
      .createHash('sha256')
      .update(`${req.user!.id}|${actionType}|${materialCategory || ''}|${Number(quantityKg) || 0}|${safeDate}|${description.trim().toLowerCase()}`)
      .digest('hex')
      .slice(0, 16);

    if (db.ecoActions.some((a) => a.fingerprint === fingerprint)) {
      db.securityEvents.unshift({
        id: `sec_${crypto.randomUUID().slice(0, 8)}`,
        eventType: 'duplicate_submission',
        actor: req.user!.email,
        detail: `Duplicate eco-action submission blocked (${actionType}, ${safeDate}).`,
        severity: 'low',
        timestamp: new Date().toISOString(),
      });
      saveDb(db);
      res.status(409).json({ error: 'Duplicate eco action detected for this date and description.' });
      return;
    }

    const action = {
      id: `act_${crypto.randomUUID().slice(0, 8)}`,
      userId: req.user!.id,
      userName: req.user!.fullName,
      actionType: actionType as typeof db.ecoActions[number]['actionType'],
      materialCategory: materialCategory?.trim() || 'General',
      quantityKg: Math.max(0, Number(quantityKg) || 0),
      description: description.trim(),
      evidenceName: evidenceName?.trim(),
      evidenceUrl: evidenceUrl?.trim(),
      campaignId,
      organisationId: req.user!.organisationId,
      verificationStatus: 'pending' as const,
      pointsAwarded: 0,
      actionDate: safeDate,
      fingerprint,
      createdAt: new Date().toISOString(),
    };
    db.ecoActions.unshift(action);
    addAuditLog(db, req.user!.email, req.user!.role, 'verification', `Submitted eco action (${action.actionType}) awaiting verification.`);
    saveDb(db);
    res.status(201).json({ action });
  });

  app.post('/api/eco-actions/:id/verify', requireAuth, (req: AuthedRequest, res) => {
    if (!isStaffOrOrgRole(req.user!.role)) {
      res.status(403).json({ error: 'Only verified staff or administrators can verify eco actions.' });
      return;
    }
    const db = loadDb();
    const action = db.ecoActions.find((a) => a.id === req.params.id);
    if (!action) {
      res.status(404).json({ error: 'Eco action not found.' });
      return;
    }
    if (action.verificationStatus === 'verified') {
      res.status(400).json({ error: 'Action already verified; duplicate points prevented.' });
      return;
    }
    const { status, reviewerNotes } = req.body as { status?: 'verified' | 'rejected'; reviewerNotes?: string };
    if (!status) {
      res.status(400).json({ error: 'Status is required.' });
      return;
    }
    action.verificationStatus = status;
    action.verifiedBy = req.user!.fullName;
    if (reviewerNotes !== undefined) action.reviewerNotes = reviewerNotes.trim();
    if (status === 'verified') {
      const pts = Math.min(200, Math.max(20, Math.round(25 + action.quantityKg * 5)));
      action.pointsAwarded = pts;
      awardPoints(db, action.userId, pts, `Your ${action.actionType} submission was verified by ${req.user!.fullName}.`);
      if (action.organisationId) {
        const org = db.organisations.find((o) => o.id === action.organisationId);
        if (org) org.totalKgCollected += action.quantityKg;
      }
    }
    addAuditLog(db, req.user!.email, req.user!.role, 'verification', `Eco action ${action.id} marked ${status}.`);
    saveDb(db);
    res.json({ action });
  });

  // 8b. Eco Goals & Challenges
  app.post('/api/eco-goals', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const { title, targetValue, unit } = req.body as { title?: string; targetValue?: number; unit?: string };
    if (!title?.trim() || !targetValue || targetValue <= 0) {
      res.status(400).json({ error: 'Goal title and positive target value are required.' });
      return;
    }
    const goal = {
      id: `goal_${crypto.randomUUID().slice(0, 8)}`,
      userId: req.user!.id,
      title: title.trim(),
      targetValue: Number(targetValue),
      currentValue: 0,
      unit: unit?.trim() || 'kg',
      createdAt: new Date().toISOString(),
    };
    db.ecoGoals.unshift(goal);
    saveDb(db);
    res.status(201).json({ goal });
  });

  app.patch('/api/eco-goals/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const goal = db.ecoGoals.find((g) => g.id === req.params.id && g.userId === req.user!.id);
    if (!goal) {
      res.status(404).json({ error: 'Eco goal not found.' });
      return;
    }
    const { currentValue } = req.body as { currentValue?: number };
    if (typeof currentValue === 'number') {
      goal.currentValue = Math.max(0, currentValue);
    }
    saveDb(db);
    res.json({ goal });
  });

  app.post('/api/eco-challenges/:id/join', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const ch = db.ecoChallenges.find((c) => c.id === req.params.id);
    if (!ch) {
      res.status(404).json({ error: 'Challenge not found.' });
      return;
    }
    const uid = req.user!.id;
    const joined = ch.participantIds.includes(uid);
    ch.participantIds = joined ? ch.participantIds.filter((x) => x !== uid) : [...ch.participantIds, uid];
    saveDb(db);
    res.json({ challenge: ch });
  });

  // 9. Volunteer Self-Log + Verification
  app.post('/api/volunteers', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const { campaignId, campaignTitle, hours, activitySummary } = req.body as {
      campaignId?: string;
      campaignTitle?: string;
      hours?: number;
      activitySummary?: string;
    };
    if (!activitySummary?.trim() || !hours || hours <= 0) {
      res.status(400).json({ error: 'Activity summary and positive volunteer hours are required.' });
      return;
    }
    const record = {
      id: `vol_${crypto.randomUUID().slice(0, 8)}`,
      userId: req.user!.id,
      userName: req.user!.fullName,
      campaignId: campaignId || 'general',
      campaignTitle: campaignTitle || 'Community Sustainability Volunteering',
      hours: Number(hours),
      activitySummary: activitySummary.trim(),
      verificationStatus: 'pending' as const,
      recordedAt: new Date().toISOString(),
    };
    db.volunteerRecords.unshift(record);
    saveDb(db);
    res.status(201).json({ record });
  });

  app.post('/api/volunteers/:id/verify', requireAuth, (req: AuthedRequest, res) => {
    if (!isStaffOrOrgRole(req.user!.role)) {
      res.status(403).json({ error: 'Organiser or administrator privileges required.' });
      return;
    }
    const db = loadDb();
    const rec = db.volunteerRecords.find((v) => v.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Volunteer record not found.' });
      return;
    }
    const { status } = req.body as { status?: 'verified' | 'rejected' };
    if (!status) {
      res.status(400).json({ error: 'Status is required.' });
      return;
    }
    if (rec.verificationStatus !== 'verified' && status === 'verified') {
      awardPoints(db, rec.userId, Math.round(rec.hours * 20), `${rec.hours} volunteer hours verified.`);
    }
    rec.verificationStatus = status;
    rec.verifiedBy = req.user!.fullName;
    saveDb(db);
    res.json({ record: rec });
  });

  // 10. Pickup Requests & Smart Bins
  app.post('/api/pickups', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const { materialCategory, estimatedKg, address, city, preferredDate, notes } = req.body as {
      materialCategory?: string;
      estimatedKg?: number;
      address?: string;
      city?: string;
      preferredDate?: string;
      notes?: string;
    };
    if (!materialCategory || !address?.trim() || !preferredDate) {
      res.status(400).json({ error: 'Material category, address, and preferred date are required.' });
      return;
    }
    const pickup = {
      id: `pk_${crypto.randomUUID().slice(0, 8)}`,
      userId: req.user!.id,
      userName: req.user!.fullName,
      materialCategory,
      estimatedKg: Math.max(0.5, Number(estimatedKg) || 1),
      address: address.trim(),
      city: city?.trim() || req.user!.city,
      preferredDate,
      status: 'requested' as const,
      notes: notes?.trim(),
      createdAt: new Date().toISOString(),
    };
    db.pickupRequests.unshift(pickup);
    addAuditLog(db, req.user!.email, req.user!.role, 'campaign', `Pickup request created (${materialCategory}, ~${pickup.estimatedKg} kg).`);
    saveDb(db);
    res.status(201).json({ pickup });
  });

  app.post('/api/pickups/:id/status', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const pickup = db.pickupRequests.find((p) => p.id === req.params.id);
    if (!pickup) {
      res.status(404).json({ error: 'Pickup request not found.' });
      return;
    }
    const { status, verifiedKg } = req.body as {
      status?: 'confirmed' | 'in_transit' | 'completed' | 'cancelled';
      verifiedKg?: number;
    };
    if (!status) {
      res.status(400).json({ error: 'Status required.' });
      return;
    }
    // Only partners or admins can mark completed/confirmed/in_transit
    if (status !== 'cancelled' && !isAdminRole(req.user!.role) && req.user!.role !== 'recycling_partner') {
      res.status(403).json({ error: 'Only an authorised recycling partner or administrator can confirm/complete collections.' });
      return;
    }
    if (status === 'cancelled' && pickup.userId !== req.user!.id && !isAdminRole(req.user!.role)) {
      res.status(403).json({ error: 'Not authorised to cancel this pickup.' });
      return;
    }
    pickup.status = status;
    if (status === 'confirmed' || status === 'completed') {
      pickup.partnerId = req.user!.id;
      pickup.partnerName = req.user!.fullName;
    }
    if (status === 'completed' && typeof verifiedKg === 'number') {
      pickup.verifiedKg = verifiedKg;
      awardPoints(db, pickup.userId, Math.round(verifiedKg * 5), `Collection completed (${verifiedKg} kg verified).`);
    }
    db.notifications.unshift({
      id: `notif_${crypto.randomUUID().slice(0, 8)}`,
      userId: pickup.userId,
      category: 'collection',
      title: `Pickup Status: ${status.toUpperCase()}`,
      message: `Your ${pickup.materialCategory} pickup request was updated to ${status}.`,
      isRead: false,
      createdAt: new Date().toISOString(),
    });
    saveDb(db);
    res.json({ pickup });
  });

  app.post('/api/pickups/:id/reschedule', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const pickup = db.pickupRequests.find((p) => p.id === req.params.id);
    if (!pickup) {
      res.status(404).json({ error: 'Pickup request not found.' });
      return;
    }
    if (pickup.userId !== req.user!.id && !isAdminRole(req.user!.role)) {
      res.status(403).json({ error: 'Not authorised to reschedule this pickup.' });
      return;
    }
    if (pickup.status === 'completed' || pickup.status === 'cancelled') {
      res.status(400).json({ error: 'Completed or cancelled pickups cannot be rescheduled.' });
      return;
    }
    const { preferredDate, notes } = req.body as { preferredDate?: string; notes?: string };
    if (!preferredDate) {
      res.status(400).json({ error: 'New preferred date is required.' });
      return;
    }
    pickup.preferredDate = preferredDate;
    if (notes !== undefined) pickup.notes = notes.trim();
    saveDb(db);
    res.json({ pickup });
  });

  app.post('/api/bins/:id', requireAuth, (req: AuthedRequest, res) => {
    if (!isAdminRole(req.user!.role) && req.user!.role !== 'recycling_partner') {
      res.status(403).json({ error: 'Authorised collection partner or administrator privileges required to update bin telemetry.' });
      return;
    }
    const db = loadDb();
    const bin = db.smartBins.find((b) => b.id === req.params.id);
    if (!bin) {
      res.status(404).json({ error: 'Smart bin not found.' });
      return;
    }
    const { reportedCapacityPct, collectionStatus, maintenanceStatus } = req.body as {
      reportedCapacityPct?: number | null;
      collectionStatus?: typeof bin.collectionStatus;
      maintenanceStatus?: typeof bin.maintenanceStatus;
    };
    if (reportedCapacityPct !== undefined) bin.reportedCapacityPct = reportedCapacityPct;
    if (collectionStatus) bin.collectionStatus = collectionStatus;
    if (maintenanceStatus) bin.maintenanceStatus = maintenanceStatus;
    bin.sourceType = 'manual_authorised';
    bin.lastUpdatedBy = req.user!.fullName;
    bin.lastUpdatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ bin });
  });

  // 11. Marketplace & Repair Exchange
  app.post('/api/marketplace', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const { listingKind, title, materialOrCategory, quantityNote, city, contact } = req.body as {
      listingKind?: string;
      title?: string;
      materialOrCategory?: string;
      quantityNote?: string;
      city?: string;
      contact?: string;
    };
    if (!title?.trim() || !materialOrCategory?.trim() || !city?.trim()) {
      res.status(400).json({ error: 'Title, category, and city are required.' });
      return;
    }
    const listing = {
      id: `mkt_${crypto.randomUUID().slice(0, 8)}`,
      partnerName: req.user!.fullName,
      partnerVerified: req.user!.role === 'verified_partner' || req.user!.role === 'recycling_partner' || isAdminRole(req.user!.role),
      listingKind: (listingKind || 'reuse_exchange') as typeof db.marketplaceListings[number]['listingKind'],
      title: title.trim(),
      materialOrCategory: materialOrCategory.trim(),
      quantityNote: quantityNote?.trim() || 'Community exchange',
      city: city.trim(),
      contact: contact?.trim() || req.user!.email,
      moderationStatus: 'approved' as const,
      createdAt: new Date().toISOString(),
    };
    db.marketplaceListings.unshift(listing);
    saveDb(db);
    res.status(201).json({ listing });
  });

  // 12. Community Hub
  app.post('/api/community', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const { category, title, content } = req.body as { category?: string; title?: string; content?: string };
    if (!title?.trim() || !content?.trim()) {
      res.status(400).json({ error: 'Post title and content are required.' });
      return;
    }
    const post = {
      id: `post_${crypto.randomUUID().slice(0, 8)}`,
      authorId: req.user!.id,
      authorName: req.user!.fullName,
      authorRole: req.user!.role,
      category: (category || 'tip') as typeof db.communityPosts[number]['category'],
      title: title.trim(),
      content: content.trim(),
      likes: [],
      comments: [],
      moderationStatus: 'published' as const,
      createdAt: new Date().toISOString(),
    };
    db.communityPosts.unshift(post);
    saveDb(db);
    res.status(201).json({ post });
  });

  app.post('/api/community/:id/like', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const post = db.communityPosts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const uid = req.user!.id;
    post.likes = post.likes.includes(uid) ? post.likes.filter((id) => id !== uid) : [...post.likes, uid];
    saveDb(db);
    res.json({ post });
  });

  app.post('/api/community/:id/comment', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const post = db.communityPosts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const { body } = req.body as { body?: string };
    if (!body?.trim()) {
      res.status(400).json({ error: 'Comment text required.' });
      return;
    }
    post.comments.push({
      id: `cmt_${crypto.randomUUID().slice(0, 8)}`,
      authorName: req.user!.fullName,
      body: body.trim(),
      createdAt: new Date().toISOString(),
    });
    saveDb(db);
    res.json({ post });
  });

  app.post('/api/community/:id/moderate', requireAdmin, (req: AuthedRequest, res) => {
    const db = loadDb();
    const post = db.communityPosts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const { status } = req.body as { status?: 'published' | 'flagged' | 'removed' };
    if (status) post.moderationStatus = status;
    addAuditLog(db, req.user!.email, req.user!.role, 'admin', `Moderated post "${post.title}" -> ${status}`);
    saveDb(db);
    res.json({ post });
  });

  // 13. Environmental Issue Reporting & Hotspot Map
  app.post('/api/reports', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const { category, description, locationText, city, photoName, photoUrl } = req.body as {
      category?: string;
      description?: string;
      locationText?: string;
      city?: string;
      photoName?: string;
      photoUrl?: string;
    };
    if (!category || !description?.trim() || !locationText?.trim()) {
      res.status(400).json({ error: 'Category, description, and location are required.' });
      return;
    }
    const report = {
      id: `rep_${crypto.randomUUID().slice(0, 8)}`,
      reporterId: req.user!.id,
      reporterName: req.user!.fullName,
      category: category as typeof db.environmentalReports[number]['category'],
      description: description.trim(),
      locationText: locationText.trim(),
      city: city?.trim() || req.user!.city,
      lat: 12.9716 + (Math.random() - 0.5) * 0.15,
      lng: 77.5946 + (Math.random() - 0.5) * 0.15,
      photoName: photoName?.trim(),
      photoUrl: photoUrl?.trim(),
      status: 'submitted' as const,
      createdAt: new Date().toISOString(),
    };
    db.environmentalReports.unshift(report);
    addAuditLog(db, req.user!.email, req.user!.role, 'verification', `Environmental issue reported: ${report.category} in ${report.city}`);
    saveDb(db);
    res.status(201).json({ report });
  });

  app.post('/api/reports/:id/status', requireAdmin, (req: AuthedRequest, res) => {
    const db = loadDb();
    const report = db.environmentalReports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    const { status, moderatorNotes } = req.body as {
      status?: typeof report.status;
      moderatorNotes?: string;
    };
    if (status) report.status = status;
    if (moderatorNotes !== undefined) report.moderatorNotes = moderatorNotes;
    addAuditLog(db, req.user!.email, req.user!.role, 'verification', `Issue report ${report.id} status -> ${report.status}`);
    saveDb(db);
    res.json({ report });
  });

  // 14. Tree Care Registry, Water Conservation, Biodiversity, Calendar
  app.post('/api/trees', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const { species, plantedDate, locationText, city, organisationName, photoUrl } = req.body as {
      species?: string;
      plantedDate?: string;
      locationText?: string;
      city?: string;
      organisationName?: string;
      photoUrl?: string;
    };
    if (!species?.trim() || !locationText?.trim()) {
      res.status(400).json({ error: 'Species and location are required.' });
      return;
    }
    const tree = {
      id: `tree_${crypto.randomUUID().slice(0, 8)}`,
      species: species.trim(),
      plantedDate: plantedDate || new Date().toISOString().slice(0, 10),
      locationText: locationText.trim(),
      city: city?.trim() || req.user!.city,
      organisationName: organisationName?.trim(),
      plantedBy: req.user!.fullName,
      survivalStatus: 'planted' as const,
      photoUrl: photoUrl?.trim(),
      maintenanceLogs: [],
      createdAt: new Date().toISOString(),
    };
    db.treeRegistry.unshift(tree);
    saveDb(db);
    res.status(201).json({ tree });
  });

  app.post('/api/trees/:id/care', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const tree = db.treeRegistry.find((t) => t.id === req.params.id);
    if (!tree) {
      res.status(404).json({ error: 'Tree record not found.' });
      return;
    }
    const { careType, notes, survivalStatus } = req.body as {
      careType?: string;
      notes?: string;
      survivalStatus?: typeof tree.survivalStatus;
    };
    if (!careType?.trim()) {
      res.status(400).json({ error: 'Care type required.' });
      return;
    }
    tree.maintenanceLogs.unshift({
      id: `care_${crypto.randomUUID().slice(0, 6)}`,
      careType: careType.trim(),
      notes: notes?.trim() || '',
      performedBy: req.user!.fullName,
      date: new Date().toISOString().slice(0, 10),
    });
    if (survivalStatus) {
      if (survivalStatus === 'confirmed_surviving' && !isStaffOrOrgRole(req.user!.role)) {
        tree.survivalStatus = 'thriving';
      } else {
        tree.survivalStatus = survivalStatus;
      }
    }
    saveDb(db);
    res.json({ tree });
  });

  app.post('/api/water', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const { initiativeType, description, estimatedLitres, calculationMethod } = req.body as {
      initiativeType?: string;
      description?: string;
      estimatedLitres?: number | null;
      calculationMethod?: string;
    };
    if (!initiativeType || !description?.trim()) {
      res.status(400).json({ error: 'Initiative type and description are required.' });
      return;
    }
    const rec = {
      id: `wat_${crypto.randomUUID().slice(0, 8)}`,
      userId: req.user!.id,
      userName: req.user!.fullName,
      initiativeType: initiativeType as typeof db.waterRecords[number]['initiativeType'],
      description: description.trim(),
      estimatedLitres: typeof estimatedLitres === 'number' && estimatedLitres > 0 ? estimatedLitres : null,
      calculationMethod: calculationMethod?.trim() || 'Not specified (unverified estimate)',
      verificationStatus: 'pending' as const,
      recordedAt: new Date().toISOString(),
    };
    db.waterRecords.unshift(rec);
    saveDb(db);
    res.status(201).json({ record: rec });
  });

  app.post('/api/biodiversity', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const { commonName, scientificName, kingdom, region, description, sensitiveLocationMasked } = req.body as {
      commonName?: string;
      scientificName?: string;
      kingdom?: string;
      region?: string;
      description?: string;
      sensitiveLocationMasked?: boolean;
    };
    if (!commonName?.trim() || !description?.trim()) {
      res.status(400).json({ error: 'Species common name and observation notes required.' });
      return;
    }
    const obs = {
      id: `bio_${crypto.randomUUID().slice(0, 8)}`,
      commonName: commonName.trim(),
      scientificName: scientificName?.trim() || 'Classification pending review',
      kingdom: (kingdom || 'flora') as typeof db.biodiversityRecords[number]['kingdom'],
      region: sensitiveLocationMasked ? 'Location Masked for Species Protection' : region?.trim() || req.user!.region,
      description: description.trim(),
      sensitiveLocationMasked: Boolean(sensitiveLocationMasked),
      reviewStatus: isAdminRole(req.user!.role) ? ('approved' as const) : ('pending' as const),
      submittedBy: req.user!.fullName,
      createdAt: new Date().toISOString(),
    };
    db.biodiversityRecords.unshift(obs);
    saveDb(db);
    res.status(201).json({ record: obs });
  });

  app.post('/api/biodiversity/:id/review', requireAdmin, (req: AuthedRequest, res) => {
    const db = loadDb();
    const rec = db.biodiversityRecords.find((b) => b.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Observation not found.' });
      return;
    }
    const { status } = req.body as { status?: 'approved' | 'rejected' };
    if (status) rec.reviewStatus = status;
    saveDb(db);
    res.json({ record: rec });
  });

  app.post('/api/events/:id/register', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const evt = db.environmentalEvents.find((e) => e.id === req.params.id);
    if (!evt) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const uid = req.user!.id;
    evt.registeredUserIds = evt.registeredUserIds.includes(uid)
      ? evt.registeredUserIds.filter((x) => x !== uid)
      : [...evt.registeredUserIds, uid];
    saveDb(db);
    res.json({ event: evt });
  });

  // 15. Notifications & Support
  app.post('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const notif = db.notifications.find((n) => n.id === req.params.id && n.userId === req.user!.id);
    if (notif) {
      notif.isRead = true;
      saveDb(db);
    }
    res.json({ ok: true });
  });

  app.post('/api/support', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const { category, subject, message } = req.body as { category?: string; subject?: string; message?: string };
    if (!subject?.trim() || !message?.trim()) {
      res.status(400).json({ error: 'Subject and message are required.' });
      return;
    }
    const ticket = {
      id: `tkt_${crypto.randomUUID().slice(0, 8)}`,
      userId: req.user!.id,
      userName: req.user!.fullName,
      category: category || 'General Support',
      subject: subject.trim(),
      message: message.trim(),
      status: 'open' as const,
      createdAt: new Date().toISOString(),
    };
    db.supportTickets.unshift(ticket);
    saveDb(db);
    res.status(201).json({ ticket });
  });

  app.post('/api/support/:id/reply', requireAdmin, (req: AuthedRequest, res) => {
    const db = loadDb();
    const ticket = db.supportTickets.find((t) => t.id === req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    const { reply, status } = req.body as { reply?: string; status?: 'in_progress' | 'resolved' };
    if (reply) ticket.adminReply = reply;
    if (status) ticket.status = status;
    saveDb(db);
    res.json({ ticket });
  });

  // 16. Live Weather, Air Quality (IQAir / WAQI / OpenWeather / WeatherAPI / OpenAQ + Open-Meteo fallback) & Geocoding
  const CITY_COORDS: Record<string, { lat: number; lng: number; label: string }> = {
    bengaluru: { lat: 12.9716, lng: 77.5946, label: 'Bengaluru, India' },
    bangalore: { lat: 12.9716, lng: 77.5946, label: 'Bengaluru, India' },
    mumbai: { lat: 19.076, lng: 72.8777, label: 'Mumbai, India' },
    'new delhi': { lat: 28.6139, lng: 77.209, label: 'New Delhi, India' },
    delhi: { lat: 28.6139, lng: 77.209, label: 'New Delhi, India' },
    chennai: { lat: 13.0827, lng: 80.2707, label: 'Chennai, India' },
    hyderabad: { lat: 17.385, lng: 78.4867, label: 'Hyderabad, India' },
    pune: { lat: 18.5204, lng: 73.8567, label: 'Pune, India' },
    kolkata: { lat: 22.5726, lng: 88.3639, label: 'Kolkata, India' },
    ahmedabad: { lat: 23.0225, lng: 72.5714, label: 'Ahmedabad, India' },
    kochi: { lat: 9.9312, lng: 76.2673, label: 'Kochi, India' },
    jaipur: { lat: 26.9124, lng: 75.7873, label: 'Jaipur, India' },
    london: { lat: 51.5072, lng: -0.1276, label: 'London, United Kingdom' },
    singapore: { lat: 1.3521, lng: 103.8198, label: 'Singapore' },
    tokyo: { lat: 35.6762, lng: 139.6503, label: 'Tokyo, Japan' },
    'san francisco': { lat: 37.7749, lng: -122.4194, label: 'San Francisco, USA' },
  };

  async function geocodePlace(query: string): Promise<{
    results: { name: string; lat: number; lng: number; country?: string; admin1?: string; source: string }[];
  }> {
    const clean = query.trim();
    if (!clean) {
      return { results: [] };
    }
    const preset = CITY_COORDS[clean.toLowerCase()];
    if (preset) {
      return {
        results: [{ name: preset.label, lat: preset.lat, lng: preset.lng, source: 'Green Connect Regional Index' }],
      };
    }

    const locationIqKey = process.env.LOCATIONIQ_API_KEY;
    if (locationIqKey) {
      try {
        const res = await fetch(
          `https://us1.locationiq.com/v1/search?key=${encodeURIComponent(locationIqKey)}&q=${encodeURIComponent(clean)}&format=json&limit=5`,
          { signal: AbortSignal.timeout(5000) }
        );
        if (res.ok) {
          const arr = (await res.json()) as { display_name: string; lat: string; lon: string }[];
          if (Array.isArray(arr) && arr.length > 0) {
            return {
              results: arr.map((r) => ({
                name: r.display_name,
                lat: Number(r.lat),
                lng: Number(r.lon),
                source: 'LocationIQ Geocoding',
              })),
            };
          }
        }
      } catch {
        // Fall through to Geoapify / Open-Meteo
      }
    }

    const geoapifyKey = process.env.GEOAPIFY_API_KEY;
    if (geoapifyKey) {
      try {
        const res = await fetch(
          `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(clean)}&limit=5&apiKey=${encodeURIComponent(geoapifyKey)}`,
          { signal: AbortSignal.timeout(5000) }
        );
        if (res.ok) {
          const json = (await res.json()) as {
            features?: { properties?: { formatted?: string; country?: string; state?: string; lat?: number; lon?: number } }[];
          };
          const feats = json.features || [];
          if (feats.length > 0) {
            return {
              results: feats
                .filter((f) => typeof f.properties?.lat === 'number' && typeof f.properties?.lon === 'number')
                .map((f) => ({
                  name: f.properties?.formatted || clean,
                  lat: Number(f.properties?.lat),
                  lng: Number(f.properties?.lon),
                  country: f.properties?.country,
                  admin1: f.properties?.state,
                  source: 'Geoapify Geocoding',
                })),
            };
          }
        }
      } catch {
        // Fall through to Open-Meteo Geocoding
      }
    }

    try {
      const omRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(clean)}&count=5&language=en&format=json`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (omRes.ok) {
        const json = (await omRes.json()) as {
          results?: { name: string; latitude: number; longitude: number; country?: string; admin1?: string }[];
        };
        if (json.results && json.results.length > 0) {
          return {
            results: json.results.map((r) => ({
              name: [r.name, r.admin1, r.country].filter(Boolean).join(', '),
              lat: r.latitude,
              lng: r.longitude,
              country: r.country,
              admin1: r.admin1,
              source: 'Open-Meteo Global Geocoding',
            })),
          };
        }
      }
    } catch {
      // Ignore network fallback failure
    }

    return { results: [] };
  }

  app.get('/api/env/geocode', async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) {
      res.status(400).json({ error: 'Query parameter q must be at least 2 characters.' });
      return;
    }
    const geo = await geocodePlace(q);
    res.json(geo);
  });

  app.get('/api/env/telemetry', async (req, res) => {
    const cityQuery = String(req.query.city || 'Bengaluru').trim();
    const latParam = Number(req.query.lat);
    const lngParam = Number(req.query.lng);

    let coords = CITY_COORDS[cityQuery.toLowerCase()] || null;
    if (Number.isFinite(latParam) && Number.isFinite(lngParam)) {
      coords = { lat: latParam, lng: lngParam, label: cityQuery || `${latParam.toFixed(2)}, ${lngParam.toFixed(2)}` };
    } else if (!coords) {
      const geo = await geocodePlace(cityQuery);
      if (geo.results.length > 0) {
        coords = {
          lat: geo.results[0].lat,
          lng: geo.results[0].lng,
          label: geo.results[0].name,
        };
      }
    }
    if (!coords) {
      coords = CITY_COORDS.bengaluru;
    }

    try {
      const iqAirKey = process.env.IQAIR_API_KEY;
      const waqiKey = process.env.WAQI_API_KEY;
      const openWeatherKey = process.env.OPENWEATHER_API_KEY;
      const weatherApiKey = process.env.WEATHERAPI_KEY;
      const openAqKey = process.env.OPENAQ_API_KEY;

      const [omWeatherRes, omAqiRes, iqAirRes, waqiRes, owRes, wapiRes, openAqRes] = await Promise.all([
        fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lng}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,weather_code&daily=temperature_2m_max,precipitation_probability_max&timezone=auto`,
          { signal: AbortSignal.timeout(6000) }
        ).catch(() => null),
        fetch(
          `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${coords.lat}&longitude=${coords.lng}&current=us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,ozone`,
          { signal: AbortSignal.timeout(6000) }
        ).catch(() => null),
        iqAirKey
          ? fetch(
              `https://api.airvisual.com/v2/nearest_city?lat=${coords.lat}&lon=${coords.lng}&key=${encodeURIComponent(iqAirKey)}`,
              { signal: AbortSignal.timeout(6000) }
            ).catch(() => null)
          : Promise.resolve(null),
        waqiKey
          ? fetch(
              `https://api.waqi.info/feed/geo:${coords.lat};${coords.lng}/?token=${encodeURIComponent(waqiKey)}`,
              { signal: AbortSignal.timeout(6000) }
            ).catch(() => null)
          : Promise.resolve(null),
        openWeatherKey
          ? fetch(
              `https://api.openweathermap.org/data/2.5/weather?lat=${coords.lat}&lon=${coords.lng}&units=metric&appid=${encodeURIComponent(openWeatherKey)}`,
              { signal: AbortSignal.timeout(6000) }
            ).catch(() => null)
          : Promise.resolve(null),
        weatherApiKey
          ? fetch(
              `https://api.weatherapi.com/v1/current.json?key=${encodeURIComponent(weatherApiKey)}&q=${coords.lat},${coords.lng}&aqi=yes`,
              { signal: AbortSignal.timeout(6000) }
            ).catch(() => null)
          : Promise.resolve(null),
        openAqKey
          ? fetch(
              `https://api.openaq.org/v3/locations?coordinates=${coords.lat},${coords.lng}&radius=25000&limit=3`,
              { headers: { 'X-API-Key': openAqKey }, signal: AbortSignal.timeout(6000) }
            ).catch(() => null)
          : Promise.resolve(null),
      ]);

      const weatherJson = (omWeatherRes && omWeatherRes.ok ? await omWeatherRes.json() : {}) as {
        current?: Record<string, number>;
        daily?: Record<string, number[]>;
      };
      const aqiJson = (omAqiRes && omAqiRes.ok ? await omAqiRes.json() : {}) as {
        current?: Record<string, number>;
      };

      const mergedWeatherCurrent: Record<string, number | undefined> = { ...(weatherJson.current || {}) };
      const mergedAqiCurrent: Record<string, number | undefined> = { ...(aqiJson.current || {}) };
      const activeProviders: string[] = [];
      let weatherSource = 'Open-Meteo Live Meteorological Feed';
      let aqiSource = 'Open-Meteo Copernicus Atmospheric Model';
      let iqAirStation: {
        city: string;
        state: string;
        country: string;
        aqius: number;
        aqicn: number;
        mainPollutant: string;
        ts: string;
      } | null = null;
      const nearbyStations: { name: string; source: string }[] = [];

      if (omWeatherRes?.ok) activeProviders.push('Open-Meteo Weather');
      if (omAqiRes?.ok) activeProviders.push('Open-Meteo Copernicus AQI');

      // Apply IQAir AirVisual if valid response
      if (iqAirRes && iqAirRes.ok) {
        const iqPayload = (await iqAirRes.json()) as {
          status?: string;
          data?: {
            city?: string;
            state?: string;
            country?: string;
            current?: {
              pollution?: { ts?: string; aqius?: number; mainus?: string; aqicn?: number };
              weather?: { tp?: number; hu?: number; ws?: number };
            };
          };
        };
        if (iqPayload.status === 'success' && iqPayload.data?.current) {
          const pol = iqPayload.data.current.pollution;
          const wth = iqPayload.data.current.weather;
          if (typeof pol?.aqius === 'number') {
            mergedAqiCurrent.us_aqi = pol.aqius;
            aqiSource = 'IQAir AirVisual Live Station';
            activeProviders.unshift('IQAir AirVisual');
            iqAirStation = {
              city: iqPayload.data.city || coords.label,
              state: iqPayload.data.state || '',
              country: iqPayload.data.country || '',
              aqius: pol.aqius,
              aqicn: pol.aqicn ?? pol.aqius,
              mainPollutant: pol.mainus || 'p2',
              ts: pol.ts || new Date().toISOString(),
            };
            nearbyStations.push({
              name: `${iqAirStation.city}${iqAirStation.state ? `, ${iqAirStation.state}` : ''} (US AQI ${iqAirStation.aqius})`,
              source: 'IQAir',
            });
          }
          if (wth && typeof wth.tp === 'number') {
            mergedWeatherCurrent.temperature_2m = wth.tp;
            if (typeof wth.hu === 'number') mergedWeatherCurrent.relative_humidity_2m = wth.hu;
            if (typeof wth.ws === 'number') mergedWeatherCurrent.wind_speed_10m = Number((wth.ws * 3.6).toFixed(1));
            weatherSource = 'IQAir AirVisual Station Weather';
          }
        }
      }

      // Apply WAQI if available (used as primary AQI if IQAir did not respond, or added as corroborating station)
      if (waqiRes && waqiRes.ok) {
        const waqiPayload = (await waqiRes.json()) as {
          status?: string;
          data?: {
            aqi?: number;
            city?: { name?: string };
            iaqi?: { pm25?: { v?: number }; pm10?: { v?: number }; o3?: { v?: number }; no2?: { v?: number } };
          };
        };
        if (waqiPayload.status === 'ok' && typeof waqiPayload.data?.aqi === 'number') {
          activeProviders.push('WAQI');
          if (!iqAirStation) {
            mergedAqiCurrent.us_aqi = waqiPayload.data.aqi;
            aqiSource = 'WAQI Ground Monitoring Network';
          }
          if (typeof waqiPayload.data.iaqi?.pm25?.v === 'number') {
            mergedAqiCurrent.pm2_5 = waqiPayload.data.iaqi.pm25.v;
          }
          if (typeof waqiPayload.data.iaqi?.pm10?.v === 'number') {
            mergedAqiCurrent.pm10 = waqiPayload.data.iaqi.pm10.v;
          }
          if (waqiPayload.data.city?.name) {
            nearbyStations.push({
              name: `${waqiPayload.data.city.name} (AQI ${waqiPayload.data.aqi})`,
              source: 'WAQI',
            });
          }
        }
      }

      // Apply OpenWeatherMap if keyed
      if (owRes && owRes.ok) {
        const owPayload = (await owRes.json()) as {
          main?: { temp?: number; humidity?: number };
          wind?: { speed?: number };
        };
        if (typeof owPayload.main?.temp === 'number') {
          mergedWeatherCurrent.temperature_2m = Number(owPayload.main.temp.toFixed(1));
          if (typeof owPayload.main.humidity === 'number') {
            mergedWeatherCurrent.relative_humidity_2m = owPayload.main.humidity;
          }
          if (typeof owPayload.wind?.speed === 'number') {
            mergedWeatherCurrent.wind_speed_10m = Number((owPayload.wind.speed * 3.6).toFixed(1));
          }
          weatherSource = 'OpenWeatherMap Live Feed';
          activeProviders.push('OpenWeatherMap');
        }
      } else if (wapiRes && wapiRes.ok) {
        const wapiPayload = (await wapiRes.json()) as {
          current?: {
            temp_c?: number;
            humidity?: number;
            wind_kph?: number;
            precip_mm?: number;
            air_quality?: { pm2_5?: number; pm10?: number };
          };
        };
        if (typeof wapiPayload.current?.temp_c === 'number') {
          mergedWeatherCurrent.temperature_2m = wapiPayload.current.temp_c;
          if (typeof wapiPayload.current.humidity === 'number') {
            mergedWeatherCurrent.relative_humidity_2m = wapiPayload.current.humidity;
          }
          if (typeof wapiPayload.current.wind_kph === 'number') {
            mergedWeatherCurrent.wind_speed_10m = wapiPayload.current.wind_kph;
          }
          weatherSource = 'WeatherAPI Live Feed';
          activeProviders.push('WeatherAPI');
        }
      }

      // Apply OpenAQ stations if keyed
      if (openAqRes && openAqRes.ok) {
        const openAqPayload = (await openAqRes.json()) as {
          results?: { name?: string }[];
        };
        activeProviders.push('OpenAQ v3');
        for (const loc of openAqPayload.results || []) {
          if (loc.name) {
            nearbyStations.push({ name: loc.name, source: 'OpenAQ' });
          }
        }
      }

      res.json({
        city: coords.label,
        coordinates: { lat: coords.lat, lng: coords.lng },
        weatherSource,
        aqiSource,
        activeProviders,
        iqAirStation,
        nearbyStations,
        isMeasuredOrModelled: iqAirStation || waqiRes?.ok
          ? 'Measured ground monitoring station + Copernicus atmospheric supplement'
          : 'Live external atmospheric feed (modelled & station-assimilated)',
        weather: {
          current: mergedWeatherCurrent,
          daily: weatherJson.daily,
        },
        airQuality: {
          current: mergedAqiCurrent,
        },
        fetchedAt: new Date().toISOString(),
      });
    } catch (err) {
      res.status(502).json({
        error: 'Unable to reach external weather/AQI feed right now.',
        detail: err instanceof Error ? err.message : 'Network error',
      });
    }
  });

  // 17. Gemini AI Endpoints (Server-Side Only via @google/genai Interactions API)
  app.post('/api/ai/assistant', async (req: AuthedRequest, res) => {
    try {
      const { message, history } = req.body as {
        message?: string;
        history?: { role: 'user' | 'assistant'; text: string }[];
      };
      if (!message?.trim()) {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }
      const db = loadDb();
      const contextSummary = `Verified recycling centres: ${
        db.recyclingCentres.filter((c) => c.verificationStatus === 'verified').length
      } of ${db.recyclingCentres.length} total listings. Active campaigns: ${
        db.campaigns.filter((c) => c.status === 'active').length
      }. User city: ${req.user?.city || 'India'}.`;

      const reply = await runEcoAssistant({
        message: message.trim(),
        history: Array.isArray(history) ? history : [],
        contextSummary,
      });
      res.json({ reply });
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'AI service unavailable.',
      });
    }
  });

  app.post('/api/ai/identify-waste', async (req, res) => {
    try {
      const { base64Data, mimeType, userNote } = req.body as {
        base64Data?: string;
        mimeType?: string;
        userNote?: string;
      };
      if (!base64Data || !mimeType) {
        res.status(400).json({ error: 'Image data and MIME type are required.' });
        return;
      }
      const result = await identifyWasteFromImage({ base64Data, mimeType, userNote });
      res.json({ result });
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Waste identification failed.',
      });
    }
  });

  app.post('/api/ai/admin-command', requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const { query } = req.body as { query?: string };
      if (!query?.trim()) {
        res.status(400).json({ error: 'Query is required.' });
        return;
      }
      const db = loadDb();
      const platformSnapshot = {
        totalUsers: db.users.length,
        rolesBreakdown: db.users.reduce<Record<string, number>>((acc, u) => {
          acc[u.role] = (acc[u.role] || 0) + 1;
          return acc;
        }, {}),
        organisationsTotal: db.organisations.length,
        organisationsPendingVerification: db.organisations.filter((o) => o.verificationStatus === 'pending').map((o) => o.name),
        activeCampaigns: db.campaigns.filter((c) => c.status === 'active').map((c) => ({
          title: c.title,
          city: c.city,
          registered: c.registeredUserIds.length,
          capacity: c.volunteerCapacity,
        })),
        ecoActionsTotal: db.ecoActions.length,
        ecoActionsPending: db.ecoActions.filter((a) => a.verificationStatus === 'pending').length,
        ecoActionsVerified: db.ecoActions.filter((a) => a.verificationStatus === 'verified').length,
        openSupportTickets: db.supportTickets.filter((t) => t.status !== 'resolved').length,
        pendingIssueReports: db.environmentalReports.filter((r) => r.status === 'submitted').length,
      };
      const reply = await runAdminCommandAssistant({ query: query.trim(), platformSnapshot });
      res.json({ reply });
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Admin AI assistant unavailable.',
      });
    }
  });

  app.post('/api/ai/predict', requireAuth, async (_req, res) => {
    try {
      const db = loadDb();
      const historicalSummary = {
        totalEcoActions: db.ecoActions.length,
        verifiedActions: db.ecoActions.filter((a) => a.verificationStatus === 'verified').length,
        totalVerifiedKg: db.ecoActions
          .filter((a) => a.verificationStatus === 'verified')
          .reduce((acc, a) => acc + a.quantityKg, 0),
        campaignsCount: db.campaigns.length,
        totalCampaignRegistrations: db.campaigns.reduce((acc, c) => acc + c.registeredUserIds.length, 0),
        totalVolunteerCapacity: db.campaigns.reduce((acc, c) => acc + c.volunteerCapacity, 0),
        organisationsCount: db.organisations.length,
      };
      const prediction = await runEcoPredictionEngine({ historicalSummary });
      res.json({ prediction });
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Eco Prediction Engine unavailable.',
      });
    }
  });

  app.post('/api/ai/campaign-draft', requireAuth, async (req, res) => {
    try {
      const { title, category, city } = req.body as { title?: string; category?: string; city?: string };
      if (!title?.trim()) {
        res.status(400).json({ error: 'Campaign title is required for AI drafting.' });
        return;
      }
      const draft = await draftCampaignCopy({
        title: title.trim(),
        category: category || 'cleanup',
        city: city?.trim() || 'Bengaluru',
      });
      res.json({ draft });
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'AI campaign drafter unavailable.',
      });
    }
  });

  // 18. Administrator Command Centre APIs
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const db = loadDb();
    res.json({
      users: db.users.map(sanitizeUser),
      organisations: db.organisations,
      organisationInvites: db.organisationInvites,
      partnerProfiles: db.partnerProfiles,
      recyclingCentres: db.recyclingCentres,
      facilityReviews: db.facilityReviews,
      campaigns: db.campaigns,
      ecoActions: db.ecoActions,
      ecoChallenges: db.ecoChallenges,
      volunteerRecords: db.volunteerRecords,
      pickupRequests: db.pickupRequests,
      environmentalReports: db.environmentalReports,
      treeRegistry: db.treeRegistry,
      waterRecords: db.waterRecords,
      biodiversityRecords: db.biodiversityRecords,
      supportTickets: db.supportTickets,
      auditLogs: db.auditLogs,
      securityEvents: db.securityEvents,
      importHistory: db.importHistory,
      apiMonitoringLogs: db.apiMonitoringLogs,
      featureFlags: db.featureFlags,
    });
  });

  app.patch('/api/admin/users/:id', requireAdmin, (req: AuthedRequest, res) => {
    const db = loadDb();
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const { role, isSuspended } = req.body as { role?: UserRole; isSuspended?: boolean };
    if (role) target.role = role;
    if (typeof isSuspended === 'boolean') target.isSuspended = isSuspended;
    addAuditLog(db, req.user!.email, req.user!.role, 'admin', `Updated user ${target.email} (role=${target.role}, suspended=${target.isSuspended})`);
    saveDb(db);
    res.json({ user: sanitizeUser(target) });
  });

  app.post('/api/admin/feature-flags', requireAdmin, (req: AuthedRequest, res) => {
    const db = loadDb();
    const { flag, enabled } = req.body as { flag?: string; enabled?: boolean };
    if (!flag || typeof enabled !== 'boolean') {
      res.status(400).json({ error: 'Flag key and boolean value required.' });
      return;
    }
    db.featureFlags[flag] = enabled;
    addAuditLog(db, req.user!.email, req.user!.role, 'admin', `Toggled feature flag ${flag}=${enabled}`);
    saveDb(db);
    res.json({ featureFlags: db.featureFlags });
  });

  app.post('/api/admin/ingest-csv', requireAdmin, (req: AuthedRequest, res) => {
    const db = loadDb();
    const { fileName, targetCollection, csvText } = req.body as {
      fileName?: string;
      targetCollection?: 'recycling_centres' | 'organisations';
      csvText?: string;
    };
    if (!csvText?.trim() || !targetCollection) {
      res.status(400).json({ error: 'CSV content and target collection are required.' });
      return;
    }
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      res.status(400).json({ error: 'CSV must include a header row and at least one data row.' });
      return;
    }
    let rowsProcessed = 0;
    let rowsFailed = 0;
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim());
      if (targetCollection === 'recycling_centres') {
        if (cols.length < 3 || !cols[0] || !cols[1] || !cols[2]) {
          rowsFailed++;
          continue;
        }
        db.recyclingCentres.unshift({
          id: `rc_${crypto.randomUUID().slice(0, 8)}`,
          name: cols[0],
          category: 'plastic',
          address: cols[1],
          city: cols[2],
          region: cols[3] || 'India',
          country: 'India',
          lat: 12.9716,
          lng: 77.5946,
          acceptedMaterials: cols[4] ? cols[4].split('|') : ['Dry Waste'],
          openingHours: 'Mon-Sat 09:00 - 18:00',
          contactPhone: 'Imported via CSV',
          contactEmail: req.user!.email,
          verificationStatus: 'pending',
          submittedBy: req.user!.email,
          createdAt: new Date().toISOString(),
        });
        rowsProcessed++;
      } else {
        if (cols.length < 3 || !cols[0] || !cols[1] || !cols[2]) {
          rowsFailed++;
          continue;
        }
        db.organisations.unshift({
          id: `org_${crypto.randomUUID().slice(0, 8)}`,
          name: cols[0],
          orgType: 'ngo',
          city: cols[1],
          region: cols[2],
          country: 'India',
          lat: 12.9716,
          lng: 77.5946,
          verificationStatus: 'pending',
          contactEmail: cols[3] || req.user!.email,
          description: 'Imported via Admin Data Ingest Centre.',
          memberCount: 1,
          totalKgCollected: 0,
          createdBy: req.user!.email,
          createdAt: new Date().toISOString(),
        });
        rowsProcessed++;
      }
    }
    const rec = {
      id: `imp_${crypto.randomUUID().slice(0, 8)}`,
      fileName: fileName || 'upload.csv',
      targetCollection,
      rowsProcessed,
      rowsFailed,
      importedBy: req.user!.email,
      status: rowsFailed > 0 ? ('partial' as const) : ('completed' as const),
      createdAt: new Date().toISOString(),
    };
    db.importHistory.unshift(rec);
    addAuditLog(db, req.user!.email, req.user!.role, 'ingest', `CSV ingest (${rec.fileName}): ${rowsProcessed} ok, ${rowsFailed} failed.`);
    saveDb(db);
    res.json({ importRecord: rec });
  });

  app.get('/api/admin/export/:dataset', requireAdmin, (req, res) => {
    const db = loadDb();
    const dataset = req.params.dataset;
    let csv = '';
    if (dataset === 'eco_actions') {
      csv = 'id,userName,actionType,materialCategory,quantityKg,verificationStatus,pointsAwarded,actionDate\n';
      for (const a of db.ecoActions) {
        csv += `"${a.id}","${a.userName}","${a.actionType}","${a.materialCategory}",${a.quantityKg},"${a.verificationStatus}",${a.pointsAwarded},"${a.actionDate}"\n`;
      }
    } else if (dataset === 'organisations') {
      csv = 'id,name,orgType,city,verificationStatus,memberCount,totalKgCollected\n';
      for (const o of db.organisations) {
        csv += `"${o.id}","${o.name}","${o.orgType}","${o.city}","${o.verificationStatus}",${o.memberCount},${o.totalKgCollected}\n`;
      }
    } else if (dataset === 'reports') {
      csv = 'id,reporterName,category,city,locationText,status,createdAt\n';
      for (const r of db.environmentalReports) {
        csv += `"${r.id}","${r.reporterName}","${r.category}","${r.city}","${r.locationText}","${r.status}","${r.createdAt}"\n`;
      }
    } else if (dataset === 'volunteer_records') {
      csv = 'id,userName,campaignTitle,hours,verificationStatus,verifiedBy,recordedAt\n';
      for (const v of db.volunteerRecords) {
        csv += `"${v.id}","${v.userName}","${v.campaignTitle}",${v.hours},"${v.verificationStatus}","${v.verifiedBy || ''}","${v.recordedAt}"\n`;
      }
    } else if (dataset === 'users') {
      csv = 'id,fullName,email,role,city,ecoPoints,level,isSuspended\n';
      for (const u of db.users) {
        csv += `"${u.id}","${u.fullName}","${u.email}","${u.role}","${u.city}",${u.ecoPoints},${u.level},${u.isSuspended}\n`;
      }
    } else {
      csv = 'id,name,category,city,verificationStatus,acceptedMaterials\n';
      for (const c of db.recyclingCentres) {
        csv += `"${c.id}","${c.name}","${c.category}","${c.city}","${c.verificationStatus}","${c.acceptedMaterials.join('|')}"\n`;
      }
    }
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="greenconnect_${dataset}.csv"`);
    res.send(csv);
  });

  // Vite Dev Middleware or Static Production Build
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Green Connect server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Green Connect server:', err);
  process.exit(1);
});
