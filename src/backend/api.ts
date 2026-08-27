import express from 'express';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { 
  initializeStorage, 
  createUser, 
  listUsers, 
  getUserById, 
  getUserByEmail, 
  updateUser, 
  deleteUser, 
  resetUserPassword, 
  createOrUpdateSession, 
  revokeSession, 
  revokeAllUserSessions, 
  listSessionsForUser, 
  listAllActiveSessions, 
  getAuditLogs, 
  logAudit, 
  verifyEntitlement, 
  calculateExpiration 
} from './storage';
import { DurationUnit } from '../types';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_dev_key_12345';

// Initialize storage on load
initializeStorage().catch(err => console.error('Failed to initialize storage:', err));

// Trust proxy for accurate IP logging
router.use((req, res, next) => {
  req.app.set('trust proxy', 1);
  next();
});

// Rate limiting on sensitive auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { status: 'error', message: 'Too many authentication requests. Please try again later.' }
});

const verifyLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 300,
  message: { status: 'error', message: 'Rate limit reached for verify heartbeat.' }
});

// Authentication middleware
interface AuthenticatedRequest extends express.Request {
  user?: {
    id: string;
    email: string;
    role: 'admin' | 'user';
  };
}

const requireAuth = (req: AuthenticatedRequest, res: express.Response, next: express.NextFunction) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    return res.status(401).json({ message: 'Unauthorized: Access token is missing' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { id: string; email: string; role: 'admin' | 'user' };
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Unauthorized: Invalid or expired token' });
  }
};

const requireAdmin = (req: AuthenticatedRequest, res: express.Response, next: express.NextFunction) => {
  requireAuth(req, res, () => {
    if (req.user?.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden: Administrative privileges required' });
    }
    next();
  });
};

function getClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || req.ip || '127.0.0.1';
}

// ----------------------------------------------------
// Health Check
// ----------------------------------------------------
router.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    service: 'Zero-Credit Auth API v5.0', 
    uptime: process.uptime(), 
    timestamp: Date.now() 
  });
});

// ----------------------------------------------------
// User / Extension Authentication Endpoints
// ----------------------------------------------------

/**
 * POST /api/auth/login
 * User or Admin credential login (email + password + optional deviceId)
 */
router.post('/auth/login', authLimiter, async (req, res) => {
  const { email, password, deviceId, deviceName } = req.body || {};
  const ipAddress = getClientIp(req);
  const userAgent = req.headers['user-agent'] || 'Unknown Client';

  if (!email || !password) {
    return res.status(400).json({ 
      success: false, 
      message: 'Email and password are required' 
    });
  }

  try {
    const user = getUserByEmail(email);
    if (!user) {
      logAudit({
        action: 'LOGIN_FAILED',
        actorEmail: email.trim().toLowerCase(),
        actorRole: 'user',
        ipAddress,
        details: `Login attempt failed: Account not found (${email})`
      });
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid email or password' 
      });
    }

    // Verify bcrypt password
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      logAudit({
        action: 'LOGIN_FAILED',
        actorEmail: user.email,
        actorRole: user.role,
        targetUserId: user.id,
        ipAddress,
        details: `Login attempt failed: Incorrect password for ${user.email}`
      });
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid email or password' 
      });
    }

    // Check account status
    if (user.status === 'suspended') {
      logAudit({
        action: 'ENTITLEMENT_REJECTED',
        actorEmail: user.email,
        actorRole: user.role,
        targetUserId: user.id,
        ipAddress,
        details: `Login blocked: Account is suspended`
      });
      return res.status(403).json({ 
        success: false, 
        status: 'suspended',
        message: 'Your account has been suspended by an administrator.' 
      });
    }

    const now = Date.now();
    const isExpired = user.expiresAt !== null && now > user.expiresAt;
    if (isExpired && user.role !== 'admin') {
      logAudit({
        action: 'ENTITLEMENT_REJECTED',
        actorEmail: user.email,
        actorRole: user.role,
        targetUserId: user.id,
        ipAddress,
        details: `Login blocked: Account expired on ${new Date(user.expiresAt!).toISOString()}`
      });
      return res.status(403).json({ 
        success: false, 
        status: 'expired',
        expiresAt: user.expiresAt,
        message: `Your access validity expired on ${new Date(user.expiresAt!).toLocaleDateString()}. Please contact your administrator.` 
      });
    }

    // Generate or track device session
    const resolvedDeviceId = deviceId ? String(deviceId).trim() : `DEV-${crypto.randomUUID().slice(0, 12)}`;
    const sessionResult = createOrUpdateSession({
      userId: user.id,
      deviceId: resolvedDeviceId,
      deviceName: deviceName ? String(deviceName).trim() : 'Browser Extension',
      userAgent,
      ipAddress
    });

    if (sessionResult.deviceLimitReached && user.role !== 'admin') {
      logAudit({
        action: 'ENTITLEMENT_REJECTED',
        actorEmail: user.email,
        actorRole: user.role,
        targetUserId: user.id,
        deviceId: resolvedDeviceId,
        ipAddress,
        details: `Login blocked: Max device limit reached (${sessionResult.activeDevicesCount}/${sessionResult.maxDevices})`
      });
      return res.status(403).json({
        success: false,
        status: 'device_limit_reached',
        message: `Active device limit (${sessionResult.maxDevices}) reached for this account. Please manage your sessions or contact an administrator.`,
        activeDevices: sessionResult.activeDevicesCount,
        maxDevices: sessionResult.maxDevices
      });
    }

    // Update user last login
    user.lastLoginAt = now;
    user.lastLoginIp = ipAddress;

    // Issue JWT token
    const token = jwt.sign(
      { 
        id: user.id, 
        email: user.email, 
        role: user.role,
        deviceId: resolvedDeviceId,
        sessionId: sessionResult.session?.sessionId
      }, 
      JWT_SECRET, 
      { expiresIn: '30d' }
    );

    logAudit({
      action: 'LOGIN_SUCCESS',
      actorEmail: user.email,
      actorRole: user.role,
      targetUserId: user.id,
      deviceId: resolvedDeviceId,
      ipAddress,
      details: `Successful login from ${ipAddress}`
    });

    return res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status,
        expiresAt: user.expiresAt,
        maxDevices: user.maxDevices
      },
      sessionId: sessionResult.session?.sessionId,
      deviceId: resolvedDeviceId,
      isExpired: false
    });
  } catch (error: any) {
    console.error('Login processing error:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'Server error during authentication' 
    });
  }
});

