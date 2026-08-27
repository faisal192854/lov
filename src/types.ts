export type UserRole = 'admin' | 'user';

export type AccountStatus = 'active' | 'suspended' | 'expired';

export type DurationUnit = 'minute' | 'hour' | 'day' | 'month' | 'year' | 'lifetime';

export interface DeviceSession {
  sessionId: string;
  userId: string;
  deviceId: string;
  deviceName?: string;
  userAgent?: string;
  ipAddress?: string;
  createdAt: number;
  lastActiveAt: number;
  revoked: boolean;
}

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  name?: string;
  role: UserRole;
  status: AccountStatus;
  createdAt: number;
  expiresAt: number | null; // null means lifetime
  durationValue?: number;
  durationUnit?: DurationUnit;
  maxDevices: number;
  notes?: string;
  updatedAt: number;
  lastLoginAt?: number;
  lastLoginIp?: string;
}

export interface UserSummary {
  id: string;
  email: string;
  name?: string;
  role: UserRole;
  status: AccountStatus;
  createdAt: number;
  expiresAt: number | null;
  durationValue?: number;
  durationUnit?: DurationUnit;
  maxDevices: number;
  notes?: string;
  updatedAt: number;
  lastLoginAt?: number;
  lastLoginIp?: string;
  activeSessionCount: number;
  activeSessions: DeviceSession[];
  isExpired: boolean;
}

export type AuditAction = 
  | 'USER_PROVISIONED'
  | 'USER_UPDATED'
  | 'USER_DELETED'
  | 'USER_SUSPENDED'
  | 'USER_ACTIVATED'
  | 'PASSWORD_RESET'
  | 'ADMIN_PASSWORD_CHANGED'
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'SESSION_CREATED'
  | 'SESSION_REVOKED'
  | 'ALL_SESSIONS_REVOKED'
  | 'ENTITLEMENT_VERIFIED'
  | 'ENTITLEMENT_REJECTED';

export interface AuditLog {
  id: string;
  timestamp: number;
  action: AuditAction;
  actorEmail: string;
  actorRole: UserRole;
  targetUserId?: string;
  targetUserEmail?: string;
  deviceId?: string;
  ipAddress?: string;
  details?: string;
  metadata?: Record<string, any>;
}

export interface AuthResponse {
  token: string;
  user: {
    id: string;
    email: string;
    name?: string;
    role: UserRole;
    status: AccountStatus;
    expiresAt: number | null;
    maxDevices: number;
  };
  sessionId: string;
  deviceId: string;
  isExpired: boolean;
}

export interface EntitlementResponse {
  valid: boolean;
  status: 'active' | 'expired' | 'suspended' | 'device_limit_reached' | 'session_revoked' | 'invalid';
  message?: string;
  expiresAt: number | null;
  user?: {
    email: string;
    name?: string;
  };
  activeDevices?: number;
  maxDevices?: number;
}
