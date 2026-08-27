import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { 
  User, 
  DeviceSession, 
  AuditLog, 
  UserSummary, 
  AuditAction, 
  DurationUnit,
  EntitlementResponse 
} from '../types';

interface DatabaseSchema {
  users: Record<string, User>;
  sessions: Record<string, DeviceSession>;
  auditLogs: AuditLog[];
}

const IS_VERCEL = Boolean(process.env.VERCEL) || Boolean(process.env.VERCEL_ENV) || Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);
const DATA_DIR = process.env.STORAGE_DIR || (IS_VERCEL ? path.join('/tmp', 'zerocredit_data') : path.join(process.cwd(), 'data'));
const DB_FILE = process.env.STORAGE_FILE_PATH || path.join(DATA_DIR, 'database.json');

// In-memory active state
let db: DatabaseSchema = {
  users: {},
  sessions: {},
  auditLogs: []
};

// Ensure data directory exists
function ensureDataDir() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  } catch (err) {
    console.warn('Storage directory initialization warning (using memory state if read-only):', err);
  }
}

// Save DB state to disk
function persistDatabase() {
  try {
    ensureDataDir();
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Persistence warning (non-fatal):', err);
  }
}

// Load DB state from disk
function loadDatabase() {
  try {
    ensureDataDir();
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      if (raw.trim()) {
        const parsed = JSON.parse(raw);
        db = {
          users: parsed.users || {},
          sessions: parsed.sessions || {},
          auditLogs: parsed.auditLogs || []
        };
      }
    }
  } catch (err) {
    console.warn('Failed to load database from disk, initializing fresh in-memory state:', err);
  }
}

// Calculate timestamp addition from duration units
export function calculateExpiration(durationValue: number, durationUnit: DurationUnit): number | null {
  if (durationUnit === 'lifetime') {
    return null;
  }
  const now = Date.now();
  const value = Math.max(1, Number(durationValue) || 1);
  const multipliers: Record<string, number> = {
    minute: 60 * 1000,
    hour: 60 * 60 * 1000,
    day: 24 * 60 * 60 * 1000,
    month: 30 * 24 * 60 * 60 * 1000,
    year: 365 * 24 * 60 * 60 * 1000
  };
  const addMs = value * (multipliers[durationUnit] || multipliers.month);
  return now + addMs;
}

// Initialize database with default Admin user
export async function initializeStorage() {
  loadDatabase();

  const adminEmail = (process.env.ADMIN_EMAIL || 'faisalahmed1928@gmail.com').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || '19281928';
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(adminPassword, salt);

  // Find existing admin or user with this email
  const existingUser = Object.values(db.users).find(u => u.email.toLowerCase() === adminEmail.toLowerCase());

  if (existingUser) {
    existingUser.role = 'admin';
    existingUser.status = 'active';
    existingUser.passwordHash = passwordHash;
    existingUser.expiresAt = null;
    existingUser.durationUnit = 'lifetime';
    existingUser.updatedAt = Date.now();
  } else {
    const defaultAdmin: User = {
      id: crypto.randomUUID(),
      email: adminEmail,
      passwordHash,
      name: 'System Administrator',
      role: 'admin',
      status: 'active',
      createdAt: Date.now(),
      expiresAt: null, // Lifetime admin
      durationUnit: 'lifetime',
      maxDevices: 10,
      notes: 'Master administrator account',
      updatedAt: Date.now()
    };

    db.users[defaultAdmin.id] = defaultAdmin;

    // Create a demo provisioned user as well if no users exist
    const hasDemo = Object.values(db.users).some(u => u.role === 'user');
    if (!hasDemo) {
      const demoUserPassword = 'user12345';
      const demoHash = await bcrypt.hash(demoUserPassword, salt);
      const demoUser: User = {
        id: crypto.randomUUID(),
        email: 'pro_developer@zerocredit.io',
        passwordHash: demoHash,
        name: 'Dev Pro User',
        role: 'user',
        status: 'active',
        createdAt: Date.now(),
        expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000, // 30 days
        durationValue: 1,
        durationUnit: 'month',
        maxDevices: 3,
        notes: 'Initial provisioned subscriber',
        updatedAt: Date.now()
      };
      db.users[demoUser.id] = demoUser;
    }

    addAuditLogInternal({
      action: 'USER_PROVISIONED',
      actorEmail: 'system@internal',
      actorRole: 'admin',
      targetUserId: defaultAdmin.id,
      targetUserEmail: defaultAdmin.email,
      details: 'System initialized default administrative credentials'
    });
  }

  persistDatabase();
}

