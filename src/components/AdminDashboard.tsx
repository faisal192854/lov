import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Shield, 
  UserPlus, 
  Trash2, 
  LogOut, 
  Clock, 
  Loader2, 
  Key, 
  Smartphone, 
  FileText, 
  Settings, 
  RefreshCw, 
  Search, 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  Lock, 
  Edit3, 
  Power, 
  UserCheck, 
  UserX,
  ExternalLink,
  ChevronDown,
  Monitor,
  Activity,
  Calendar,
  Layers
} from 'lucide-react';
import type { UserSummary, DeviceSession, AuditLog, DurationUnit } from '../types';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<'users' | 'sessions' | 'audit' | 'settings'>('users');
  
  // Data state
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [sessions, setSessions] = useState<(DeviceSession & { userEmail: string; userName?: string })[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'expired' | 'suspended'>('all');
  const [auditActionFilter, setAuditActionFilter] = useState<string>('all');

  // Provisioning Modal State
  const [showProvisionModal, setShowProvisionModal] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newName, setNewName] = useState('');
  const [newDurationValue, setNewDurationValue] = useState('1');
  const [newDurationUnit, setNewDurationUnit] = useState<DurationUnit>('month');
  const [newMaxDevices, setNewMaxDevices] = useState('2');
  const [newNotes, setNewNotes] = useState('');
  const [provisioning, setProvisioning] = useState(false);
  const [provisionError, setProvisionError] = useState('');

  // Edit User Modal State
  const [editingUser, setEditingUser] = useState<UserSummary | null>(null);
  const [editDurationValue, setEditDurationValue] = useState('1');
  const [editDurationUnit, setEditDurationUnit] = useState<DurationUnit>('month');
  const [editMaxDevices, setEditMaxDevices] = useState('2');
  const [editStatus, setEditStatus] = useState<'active' | 'suspended'>('active');
  const [editNotes, setEditNotes] = useState('');
  const [updatingUser, setUpdatingUser] = useState(false);

  // Reset Password Modal State
  const [resettingUser, setResettingUser] = useState<UserSummary | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [resettingPassword, setResettingPassword] = useState(false);

  // Admin Change Password State
  const [adminNewPassword, setAdminNewPassword] = useState('');
  const [adminPasswordSuccess, setAdminPasswordSuccess] = useState('');
  const [adminPasswordError, setAdminPasswordError] = useState('');
  const [changingAdminPassword, setChangingAdminPassword] = useState(false);

  // User Sessions View State
  const [viewingUserSessions, setViewingUserSessions] = useState<UserSummary | null>(null);

  // Custom Confirmation Modals State (replaces iframe-blocked window.confirm)
  const [userToDelete, setUserToDelete] = useState<{ id: string; email: string; name?: string } | null>(null);
  const [deletingUser, setDeletingUser] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const [userToRevokeSessions, setUserToRevokeSessions] = useState<{ id: string; email: string } | null>(null);
  const [revokingSessions, setRevokingSessions] = useState(false);

  // Action toast notification
  const [actionToast, setActionToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setActionToast({ type, message });
    setTimeout(() => {
      setActionToast(prev => (prev?.message === message ? null : prev));
    }, 4000);
  };

  const navigate = useNavigate();
  const token = localStorage.getItem('adminToken');

  useEffect(() => {
    if (!token) {
      navigate('/admin');
      return;
    }
    loadAllData();
  }, [token, navigate]);

  const loadAllData = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        fetchUsers(),
        fetchSessions(),
        fetchAuditLogs()
      ]);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchUsers = async () => {
    const res = await fetch('/api/admin/users', {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.status === 401 || res.status === 403) {
      localStorage.removeItem('adminToken');
      navigate('/admin');
      return;
    }
    if (res.ok) {
      const data = await res.json();
      setUsers(data);
    }
  };

  const fetchSessions = async () => {
    const res = await fetch('/api/admin/sessions', {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.ok) {
      const data = await res.json();
      setSessions(data);
    }
  };

  const fetchAuditLogs = async () => {
    const res = await fetch('/api/admin/audit-logs', {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.ok) {
      const data = await res.json();
      setAuditLogs(data);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    navigate('/admin');
  };

  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
    let pwd = '';
    for (let i = 0; i < 12; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pwd;
  };

  const handleProvisionUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setProvisioning(true);
    setProvisionError('');

    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          email: newEmail.trim(),
          password: newPassword,
          name: newName.trim() || undefined,
          durationValue: Number(newDurationValue) || 1,
          durationUnit: newDurationUnit,
          maxDevices: Number(newMaxDevices) || 2,
          notes: newNotes.trim() || undefined
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setProvisionError(data.message || 'Failed to provision user');
        return;
      }

      // Reset form & reload
      setShowProvisionModal(false);
      setNewEmail('');
      setNewPassword('');
      setNewName('');
      setNewNotes('');
      await loadAllData();
    } catch (err: any) {
      setProvisionError(err.message || 'Error communicating with server');
    } finally {
      setProvisioning(false);
    }
  };

  const handleOpenEdit = (user: UserSummary) => {
    setEditingUser(user);
    setEditDurationValue(String(user.durationValue || 1));
    setEditDurationUnit(user.durationUnit || 'month');
    setEditMaxDevices(String(user.maxDevices || 2));
    setEditStatus(user.status === 'suspended' ? 'suspended' : 'active');
    setEditNotes(user.notes || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setUpdatingUser(true);

    try {
      const res = await fetch(`/api/admin/users/${editingUser.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          status: editStatus,
          durationValue: editDurationUnit === 'lifetime' ? undefined : Number(editDurationValue),
          durationUnit: editDurationUnit,
          maxDevices: Number(editMaxDevices),
          notes: editNotes
        })
      });

      if (res.ok) {
        setEditingUser(null);
        await loadAllData();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUpdatingUser(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resettingUser || !resetPasswordValue) return;
    setResettingPassword(true);

    try {
      const res = await fetch(`/api/admin/users/${resettingUser.id}/reset-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ newPassword: resetPasswordValue })
      });

      const data = await res.json();
      if (res.ok) {
        setResettingUser(null);
        setResetPasswordValue('');
        showToast('Password reset successfully', 'success');
        await fetchAuditLogs();
      } else {
        showToast(data.message || 'Failed to reset password', 'error');
      }
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Error resetting password', 'error');
    } finally {
      setResettingPassword(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!userToDelete) return;
    setDeletingUser(true);
    setDeleteError('');

    try {
      const res = await fetch(`/api/admin/users/${userToDelete.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        const deletedEmail = userToDelete.email;
        setUserToDelete(null);
        showToast(`User "${deletedEmail}" deleted permanently`, 'success');
        await loadAllData();
      } else {
        setDeleteError(data.message || 'Failed to delete user');
      }
    } catch (err: any) {
      console.error(err);
      setDeleteError(err.message || 'Network error while deleting user');
    } finally {
      setDeletingUser(false);
    }
  };

  const handleRevokeSession = async (sessionId: string, deviceId?: string) => {
    try {
      const res = await fetch(`/api/admin/sessions/${sessionId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`Device session ${deviceId ? `(${deviceId})` : ''} revoked successfully`, 'success');
        await loadAllData();
      } else {
        showToast(data.message || 'Failed to revoke session', 'error');
      }
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Network error while revoking session', 'error');
    }
  };

  const handleConfirmRevokeAllUserSessions = async () => {
    if (!userToRevokeSessions) return;
    setRevokingSessions(true);

    try {
      const res = await fetch(`/api/admin/users/${userToRevokeSessions.id}/sessions`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        const targetEmail = userToRevokeSessions.email;
        setUserToRevokeSessions(null);
        showToast(`All active sessions revoked for ${targetEmail}`, 'success');
        await loadAllData();
      } else {
        showToast(data.message || 'Failed to revoke sessions', 'error');
      }
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Network error revoking sessions', 'error');
    } finally {
      setRevokingSessions(false);
    }
  };

  const handleAdminChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangingAdminPassword(true);
    setAdminPasswordSuccess('');
    setAdminPasswordError('');

    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ newPassword: adminNewPassword })
      });

      const data = await res.json();
      if (res.ok) {
        setAdminPasswordSuccess('Master password updated successfully.');
        setAdminNewPassword('');
      } else {
        setAdminPasswordError(data.message || 'Failed to update password');
      }
    } catch (err) {
      setAdminPasswordError('Network error');
    } finally {
      setChangingAdminPassword(false);
    }
  };

  // Filtered lists
  const filteredUsers = users.filter(user => {
    const matchesSearch = 
      user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (user.name && user.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (user.notes && user.notes.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;
    if (statusFilter === 'all') return true;
    if (statusFilter === 'active') return user.status === 'active' && !user.isExpired;
    if (statusFilter === 'expired') return user.isExpired;
    if (statusFilter === 'suspended') return user.status === 'suspended';
    return true;
  });

  const filteredAuditLogs = auditLogs.filter(log => {
    if (auditActionFilter === 'all') return true;
    return log.action === auditActionFilter;
  });

  // Calculate Metrics
  const activeCount = users.filter(u => u.status === 'active' && !u.isExpired).length;
  const expiredCount = users.filter(u => u.isExpired).length;
  const suspendedCount = users.filter(u => u.status === 'suspended').length;
  const totalActiveDevices = sessions.length;

  if (loading) {
    return (
      <div className="min-h-screen bg-[#09090b] flex flex-col items-center justify-center text-emerald-400 gap-3">
        <Loader2 className="w-8 h-8 animate-spin" />
        <span className="text-sm font-medium text-zinc-400">Loading Management System...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 font-sans selection:bg-emerald-500/30">
      {/* Top Header */}
      <header className="border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-500/10 rounded-xl flex items-center justify-center border border-emerald-500/20">
              <Shield className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-white tracking-wide">Zero-Credit</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Admin Panel v5.0</span>
              </div>
              <p className="text-xs text-zinc-400">Centralized Credential & Session Management</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={loadAllData}
              disabled={refreshing}
              className="p-2 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800/50 transition-colors flex items-center gap-1.5 text-xs font-medium cursor-pointer"
              title="Refresh Data"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-emerald-400' : ''}`} />
              <span className="hidden sm:inline">Sync</span>
            </button>

            <button
              onClick={handleLogout}
              className="flex items-center gap-2 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white px-3.5 py-2 rounded-xl transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-zinc-400" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* KPI Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-4">
            <div className="flex items-center justify-between text-zinc-400 mb-2">
              <span className="text-xs font-medium">Total Accounts</span>
              <Layers className="w-4 h-4 text-zinc-500" />
            </div>
            <div className="text-2xl font-bold text-white">{users.length}</div>
            <div className="text-[11px] text-zinc-500 mt-1">Provisioned users</div>
          </div>

          <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-4">
            <div className="flex items-center justify-between text-zinc-400 mb-2">
              <span className="text-xs font-medium">Active Entitlements</span>
              <UserCheck className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold text-emerald-400">{activeCount}</div>
            <div className="text-[11px] text-emerald-500/70 mt-1">Ready to intercept</div>
          </div>

          <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-4">
            <div className="flex items-center justify-between text-zinc-400 mb-2">
              <span className="text-xs font-medium">Active Devices</span>
              <Smartphone className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="text-2xl font-bold text-cyan-400">{totalActiveDevices}</div>
            <div className="text-[11px] text-cyan-500/70 mt-1">Live connected clients</div>
          </div>

          <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-4">
            <div className="flex items-center justify-between text-zinc-400 mb-2">
              <span className="text-xs font-medium">Expired Validity</span>
              <Clock className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-bold text-amber-400">{expiredCount}</div>
            <div className="text-[11px] text-amber-500/70 mt-1">Action needed</div>
          </div>

          <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-4">
            <div className="flex items-center justify-between text-zinc-400 mb-2">
              <span className="text-xs font-medium">Suspended</span>
              <UserX className="w-4 h-4 text-red-400" />
            </div>
            <div className="text-2xl font-bold text-red-400">{suspendedCount}</div>
            <div className="text-[11px] text-red-500/70 mt-1">Restricted access</div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 border-b border-zinc-800 pb-4 mb-6">
          <button
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
              activeTab === 'users'
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>User Credentials & Validity</span>
            <span className="bg-zinc-800 text-zinc-400 px-1.5 py-0.2 text-[10px] rounded-full">{users.length}</span>
          </button>

          <button
            onClick={() => setActiveTab('sessions')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
              activeTab === 'sessions'
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span>Active Device Sessions</span>
            <span className="bg-zinc-800 text-zinc-400 px-1.5 py-0.2 text-[10px] rounded-full">{sessions.length}</span>
          </button>

          <button
            onClick={() => setActiveTab('audit')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
              activeTab === 'audit'
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Audit Trail</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>System & Security</span>
          </button>
        </div>

        {/* ======================================================== */}
        {/* TAB 1: USERS & VALIDITY                                  */}
        {/* ======================================================== */}
        {activeTab === 'users' && (
          <div className="space-y-6">
            {/* Filter & Action Toolbar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
              <div className="flex flex-1 items-center gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by email, name or notes..."
                    className="w-full bg-zinc-900/80 border border-zinc-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500/50"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e: any) => setStatusFilter(e.target.value)}
                  className="bg-zinc-900/80 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-300 focus:outline-none focus:border-emerald-500/50"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active Only</option>
                  <option value="expired">Expired Only</option>
                  <option value="suspended">Suspended Only</option>
                </select>
              </div>

              <button
                onClick={() => {
                  setNewPassword(generateRandomPassword());
                  setShowProvisionModal(true);
                }}
                className="flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-black px-4 py-2.5 rounded-xl font-semibold text-xs transition-colors shadow-lg shadow-emerald-500/10 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Provision User Account</span>
              </button>
            </div>

            {/* Users Table */}
            <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800/80 bg-zinc-950/40 text-zinc-400 font-medium">
                      <th className="py-3.5 px-4">User Details</th>
                      <th className="py-3.5 px-4">Entitlement Status</th>
                      <th className="py-3.5 px-4">Validity Duration</th>
                      <th className="py-3.5 px-4">Active Devices</th>
                      <th className="py-3.5 px-4">Last Activity</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/50">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-zinc-500">
                          No user accounts matched your search.
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((user) => {
                        const isExpired = user.isExpired;
                        const isSuspended = user.status === 'suspended';
                        const isActive = !isExpired && !isSuspended;

                        return (
                          <tr key={user.id} className="hover:bg-zinc-800/20 transition-colors">
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-white flex items-center gap-2">
                                <span>{user.email}</span>
                                {user.role === 'admin' && (
                                  <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20">
                                    ADMIN
                                  </span>
                                )}
                              </div>
                              {user.name && <div className="text-[11px] text-zinc-400">{user.name}</div>}
                              {user.notes && <div className="text-[10px] text-zinc-500 italic mt-0.5 truncate max-w-xs">{user.notes}</div>}
                            </td>

                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                                  isActive
                                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                    : isSuspended
                                    ? 'bg-red-500/10 text-red-400 border-red-500/20'
                                    : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                }`}
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                                {isActive ? 'Active' : isSuspended ? 'Suspended' : 'Expired'}
                              </span>
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="text-zinc-200">
                                {user.expiresAt === null ? (
                                  <span className="text-emerald-400 font-medium">Lifetime Access</span>
                                ) : (
                                  <span>{new Date(user.expiresAt).toLocaleDateString()} {new Date(user.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                )}
                              </div>
                              {user.expiresAt !== null && (
                                <div className="text-[10px] text-zinc-500">
                                  {isExpired ? 'Expired' : `${Math.ceil((user.expiresAt - Date.now()) / (1000 * 60 * 60 * 24))} days left`}
                                </div>
                              )}
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-zinc-300">
                                  {user.activeSessionCount} / {user.maxDevices}
                                </span>
                                {user.activeSessionCount > 0 && (
                                  <button
                                    onClick={() => setViewingUserSessions(user)}
                                    className="text-[10px] text-cyan-400 hover:underline cursor-pointer"
                                  >
                                    View
                                  </button>
                                )}
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-zinc-400 text-[11px]">
                              {user.lastLoginAt ? (
                                <div>
                                  <div>{new Date(user.lastLoginAt).toLocaleDateString()}</div>
                                  <div className="text-zinc-500 font-mono text-[10px]">{user.lastLoginIp || 'unknown IP'}</div>
                                </div>
                              ) : (
                                <span className="text-zinc-600">Never logged in</span>
                              )}
                            </td>

                            <td className="py-3.5 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => handleOpenEdit(user)}
                                  className="p-1.5 text-zinc-400 hover:text-emerald-400 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                                  title="Edit Validity & Settings"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  onClick={() => {
                                    setResettingUser(user);
                                    setResetPasswordValue(generateRandomPassword());
                                  }}
                                  className="p-1.5 text-zinc-400 hover:text-amber-400 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                                  title="Reset Password"
                                >
                                  <Key className="w-3.5 h-3.5" />
                                </button>

                                {user.role !== 'admin' && (
                                  <button
                                    onClick={() => {
                                      setDeleteError('');
                                      setUserToDelete({ id: user.id, email: user.email, name: user.name });
                                    }}
                                    className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                                    title="Delete Account"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: ACTIVE DEVICE SESSIONS                            */}
        {/* ======================================================== */}
        {activeTab === 'sessions' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white">Live Connected Devices</h2>
                <p className="text-xs text-zinc-400">Manage real-time extension sessions and active device allocations.</p>
              </div>
              <span className="text-xs font-mono bg-zinc-900 border border-zinc-800 px-3 py-1.5 rounded-lg text-emerald-400">
                {sessions.length} Active Sessions
              </span>
            </div>

            <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800/80 bg-zinc-950/40 text-zinc-400 font-medium">
                      <th className="py-3.5 px-4">User Account</th>
                      <th className="py-3.5 px-4">Device Details</th>
                      <th className="py-3.5 px-4">Device Fingerprint</th>
                      <th className="py-3.5 px-4">IP Address</th>
                      <th className="py-3.5 px-4">Last Activity</th>
                      <th className="py-3.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/50">
                    {sessions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-zinc-500">
                          No active device sessions connected currently.
                        </td>
                      </tr>
                    ) : (
                      sessions.map((sess) => (
                        <tr key={sess.sessionId} className="hover:bg-zinc-800/20 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-white">{sess.userEmail}</div>
                            {sess.userName && <div className="text-[11px] text-zinc-400">{sess.userName}</div>}
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2">
                              <Monitor className="w-3.5 h-3.5 text-zinc-400" />
                              <span className="text-zinc-200">{sess.deviceName || 'Browser Extension'}</span>
                            </div>
                            <div className="text-[10px] text-zinc-500 truncate max-w-xs">{sess.userAgent || 'Chrome Extension'}</div>
                          </td>

                          <td className="py-3.5 px-4 font-mono text-[11px] text-emerald-400">
                            {sess.deviceId}
                          </td>

                          <td className="py-3.5 px-4 font-mono text-[11px] text-zinc-300">
                            {sess.ipAddress || '127.0.0.1'}
                          </td>

                          <td className="py-3.5 px-4 text-zinc-300">
                            <div>{new Date(sess.lastActiveAt).toLocaleTimeString()}</div>
                            <div className="text-[10px] text-zinc-500">{new Date(sess.lastActiveAt).toLocaleDateString()}</div>
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <button
                              onClick={() => handleRevokeSession(sess.sessionId)}
                              className="text-xs bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                            >
                              Revoke
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 3: AUDIT TRAIL                                       */}
        {/* ======================================================== */}
        {activeTab === 'audit' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-white">System Security & Audit Trail</h2>
                <p className="text-xs text-zinc-400">Immutable record of logins, credential provisioning, and session activations.</p>
              </div>

              <select
                value={auditActionFilter}
                onChange={(e) => setAuditActionFilter(e.target.value)}
                className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-300 focus:outline-none focus:border-emerald-500/50"
              >
                <option value="all">All Events</option>
                <option value="USER_PROVISIONED">User Provisioned</option>
                <option value="LOGIN_SUCCESS">Login Success</option>
                <option value="LOGIN_FAILED">Login Failed</option>
                <option value="PASSWORD_RESET">Password Reset</option>
                <option value="SESSION_CREATED">Session Created</option>
                <option value="SESSION_REVOKED">Session Revoked</option>
                <option value="USER_SUSPENDED">User Suspended</option>
                <option value="USER_ACTIVATED">User Activated</option>
                <option value="ENTITLEMENT_REJECTED">Entitlement Rejected</option>
              </select>
            </div>

            <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800/80 bg-zinc-950/40 text-zinc-400 font-medium">
                      <th className="py-3.5 px-4">Timestamp</th>
                      <th className="py-3.5 px-4">Event Type</th>
                      <th className="py-3.5 px-4">Actor</th>
                      <th className="py-3.5 px-4">Target User</th>
                      <th className="py-3.5 px-4">IP Address</th>
                      <th className="py-3.5 px-4">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/50">
                    {filteredAuditLogs.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-zinc-500">
                          No audit logs found matching filter.
                        </td>
                      </tr>
                    ) : (
                      filteredAuditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-zinc-800/20 transition-colors">
                          <td className="py-3 px-4 font-mono text-[11px] text-zinc-400 whitespace-nowrap">
                            {new Date(log.timestamp).toLocaleString()}
                          </td>

                          <td className="py-3 px-4">
                            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">
                              {log.action}
                            </span>
                          </td>

                          <td className="py-3 px-4 font-medium text-zinc-200">
                            {log.actorEmail}
                          </td>

                          <td className="py-3 px-4 text-zinc-400">
                            {log.targetUserEmail || '-'}
                          </td>

                          <td className="py-3 px-4 font-mono text-[11px] text-zinc-500">
                            {log.ipAddress || '-'}
                          </td>

                          <td className="py-3 px-4 text-zinc-300 text-[11px] max-w-md">
                            {log.details}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 4: SETTINGS & SECURITY                               */}
        {/* ======================================================== */}
        {activeTab === 'settings' && (
          <div className="max-w-2xl space-y-8">
            <div className="bg-zinc-900/60 border border-zinc-800 rounded-3xl p-6">
              <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-400" />
                Change Master Administrator Password
              </h3>
              <p className="text-xs text-zinc-400 mb-6">
                Update the password for your master administrator account. This will invalidate existing admin sessions.
              </p>

              {adminPasswordSuccess && (
                <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 px-4 py-2.5 rounded-xl text-xs mb-4">
                  {adminPasswordSuccess}
                </div>
              )}
              {adminPasswordError && (
                <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-2.5 rounded-xl text-xs mb-4">
                  {adminPasswordError}
                </div>
              )}

              <form onSubmit={handleAdminChangePassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">New Administrator Password</label>
                  <input
                    type="password"
                    value={adminNewPassword}
                    onChange={(e) => setAdminNewPassword(e.target.value)}
                    placeholder="Enter strong password (min 6 characters)"
                    className="w-full bg-black/50 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-emerald-500/50"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={changingAdminPassword || !adminNewPassword}
                  className="bg-emerald-500 hover:bg-emerald-400 text-black px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {changingAdminPassword ? 'Updating Password...' : 'Update Admin Password'}
                </button>
              </form>
            </div>

            <div className="bg-zinc-900/60 border border-zinc-800 rounded-3xl p-6">
              <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyan-400" />
                System Architecture & Entitlement Verification
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Zero-Credit runs on a high-availability credential architecture. Client extensions perform real-time TLS handshakes and scheduled background alarm verification against your endpoints. All device allocations and validity adjustments propagate instantly to connected browsers.
              </p>
            </div>
          </div>
        )}
      </main>

      {/* ======================================================== */}
      {/* MODAL 1: PROVISION USER                                  */}
      {/* ======================================================== */}
      {showProvisionModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 w-full max-w-lg shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-emerald-400" />
              Provision User Account
            </h3>
            <p className="text-xs text-zinc-400 mb-6">Create new custom user credentials with validity and device constraints.</p>

            {provisionError && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-2.5 rounded-xl text-xs mb-4">
                {provisionError}
              </div>
            )}

            <form onSubmit={handleProvisionUser} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">User Email Address *</label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="subscriber@example.com"
                  className="w-full bg-black/50 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-emerald-500/50"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-zinc-300">Initial Password *</label>
                  <button
                    type="button"
                    onClick={() => setNewPassword(generateRandomPassword())}
                    className="text-[11px] text-emerald-400 hover:underline cursor-pointer"
                  >
                    Generate Random
                  </button>
                </div>
                <input
                  type="text"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full bg-black/50 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-white font-mono placeholder-zinc-600 focus:outline-none focus:border-emerald-500/50"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Full Name / Organization Tag (Optional)</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Alex Johnson"
                  className="w-full bg-black/50 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-emerald-500/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">Validity Duration</label>
                  <input
                    type="number"
                    min="1"
                    value={newDurationValue}
                    onChange={(e) => setNewDurationValue(e.target.value)}
                    disabled={newDurationUnit === 'lifetime'}
                    className="w-full bg-black/50 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500/50 disabled:opacity-40"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">Duration Unit</label>
                  <select
                    value={newDurationUnit}
                    onChange={(e: any) => setNewDurationUnit(e.target.value)}
                    className="w-full bg-black/50 border border-zinc-800 rounded-xl px-3 py-2.5 text-xs text-zinc-300 focus:outline-none focus:border-emerald-500/50"
                  >
                    <option value="minute">Minutes</option>
                    <option value="hour">Hours</option>
                    <option value="day">Days</option>
                    <option value="month">Months</option>
                    <option value="year">Years</option>
                    <option value="lifetime">Lifetime</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Active Device Limit (Concurrent Devices)</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={newMaxDevices}
                  onChange={(e) => setNewMaxDevices(e.target.value)}
                  className="w-full bg-black/50 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500/50"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Internal Notes (Optional)</label>
                <textarea
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Notes about tier, payment, or client..."
                  className="w-full bg-black/50 border border-zinc-800 rounded-xl px-4 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-emerald-500/50 h-16 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowProvisionModal(false)}
                  className="px-4 py-2 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={provisioning}
                  className="bg-emerald-500 hover:bg-emerald-400 text-black px-5 py-2.5 rounded-xl font-semibold text-xs transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {provisioning ? 'Provisioning...' : 'Provision User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: EDIT USER PARAMETERS                            */}
      {/* ======================================================== */}
      {editingUser && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 w-full max-w-lg shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
              <Edit3 className="w-5 h-5 text-emerald-400" />
              Edit Validity & Permissions
            </h3>
            <p className="text-xs text-zinc-400 mb-6 font-mono">{editingUser.email}</p>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Account Status</label>
                <select
                  value={editStatus}
                  onChange={(e: any) => setEditStatus(e.target.value)}
                  className="w-full bg-black/50 border border-zinc-800 rounded-xl px-3 py-2.5 text-xs text-zinc-300 focus:outline-none focus:border-emerald-500/50"
                >
                  <option value="active">Active (Normal Access)</option>
                  <option value="suspended">Suspended (Block All Interceptions)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">Duration Value</label>
                  <input
                    type="number"
                    min="1"
                    value={editDurationValue}
                    onChange={(e) => setEditDurationValue(e.target.value)}
                    disabled={editDurationUnit === 'lifetime'}
                    className="w-full bg-black/50 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500/50 disabled:opacity-40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">Duration Unit</label>
                  <select
                    value={editDurationUnit}
                    onChange={(e: any) => setEditDurationUnit(e.target.value)}
                    className="w-full bg-black/50 border border-zinc-800 rounded-xl px-3 py-2.5 text-xs text-zinc-300 focus:outline-none focus:border-emerald-500/50"
                  >
                    <option value="minute">Minutes from now</option>
                    <option value="hour">Hours from now</option>
                    <option value="day">Days from now</option>
                    <option value="month">Months from now</option>
                    <option value="year">Years from now</option>
                    <option value="lifetime">Lifetime Access</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Max Devices Allocation</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={editMaxDevices}
                  onChange={(e) => setEditMaxDevices(e.target.value)}
                  className="w-full bg-black/50 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500/50"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Account Notes</label>
                <textarea
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full bg-black/50 border border-zinc-800 rounded-xl px-4 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-emerald-500/50 h-16 resize-none"
                />
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setUserToRevokeSessions({ id: editingUser.id, email: editingUser.email });
                    setEditingUser(null);
                  }}
                  className="text-xs text-red-400 hover:underline cursor-pointer"
                >
                  Revoke All Active Sessions
                </button>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    className="px-4 py-2 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updatingUser}
                    className="bg-emerald-500 hover:bg-emerald-400 text-black px-5 py-2 rounded-xl font-semibold text-xs transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {updatingUser ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 3: RESET USER PASSWORD                            */}
      {/* ======================================================== */}
      {resettingUser && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
              <Key className="w-5 h-5 text-amber-400" />
              Reset User Password
            </h3>
            <p className="text-xs text-zinc-400 mb-6 font-mono">{resettingUser.email}</p>

            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-zinc-300">New Password</label>
                  <button
                    type="button"
                    onClick={() => setResetPasswordValue(generateRandomPassword())}
                    className="text-[11px] text-emerald-400 hover:underline cursor-pointer"
                  >
                    Generate Random
                  </button>
                </div>
                <input
                  type="text"
                  value={resetPasswordValue}
                  onChange={(e) => setResetPasswordValue(e.target.value)}
                  className="w-full bg-black/50 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500/50"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setResettingUser(null)}
                  className="px-4 py-2 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resettingPassword}
                  className="bg-amber-500 hover:bg-amber-400 text-black px-5 py-2 rounded-xl font-semibold text-xs transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {resettingPassword ? 'Updating...' : 'Set Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 4: VIEW USER SESSIONS                              */}
      {/* ======================================================== */}
      {viewingUserSessions && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 w-full max-w-xl shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-cyan-400" />
                  Active Sessions: {viewingUserSessions.email}
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Allocated {viewingUserSessions.activeSessionCount} of {viewingUserSessions.maxDevices} devices
                </p>
              </div>
              <button
                onClick={() => setViewingUserSessions(null)}
                className="text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {viewingUserSessions.activeSessions.length === 0 ? (
                <p className="text-xs text-zinc-500 py-6 text-center">No active device sessions found for this user.</p>
              ) : (
                viewingUserSessions.activeSessions.map(sess => (
                  <div key={sess.sessionId} className="bg-zinc-950/60 border border-zinc-800 rounded-xl p-3.5 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-mono text-xs text-emerald-400 font-semibold">{sess.deviceId}</div>
                      <div className="text-[11px] text-zinc-300 mt-0.5">{sess.deviceName || 'Browser Extension'}</div>
                      <div className="text-[10px] text-zinc-500 mt-1 font-mono">
                        IP: {sess.ipAddress || '127.0.0.1'} • Last active: {new Date(sess.lastActiveAt).toLocaleTimeString()}
                      </div>
                    </div>
                    <button
                      onClick={async () => {
                        await handleRevokeSession(sess.sessionId, sess.deviceId);
                        setViewingUserSessions(null);
                      }}
                      className="text-xs bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                    >
                      Revoke Device
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-zinc-800 flex justify-between items-center">
              <button
                onClick={() => {
                  setUserToRevokeSessions({ id: viewingUserSessions.id, email: viewingUserSessions.email });
                  setViewingUserSessions(null);
                }}
                className="text-xs text-red-400 hover:underline cursor-pointer"
              >
                Revoke All User Devices
              </button>
              <button
                onClick={() => setViewingUserSessions(null)}
                className="bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 5: DELETE USER CONFIRMATION (IN-APP MODAL)         */}
      {/* ======================================================== */}
      {userToDelete && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-red-500/30 rounded-3xl p-6 w-full max-w-md shadow-2xl animate-in fade-in duration-150">
            <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mb-4 text-red-400">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <h3 className="text-lg font-bold text-white mb-1">
              Delete User Account
            </h3>
            <p className="text-xs text-zinc-400 mb-4">
              Are you sure you want to permanently delete user account <span className="text-white font-mono font-semibold">{userToDelete.email}</span>?
            </p>

            <div className="bg-red-500/5 border border-red-500/15 rounded-xl p-3.5 mb-6 space-y-1 text-[11px] text-red-300/90">
              <p className="font-semibold text-red-400">Warning: This action is permanent!</p>
              <ul className="list-disc list-inside space-y-0.5 text-zinc-400 text-[11px]">
                <li>All active device sessions will be instantly severed</li>
                <li>Extension access will immediately be revoked</li>
                <li>All local access credentials will be purged</li>
              </ul>
            </div>

            {deleteError && (
              <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-400">
                {deleteError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={deletingUser}
                onClick={() => {
                  setUserToDelete(null);
                  setDeleteError('');
                }}
                className="px-4 py-2.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingUser}
                onClick={handleConfirmDelete}
                className="bg-red-600 hover:bg-red-500 text-white px-5 py-2.5 rounded-xl font-semibold text-xs transition-colors flex items-center gap-2 disabled:opacity-50 cursor-pointer shadow-lg shadow-red-950"
              >
                {deletingUser ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Permanently Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 6: REVOKE ALL USER SESSIONS CONFIRMATION          */}
      {/* ======================================================== */}
      {userToRevokeSessions && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-amber-500/30 rounded-3xl p-6 w-full max-w-md shadow-2xl animate-in fade-in duration-150">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-4 text-amber-400">
              <Smartphone className="w-6 h-6" />
            </div>

            <h3 className="text-lg font-bold text-white mb-1">
              Revoke All Active Sessions
            </h3>
            <p className="text-xs text-zinc-400 mb-4">
              Disconnect all active browser extension devices for <span className="text-white font-mono font-semibold">{userToRevokeSessions.email}</span>?
            </p>
            <p className="text-xs text-zinc-500 mb-6">
              The user will immediately be required to log in again on any active extensions.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={revokingSessions}
                onClick={() => setUserToRevokeSessions(null)}
                className="px-4 py-2.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={revokingSessions}
                onClick={handleConfirmRevokeAllUserSessions}
                className="bg-amber-500 hover:bg-amber-400 text-black px-5 py-2.5 rounded-xl font-semibold text-xs transition-colors flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {revokingSessions ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Revoking...</span>
                  </>
                ) : (
                  <span>Revoke All Devices</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* FLOATING ACTION TOAST                                    */}
      {/* ======================================================== */}
      {actionToast && (
        <div className="fixed bottom-6 right-6 z-50">
          <div className={`flex items-center gap-3 px-4 py-3 rounded-2xl shadow-2xl border text-xs font-medium backdrop-blur-md animate-in slide-in-from-bottom-3 duration-200 ${
            actionToast.type === 'success'
              ? 'bg-emerald-950/90 border-emerald-500/30 text-emerald-300 shadow-emerald-950/50'
              : 'bg-red-950/90 border-red-500/30 text-red-300 shadow-red-950/50'
          }`}>
            {actionToast.type === 'success' ? (
              <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 text-red-400 shrink-0" />
            )}
            <span>{actionToast.message}</span>
            <button
              onClick={() => setActionToast(null)}
              className="ml-2 text-zinc-400 hover:text-white cursor-pointer"
            >
              &times;
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