/**
 * POST /api/auth/verify
 * Lightweight entitlement verification & heartbeat called by background worker
 */
router.post('/auth/verify', verifyLimiter, async (req, res) => {
  const { token, deviceId } = req.body || {};

  if (!token) {
    return res.status(401).json({ 
      valid: false, 
      status: 'invalid', 
      message: 'Authentication token required' 
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { id: string; email: string; role: 'admin' | 'user' };
    const entitlement = verifyEntitlement(decoded.id, deviceId);

    return res.json(entitlement);
  } catch (err) {
    return res.status(401).json({ 
      valid: false, 
      status: 'invalid', 
      message: 'Session token is invalid or expired. Please sign in again.' 
    });
  }
});

/**
 * POST /api/auth/logout
 * Client sign out and session revocation
 */
router.post('/auth/logout', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { sessionId, deviceId } = req.body || {};
  const user = req.user!;

  if (sessionId) {
    revokeSession(sessionId, user.email, user.role);
  } else if (deviceId) {
    const sessions = listSessionsForUser(user.id);
    const session = sessions.find(s => s.deviceId === deviceId);
    if (session) {
      revokeSession(session.sessionId, user.email, user.role);
    }
  }

  return res.json({ success: true, message: 'Logged out successfully' });
});

// ----------------------------------------------------
// Administrative Endpoints (Protected with RBAC)
// ----------------------------------------------------

/**
 * POST /api/admin/login
 * Admin portal direct sign in
 */
router.post('/admin/login', authLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  const ipAddress = getClientIp(req);

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  const user = getUserByEmail(email);
  if (!user || user.role !== 'admin') {
    logAudit({
      action: 'LOGIN_FAILED',
      actorEmail: email.trim().toLowerCase(),
      actorRole: 'admin',
      ipAddress,
      details: 'Unauthorized administrative login attempt'
    });
    return res.status(401).json({ message: 'Invalid administrator credentials' });
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    logAudit({
      action: 'LOGIN_FAILED',
      actorEmail: user.email,
      actorRole: 'admin',
      ipAddress,
      details: 'Incorrect password on admin login attempt'
    });
    return res.status(401).json({ message: 'Invalid administrator credentials' });
  }

  user.lastLoginAt = Date.now();
  user.lastLoginIp = ipAddress;

  const token = jwt.sign(
    { id: user.id, email: user.email, role: 'admin' }, 
    JWT_SECRET, 
    { expiresIn: '24h' }
  );

  logAudit({
    action: 'LOGIN_SUCCESS',
    actorEmail: user.email,
    actorRole: 'admin',
    ipAddress,
    details: 'Administrator logged into dashboard'
  });

  return res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role
    }
  });
});

/**
 * GET /api/admin/stats
 * Overview KPI metrics
 */
router.get('/admin/stats', requireAdmin, (req, res) => {
  const users = listUsers();
  const activeSessions = listAllActiveSessions();

  const totalUsers = users.length;
  const activeUsers = users.filter(u => u.status === 'active' && !u.isExpired).length;
  const expiredUsers = users.filter(u => u.isExpired).length;
  const suspendedUsers = users.filter(u => u.status === 'suspended').length;
  const totalActiveDevices = activeSessions.length;

  res.json({
    totalUsers,
    activeUsers,
    expiredUsers,
    suspendedUsers,
    totalActiveDevices,
    serverUptime: process.uptime()
  });
});

/**
 * GET /api/admin/users
 * List all users with active sessions and duration details
 */