// Internal audit logging
function addAuditLogInternal(entry: Omit<AuditLog, 'id' | 'timestamp'>) {
  const log: AuditLog = {
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    ...entry
  };
  db.auditLogs.unshift(log);
  // Keep max 2000 logs in storage
  if (db.auditLogs.length > 2000) {
    db.auditLogs = db.auditLogs.slice(0, 2000);
  }
}

export function logAudit(entry: Omit<AuditLog, 'id' | 'timestamp'>) {
  addAuditLogInternal(entry);
  persistDatabase();
}

export function getAuditLogs(filter?: { email?: string; action?: string; limit?: number }): AuditLog[] {
  let logs = [...db.auditLogs];
  if (filter?.email) {
    const q = filter.email.toLowerCase();
    logs = logs.filter(l => 
      l.actorEmail.toLowerCase().includes(q) || 
      (l.targetUserEmail && l.targetUserEmail.toLowerCase().includes(q))
    );
  }
  if (filter?.action) {
    logs = logs.filter(l => l.action === filter.action);
  }
  if (filter?.limit) {
    logs = logs.slice(0, filter.limit);
  }
  return logs;
}

// User CRUD
export async function createUser(data: {
  email: string;
  password: string;
  name?: string;
  role?: 'admin' | 'user';
  durationValue?: number;
  durationUnit?: DurationUnit;
  maxDevices?: number;
  notes?: string;
  actorEmail: string;
  actorRole: 'admin' | 'user';
}): Promise<User> {
  const normalizedEmail = data.email.trim().toLowerCase();
  
  // Check duplicate email
  const existing = Object.values(db.users).find(u => u.email.toLowerCase() === normalizedEmail);
  if (existing) {
    throw new Error(`A user with email "${data.email}" already exists.`);
  }

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(data.password, salt);

  const durationUnit = data.durationUnit || 'month';
  const durationValue = data.durationValue || 1;
  const expiresAt = calculateExpiration(durationValue, durationUnit);

  const newUser: User = {
    id: crypto.randomUUID(),
    email: normalizedEmail,
    passwordHash,
    name: data.name ? data.name.trim() : undefined,
    role: data.role || 'user',
    status: 'active',
    createdAt: Date.now(),
    expiresAt,
    durationValue,
    durationUnit,
    maxDevices: Math.max(1, Number(data.maxDevices) || 2),
    notes: data.notes ? data.notes.trim() : undefined,
    updatedAt: Date.now()
  };

  db.users[newUser.id] = newUser;

  logAudit({
    action: 'USER_PROVISIONED',
    actorEmail: data.actorEmail,
    actorRole: data.actorRole,
    targetUserId: newUser.id,
    targetUserEmail: newUser.email,
    details: `Provisioned account with ${durationUnit === 'lifetime' ? 'Lifetime validity' : `${durationValue} ${durationUnit}(s)`} and ${newUser.maxDevices} max device(s)`
  });

  persistDatabase();
  return newUser;
}

export function listUsers(): UserSummary[] {
  const now = Date.now();
  return Object.values(db.users).map(user => {
    const isExpired = user.expiresAt !== null && now > user.expiresAt;
    const userSessions = Object.values(db.sessions).filter(
      s => s.userId === user.id && !s.revoked
    );

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: isExpired ? 'expired' : user.status,
      createdAt: user.createdAt,
      expiresAt: user.expiresAt,
      durationValue: user.durationValue,
      durationUnit: user.durationUnit,
      maxDevices: user.maxDevices,
      notes: user.notes,
      updatedAt: user.updatedAt,
      lastLoginAt: user.lastLoginAt,
      lastLoginIp: user.lastLoginIp,
      activeSessionCount: userSessions.length,
      activeSessions: userSessions,
      isExpired
    };
  });
}

export function getUserById(id: string): User | null {
  return db.users[id] || null;
}

export function getUserByEmail(email: string): User | null {
  const normalized = email.trim().toLowerCase();
  return Object.values(db.users).find(u => u.email.toLowerCase() === normalized) || null;
}

