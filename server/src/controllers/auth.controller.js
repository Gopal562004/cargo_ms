import {
  registerUser,
  loginUser,
  refreshTokens,
  desktopVerifyUser,
  desktopSyncUser,
  syncSubscriptionWithCloud,
} from '../services/auth.service.js';
import prisma from '../config/database.js';
import { AppError } from '../middleware/error.middleware.js';
import { hydrateUser } from '../utils/sqlite-helpers.js';

// Cookie options for refresh token (30-day persistent session)
const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
  path: '/',
};

/**
 * POST /api/auth/register
 */
export async function register(req, res, next) {
  try {
    const user = await registerUser(req.body);
    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: { user },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/login
 */
export async function login(req, res, next) {
  try {
    const { user, accessToken, refreshToken } = await loginUser(req.body);

    // Set refresh token as httpOnly cookie (30 days)
    res.cookie('refreshToken', refreshToken, REFRESH_COOKIE_OPTIONS);

    const isMobile = req.headers['x-client-platform'] === 'mobile';
    res.json({
      success: true,
      message: 'Login successful',
      data: isMobile
        ? { user, accessToken, refreshToken }
        : { user, accessToken },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/logout
 */
export async function logout(req, res) {
  res.clearCookie('refreshToken', { path: '/' });
  res.json({ success: true, message: 'Logged out successfully' });
}

/**
 * GET /api/auth/me
 */
export async function getMe(req, res, next) {
  try {
    let user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        email: true,
        username: true,
        name: true,
        company: true,
        role: true,
        isActive: true,
        allowedServices: true,
        phone: true,
        department: true,
        licenseKey: true,
        subscriptionPlan: true,
        subscriptionStatus: true,
        subscriptionExpiresAt: true,
        maxSeats: true,
        notes: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    // In Desktop mode, trigger subscription sync in background without blocking local response
    if (process.env.ELECTRON_EMBEDDED === 'true') {
      syncSubscriptionWithCloud(user).catch(() => {});
    }

    if (user.isActive === false) {
      throw new AppError('This user account has been deactivated on the website', 403);
    }

    res.json({ success: true, data: { user: hydrateUser(user) } });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/refresh
 */
export async function refresh(req, res, next) {
  try {
    // Get refresh token from cookie or body
    const token = req.cookies?.refreshToken || req.body?.refreshToken;

    if (!token) {
      throw new AppError('Refresh token not provided', 401);
    }

    const { accessToken, refreshToken, user } = await refreshTokens(token);

    // Update cookie (30 days)
    res.cookie('refreshToken', refreshToken, REFRESH_COOKIE_OPTIONS);

    const isMobile = req.headers['x-client-platform'] === 'mobile';
    res.json({
      success: true,
      data: isMobile
        ? { user, accessToken, refreshToken }
        : { user, accessToken },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/desktop-verify
 * Verifies credentials and active subscription for desktop client authorization.
 */
export async function desktopVerify(req, res, next) {
  try {
    const data = await desktopVerifyUser(req.body);
    res.json({
      success: true,
      message: 'Desktop authorization verified successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/desktop-sync
 * Cloud endpoint: Syncs live subscription, plan, and module permissions to desktop client.
 */
export async function desktopSync(req, res, next) {
  try {
    const data = await desktopSyncUser(req.body);
    res.json({
      success: true,
      message: 'Subscription data synchronized successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/sync-subscription
 * Desktop local endpoint: Triggered by desktop client to manually or periodically refresh plan from website.
 */
export async function syncSubscription(req, res, next) {
  try {
    const localUser = await prisma.user.findUnique({
      where: { id: req.user.id },
    });
    if (!localUser) {
      throw new AppError('User not found', 404);
    }

    const result = await syncSubscriptionWithCloud(localUser);
    res.json({
      success: true,
      message: result.synced ? 'Subscription synchronized with website' : 'Running in offline cached mode',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/auth/profile
 * Allow authenticated user to customize their own profile company / department / name
 */
export async function updateProfile(req, res, next) {
  try {
    const { company, department, name, phone } = req.body;
    const data = {};
    if (company !== undefined) data.company = company ? String(company).trim() : null;
    if (department !== undefined) data.department = department ? String(department).trim() : null;
    if (name !== undefined && String(name).trim()) data.name = String(name).trim();
    if (phone !== undefined) data.phone = phone ? String(phone).trim() : null;

    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data,
    });
    const hydrated = hydrateUser(updated);
    const { passwordHash, ...safeUser } = hydrated;

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: { user: safeUser },
    });
  } catch (error) {
    next(error);
  }
}

// ─── DPDP Act 2023 Consent Policy & Audit Logging ────

const ACTIVE_CONSENT_POLICY = {
  version: '2026.1',
  effectiveDate: '2026-12-26',
  title: 'Data Privacy & DPDP Act 2023 Consent Notice',
  grievanceEmail: 'gopalgawas2004@gmail.com',
  summary:
    'In accordance with the Digital Personal Data Protection (DPDP) Act, 2023, CargoHub collects and processes only the personal and business data necessary to operate your logistics and billing workspace.',
  purposes: [
    {
      id: 'account_auth',
      title: 'Account & License Authentication',
      description: 'Name, email, username, encrypted password, and license key used solely to authenticate you across Web, Desktop, and Mobile.',
      required: true,
    },
    {
      id: 'cargo_billing',
      title: 'Cargo & GST Billing Documents',
      description: 'Air Waybills, Sea B/L, EDI messages, invoices, party contacts, and templates stored to generate PDFs and maintain your workspace.',
      required: true,
    },
    {
      id: 'audit_security',
      title: 'Security, IP & Consent Audit Log',
      description: 'IP address, device platform, and timestamp recorded for security auditing, login protection, and DPDP consent verification.',
      required: true,
    },
  ],
};

/**
 * GET /api/auth/consent-policy
 * Public endpoint returning the active DPDP consent version and itemized purposes.
 */
export async function getConsentPolicy(req, res) {
  res.json({
    success: true,
    data: { policy: ACTIVE_CONSENT_POLICY },
  });
}

/**
 * POST /api/auth/consent
 * Records explicit user consent with unique ticket ID, server IP address, platform, and UTC timestamp.
 */
export async function recordConsent(req, res, next) {
  try {
    const {
      ticketId,
      consentVersion,
      purposes,
      reason = 'INITIAL_ACCEPTANCE',
      platform,
      userId,
    } = req.body || {};

    if (!Array.isArray(purposes) || purposes.length === 0) {
      throw new AppError('At least one consent purpose must be explicitly accepted', 400);
    }

    const fwd = req.headers['x-forwarded-for'];
    const ipAddress =
      (typeof fwd === 'string' ? fwd.split(',')[0].trim() : null) ||
      req.socket?.remoteAddress ||
      req.ip ||
      'unknown';

    const generatedTicket =
      ticketId ||
      `CONSENT-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    const version = consentVersion || ACTIVE_CONSENT_POLICY.version;
    const acceptedAt = new Date();
    const userAgent = req.headers['user-agent'] || null;

    let savedRecord = null;
    try {
      savedRecord = await prisma.consentLog.upsert({
        where: { ticketId: generatedTicket },
        update: {
          userId: userId || undefined,
          ipAddress,
          platform: platform || null,
          userAgent,
        },
        create: {
          ticketId: generatedTicket,
          userId: userId || null,
          consentVersion: version,
          purposes,
          reason,
          ipAddress,
          platform: platform || null,
          userAgent,
          acceptedAt,
        },
      });
    } catch {
      // Safe fallback if migration hasn't been pushed yet on an older DB
      savedRecord = {
        ticketId: generatedTicket,
        userId: userId || null,
        consentVersion: version,
        purposes,
        reason,
        ipAddress,
        platform: platform || null,
        acceptedAt: acceptedAt.toISOString(),
      };
    }

    res.status(201).json({
      success: true,
      message: 'Consent recorded successfully',
      data: {
        receipt: {
          ticketId: savedRecord.ticketId,
          consentVersion: savedRecord.consentVersion,
          purposes: savedRecord.purposes,
          reason: savedRecord.reason,
          ipAddress: savedRecord.ipAddress,
          platform: savedRecord.platform,
          acceptedAt: savedRecord.acceptedAt,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