router.get('/admin/users', requireAdmin, (req, res) => {
  const users = listUsers();
  res.json(users);
});

/**
 * POST /api/admin/users
 * Manually provision a new user credential
 */
router.post('/admin/users', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const { email, password, name, durationValue, durationUnit, maxDevices, notes } = req.body || {};
  const admin = req.user!;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }

  try {
    const newUser = await createUser({
      email,
      password,
      name,
      role: 'user',
      durationValue: durationValue !== undefined ? Number(durationValue) : 1,
      durationUnit: (durationUnit as DurationUnit) || 'month',
      maxDevices: maxDevices !== undefined ? Number(maxDevices) : 2,
      notes,
      actorEmail: admin.email,
      actorRole: admin.role
    });

    return res.status(201).json(newUser);
  } catch (err: any) {
    return res.status(400).json({ message: err.message || 'Failed to create user' });
  }
});

/**
 * PUT /api/admin/users/:id
 * Edit user validity parameters (duration, expiry, max devices, status, notes)
 */
router.put('/admin/users/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const { name, status, expiresAt, durationValue, durationUnit, maxDevices, notes } = req.body || {};
  const admin = req.user!;

  try {
    let resolvedExpiresAt = expiresAt;
    if (durationValue && durationUnit) {
      resolvedExpiresAt = calculateExpiration(Number(durationValue), durationUnit as DurationUnit);
    }

    const updated = await updateUser(
      id,
      {
        name,
        status,
        expiresAt: resolvedExpiresAt,
        durationValue: durationValue !== undefined ? Number(durationValue) : undefined,
        durationUnit: durationUnit as DurationUnit,
        maxDevices: maxDevices !== undefined ? Number(maxDevices) : undefined,
        notes
      },
      admin.email,
      admin.role
    );

    return res.json(updated);
  } catch (err: any) {
    return res.status(400).json({ message: err.message || 'Failed to update user' });
  }
});

/**
 * POST /api/admin/users/:id/reset-password
 * Reset / set a user's password
 */
router.post('/admin/users/:id/reset-password', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const { newPassword } = req.body || {};
  const admin = req.user!;

  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }

  try {
    await resetUserPassword(id, newPassword, admin.email, admin.role);
    return res.json({ success: true, message: 'Password reset successfully' });
  } catch (err: any) {
    return res.status(400).json({ message: err.message || 'Failed to reset password' });
  }
});

/**
 * DELETE /api/admin/users/:id
 * Delete user account and purge sessions
 */
router.delete('/admin/users/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const admin = req.user!;

  try {
    deleteUser(id, admin.email, admin.role);
    return res.json({ success: true, message: 'User deleted successfully' });
  } catch (err: any) {
    return res.status(400).json({ message: err.message || 'Failed to delete user' });
  }
});

/**
 * GET /api/admin/users/:id/sessions
 * List active sessions for a specific user
 */
router.get('/admin/users/:id/sessions', requireAdmin, (req, res) => {
  const id = String(req.params.id);
  const sessions = listSessionsForUser(id);
  res.json(sessions);
});

/**
 * GET /api/admin/sessions
 * List all active sessions across all users
 */
router.get('/admin/sessions', requireAdmin, (req, res) => {
  const sessions = listAllActiveSessions();
  res.json(sessions);
});

/**
 * DELETE /api/admin/sessions/:sessionId
 * Revoke an individual device session in real time
 */
router.delete('/admin/sessions/:sessionId', requireAdmin, (req: AuthenticatedRequest, res) => {
  const sessionId = String(req.params.sessionId);
  const admin = req.user!;

  revokeSession(sessionId, admin.email, admin.role);
  res.json({ success: true, message: 'Session revoked successfully' });
});

/**
 * DELETE /api/admin/users/:id/sessions
 * Revoke all active sessions for a user
 */
router.delete('/admin/users/:id/sessions', requireAdmin, (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const admin = req.user!;

  revokeAllUserSessions(id, admin.email, admin.role);
  res.json({ success: true, message: 'All active sessions revoked for user' });
});

/**
 * GET /api/admin/audit-logs
 * Fetch audit logs with filtering
 */
router.get('/admin/audit-logs', requireAdmin, (req, res) => {
  const { email, action, limit } = req.query;
  const logs = getAuditLogs({
    email: email ? String(email) : undefined,
    action: action ? String(action) : undefined,
    limit: limit ? Number(limit) : 200
  });
  res.json(logs);
});

/**
 * POST /api/admin/change-password
 * Admin changes own password
 */
router.post('/admin/change-password', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const { newPassword } = req.body || {};
  const admin = req.user!;

  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ message: 'New password must be at least 6 characters' });
  }

  try {
    await resetUserPassword(admin.id, newPassword, admin.email, admin.role);
    return res.json({ success: true, message: 'Administrator password updated successfully' });
  } catch (err: any) {
    return res.status(400).json({ message: err.message || 'Failed to update password' });
  }
});

export default router;