export async function updateUser(
  id: string, 
  updates: Partial<Pick<User, 'name' | 'status' | 'expiresAt' | 'durationValue' | 'durationUnit' | 'maxDevices' | 'notes'>>,
  actorEmail: string,
  actorRole: 'admin' | 'user'
): Promise<User> {
  const user = db.users[id];
  if (!user) {
    throw new Error('User not found');
  }

  const oldStatus = user.status;
  const oldExpiresAt = user.expiresAt;

  if (updates.name !== undefined) user.name = updates.name.trim();
  if (updates.status !== undefined) user.status = updates.status;
  if (updates.expiresAt !== undefined) user.expiresAt = updates.expiresAt;
  if (updates.durationValue !== undefined) user.durationValue = updates.durationValue;
  if (updates.durationUnit !== undefined) user.durationUnit = updates.durationUnit;
  if (updates.maxDevices !== undefined) user.maxDevices = Math.max(1, Number(updates.maxDevices) || 1);
  if (updates.notes !== undefined) user.notes = updates.notes;

  user.updatedAt = Date.now();

  let action: AuditAction = 'USER_UPDATED';
  if (oldStatus !== user.status) {
    action = user.status === 'suspended' ? 'USER_SUSPENDED' : 'USER_ACTIVATED';
  }

  logAudit({
    action,
    actorEmail,
    actorRole,
    targetUserId: user.id,
    targetUserEmail: user.email,
    details: `Updated parameters: status=${user.status}, maxDevices=${user.maxDevices}, expiresAt=${user.expiresAt ? new Date(user.expiresAt).toISOString() : 'Lifetime'}`
  });

  persistDatabase();
  return user;
}

export async function resetUserPassword(
  id: string, 
  newPassword: string,
  actorEmail: string,
  actorRole: 'admin' | 'user'
): Promise<void> {
  const user = db.users[id];
  if (!user) throw new Error('User not found');

  if (!newPassword || newPassword.length < 6) {
    throw new Error('Password must be at least 6 characters');
  }

  const salt = await bcrypt.genSalt(10);
  user.passwordHash = await bcrypt.hash(newPassword, salt);
  user.updatedAt = Date.now();

  logAudit({
    action: user.role === 'admin' ? 'ADMIN_PASSWORD_CHANGED' : 'PASSWORD_RESET',
    actorEmail,
    actorRole,
    targetUserId: user.id,
    targetUserEmail: user.email,
    details: `Password reset/updated by ${actorEmail}`
  });

  persistDatabase();
}

export function deleteUser(id: string, actorEmail: string, actorRole: 'admin' | 'user'): void {
  const user = db.users[id];
  if (!user) throw new Error('User not found');

  // Prevent deleting the last admin
  if (user.role === 'admin') {
    const adminCount = Object.values(db.users).filter(u => u.role === 'admin').length;
    if (adminCount <= 1) {
      throw new Error('Cannot delete the sole administrative account');
    }
  }

  const userEmail = user.email;

  // Revoke all sessions for this user
  Object.values(db.sessions).forEach(s => {
    if (s.userId === id) {
      delete db.sessions[s.sessionId];
    }
  });

  delete db.users[id];

  logAudit({
    action: 'USER_DELETED',
    actorEmail,
    actorRole,
    targetUserId: id,
    targetUserEmail: userEmail,
    details: `User account deleted along with all device sessions`
  });

  persistDatabase();
}

// Session Management
export function createOrUpdateSession(params: {
  userId: string;
  deviceId: string;
  deviceName?: string;
  userAgent?: string;
  ipAddress?: string;
}): { session: DeviceSession; deviceLimitReached: boolean; activeDevicesCount: number; maxDevices: number } {
  const user = db.users[params.userId];
  if (!user) throw new Error('User not found');

  const now = Date.now();

  // Find all currently active sessions for this user
  const activeSessions = Object.values(db.sessions).filter(
    s => s.userId === params.userId && !s.revoked
  );

  // Check if this specific device already has an active session
  const existingDeviceSession = activeSessions.find(s => s.deviceId === params.deviceId);

  if (existingDeviceSession) {
    // Update existing device session timestamp
    existingDeviceSession.lastActiveAt = now;
    if (params.deviceName) existingDeviceSession.deviceName = params.deviceName;
    if (params.userAgent) existingDeviceSession.userAgent = params.userAgent;
    if (params.ipAddress) existingDeviceSession.ipAddress = params.ipAddress;
    
    persistDatabase();
    return {
      session: existingDeviceSession,
      deviceLimitReached: false,
      activeDevicesCount: activeSessions.length,
      maxDevices: user.maxDevices
    };
  }

  // If this is a new device, check if device limit is reached
  if (activeSessions.length >= user.maxDevices) {
    return {
      session: null as any,
      deviceLimitReached: true,
      activeDevicesCount: activeSessions.length,
      maxDevices: user.maxDevices
    };
  }

  // Create new session
  const newSession: DeviceSession = {
    sessionId: crypto.randomUUID(),
    userId: user.id,
    deviceId: params.deviceId,
    deviceName: params.deviceName || 'Web / Browser Extension',
    userAgent: params.userAgent,
    ipAddress: params.ipAddress,
    createdAt: now,
    lastActiveAt: now,
    revoked: false
  };

  db.sessions[newSession.sessionId] = newSession;

  logAudit({
    action: 'SESSION_CREATED',
    actorEmail: user.email,
    actorRole: user.role,
    targetUserId: user.id,
    targetUserEmail: user.email,
    deviceId: params.deviceId,
    ipAddress: params.ipAddress,
    details: `Device connected: ${newSession.deviceName} (Device ID: ${params.deviceId})`
  });

  persistDatabase();

  return {
    session: newSession,
    deviceLimitReached: false,
    activeDevicesCount: activeSessions.length + 1,
    maxDevices: user.maxDevices
  };
}

export function revokeSession(sessionId: string, actorEmail: string, actorRole: 'admin' | 'user'): void {
  const session = db.sessions[sessionId];
  if (!session) return;

  session.revoked = true;
  const user = db.users[session.userId];

  logAudit({
    action: 'SESSION_REVOKED',
    actorEmail,
    actorRole,
    targetUserId: session.userId,
    targetUserEmail: user?.email,
    deviceId: session.deviceId,
    details: `Session revoked for device ID ${session.deviceId}`
  });

  persistDatabase();
}

export function revokeAllUserSessions(userId: string, actorEmail: string, actorRole: 'admin' | 'user'): void {
  const user = db.users[userId];
  let revokedCount = 0;

  Object.values(db.sessions).forEach(s => {
    if (s.userId === userId && !s.revoked) {
      s.revoked = true;
      revokedCount++;
    }
  });

  logAudit({
    action: 'ALL_SESSIONS_REVOKED',
    actorEmail,
    actorRole,
    targetUserId: userId,
    targetUserEmail: user?.email,
    details: `Revoked all ${revokedCount} active sessions for user ${user?.email}`
  });

  persistDatabase();
}

export function listSessionsForUser(userId: string): DeviceSession[] {
  return Object.values(db.sessions).filter(s => s.userId === userId && !s.revoked);
}

export function listAllActiveSessions(): (DeviceSession & { userEmail: string; userName?: string })[] {
  return Object.values(db.sessions)
    .filter(s => !s.revoked)
    .map(session => {
      const user = db.users[session.userId];
      return {
        ...session,
        userEmail: user ? user.email : 'Unknown User',
        userName: user?.name
      };
    })
    .sort((a, b) => b.lastActiveAt - a.lastActiveAt);
}

// Entitlement verification helper
export function verifyEntitlement(userId: string, deviceId?: string): EntitlementResponse {
  const user = db.users[userId];
  if (!user) {
    return {
      valid: false,
      status: 'invalid',
      message: 'Account not found or deleted',
      expiresAt: null
    };
  }

  if (user.status === 'suspended') {
    return {
      valid: false,
      status: 'suspended',
      message: 'Account has been temporarily suspended by administrator',
      expiresAt: user.expiresAt,
      user: { email: user.email, name: user.name }
    };
  }

  const now = Date.now();
  if (user.expiresAt !== null && now > user.expiresAt) {
    return {
      valid: false,
      status: 'expired',
      message: `Account validity expired on ${new Date(user.expiresAt).toLocaleDateString()}`,
      expiresAt: user.expiresAt,
      user: { email: user.email, name: user.name }
    };
  }

  // If deviceId provided, verify session is active and not revoked
  if (deviceId) {
    const activeSessions = Object.values(db.sessions).filter(
      s => s.userId === userId && !s.revoked
    );
    const session = activeSessions.find(s => s.deviceId === deviceId);
    
    if (!session) {
      return {
        valid: false,
        status: 'session_revoked',
        message: 'Device session has been revoked or expired. Please log in again.',
        expiresAt: user.expiresAt,
        user: { email: user.email, name: user.name },
        activeDevices: activeSessions.length,
        maxDevices: user.maxDevices
      };
    }

    // Touch lastActiveAt
    session.lastActiveAt = now;
  }

  const activeSessions = Object.values(db.sessions).filter(
    s => s.userId === userId && !s.revoked
  );

  return {
    valid: true,
    status: 'active',
    message: 'Access granted',
    expiresAt: user.expiresAt,
    user: { email: user.email, name: user.name },
    activeDevices: activeSessions.length,
    maxDevices: user.maxDevices
  };
}
