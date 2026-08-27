/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Download, 
  Chrome, 
  Compass, 
  Terminal, 
  Shield, 
  Zap, 
  ChevronRight, 
  CheckCircle2, 
  Github, 
  Loader2, 
  KeyRound, 
  Smartphone, 
  Globe, 
  Lock, 
  Users, 
  Clock,
  LogIn,
  UserCheck,
  LogOut
} from 'lucide-react';
import JSZip from 'jszip';
import { Link } from 'react-router-dom';

import { 
  manifestJson, 
  popupHtml, 
  popupJs, 
  backgroundJs, 
  isolatedContentScript, 
  mainWorldScript 
} from './extension-source';

export const getResolvedBackendUrl = () => {
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    if (hostname.includes('localhost') || hostname.includes('127.0.0.1')) {
      return window.location.origin;
    }
    if (hostname.includes('run.app') || hostname.includes('vercel.app')) {
      return window.location.origin;
    }
  }
  return window.location.origin;
};

const ExtensionCredentialStatus = () => {
  const [userState, setUserState] = useState<{ email?: string; status?: string; expiresAt?: number } | null>(null);

  useEffect(() => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      const updateState = (data: any) => {
        if (data.authToken && data.userEmail) {
          setUserState({
            email: data.userEmail,
            status: data.entitlementStatus || 'active',
            expiresAt: data.expiresAt
          });
        } else {
          setUserState(null);
        }
      };

      chrome.storage.local.get(['authToken', 'userEmail', 'entitlementStatus', 'expiresAt'], updateState);

      const listener = (changes: any, area: string) => {
        if (area === 'local' && (changes.authToken || changes.entitlementStatus)) {
          chrome.storage.local.get(['authToken', 'userEmail', 'entitlementStatus', 'expiresAt'], updateState);
        }
      };

      if (chrome.storage.onChanged) {
        chrome.storage.onChanged.addListener(listener);
      }

      return () => {
        if (chrome.storage.onChanged) {
          chrome.storage.onChanged.removeListener(listener);
        }
      };
    }
  }, []);

  if (!userState) return null;

  const isActive = userState.status === 'active';

  return (
    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${
      isActive
        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
        : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
    }`}>
      <UserCheck className="w-3.5 h-3.5" />
      <span>{userState.email}</span>
      <span className="opacity-60">•</span>
      <span>{isActive ? 'Entitled' : userState.status}</span>
    </div>
  );
};

const UserPortalQuickLogin = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [authSuccess, setAuthSuccess] = useState<any>(null);
  const [authError, setAuthError] = useState('');

  const handleTestLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setAuthError('');
    setAuthSuccess(null);

    try {
      const backendUrl = getResolvedBackendUrl();
      const deviceId = 'BROWSER-' + Math.random().toString(36).substring(2, 10);

      const res = await fetch(`${backendUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          email: email.trim(), 
          password, 
          deviceId,
          deviceName: 'Web Test Console' 
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setAuthSuccess(data);
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
          await chrome.storage.local.set({
            authToken: data.token,
            userEmail: data.user.email,
            userName: data.user.name || '',
            expiresAt: data.user.expiresAt,
            entitlementStatus: 'active',
            maxDevices: data.user.maxDevices
          });
        }
      } else {
        setAuthError(data.message || 'Authentication rejected. Verify credentials.');
      }
    } catch (err: any) {
      setAuthError('Connection error to authentication endpoint.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = () => {
    setEmail('pro_developer@zerocredit.io');
    setPassword('user12345');
  };

  return (
    <div className="max-w-md mx-auto mt-12 bg-zinc-900/70 border border-zinc-800 rounded-3xl p-6 backdrop-blur-xl shadow-2xl text-left">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-emerald-400" />
          Test Account Entitlement
        </h3>
        <button
          type="button"
          onClick={handleQuickFill}
          className="text-[11px] text-zinc-400 hover:text-emerald-400 transition-colors font-mono cursor-pointer"
        >
          Fill Demo User
        </button>
      </div>

      {authSuccess ? (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 text-xs space-y-2">
          <div className="flex items-center gap-2 text-emerald-400 font-semibold">
            <CheckCircle2 className="w-4 h-4" />
            Entitlement Valid & Active
          </div>
          <div className="text-zinc-300">
            Account: <span className="font-mono text-white">{authSuccess.user.email}</span>
          </div>
          <div className="text-zinc-300">
            Validity: <span className="text-white">{authSuccess.user.expiresAt ? new Date(authSuccess.user.expiresAt).toLocaleDateString() : 'Lifetime Access'}</span>
          </div>
          <div className="text-zinc-300">
            Device Allocation: <span className="text-white">Up to {authSuccess.user.maxDevices} active devices</span>
          </div>
          <button
            onClick={() => {
              setAuthSuccess(null);
              setEmail('');
              setPassword('');
            }}
            className="mt-3 w-full bg-zinc-800 hover:bg-zinc-700 text-zinc-200 py-1.5 rounded-lg font-medium transition-colors cursor-pointer"
          >
            Sign Out / Test Another
          </button>
        </div>
      ) : (
        <form onSubmit={handleTestLogin} className="space-y-3">
          {authError && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-2.5 rounded-xl text-xs text-center">
              {authError}
            </div>
          )}
          <div>
            <input 
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Provisioned Email (e.g. user@example.com)"
              className="w-full bg-black/50 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500/50"
              required
            />
          </div>
          <div>
            <input 
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Account Password"
              className="w-full bg-black/50 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500/50"
              required
            />
          </div>
          <button 
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-500 hover:bg-emerald-400 text-black py-2.5 rounded-xl font-bold text-xs transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/10"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogIn className="w-3.5 h-3.5" />}
            {loading ? 'Authenticating...' : 'Verify Entitlement'}
          </button>
        </form>
      )}
    </div>
  );
};

const generateExtensionIcon = async (): Promise<Blob> => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="128" height="128">
    <rect width="512" height="512" fill="#09090b" rx="100"/>
    <path d="M 70 256 L 170 150 L 342 150 L 442 256 L 342 362 L 170 362 Z" fill="#10b981" stroke-linejoin="round" stroke-width="20" stroke="#10b981"/>
    <path d="M 120 256 Q 256 130 392 256 Q 256 382 120 256 Z" fill="#ffffff"/>
    <circle cx="256" cy="256" r="80" fill="#09090b"/>
    <path d="M 256 140 Q 256 240 320 256 Q 256 272 256 372 Q 256 272 192 256 Q 256 240 256 140 Z" fill="#10b981"/>
  </svg>`;
  
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.drawImage(img, 0, 0, 128, 128);
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas to Blob failed'));
      }, 'image/png');
    };
    img.onerror = reject;
    img.src = 'data:image/svg+xml;base64,' + btoa(svg);
  });
};

export default function App() {
  const [activeTab, setActiveTab] = useState<'chrome' | 'firefox' | 'safari'>('chrome');
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownloadZip = async (browser: string) => {
    try {
      setIsDownloading(true);
      const zip = new JSZip();
      
      const isolatedJs = isolatedContentScript;
      const mainJs = mainWorldScript;
      const iconBlob = await generateExtensionIcon();
      const popupHtmlStr = popupHtml;
      
      const backendUrl = getResolvedBackendUrl();
      const backgroundJsStr = backgroundJs(backendUrl);
      const popupJsStr = popupJs(backendUrl);
      const manifestStr = manifestJson(browser);

      zip.file('icon.png', iconBlob);
      zip.file('content.js', isolatedJs);
      zip.file('main_world.js', mainJs);
      zip.file('background.js', backgroundJsStr);
      zip.file('popup.html', popupHtmlStr);
      zip.file('popup.js', popupJsStr);
      zip.file('manifest.json', manifestStr);

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = `zero-credit-v5.0-${browser}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error generating zip:', error);
      alert('Failed to generate download package. Please try again.');
    } finally {
      setIsDownloading(false);
    }
  };

  const downloadLinks = {
    chrome: {
      name: 'Chrome Extension',
      version: 'v5.0 Stable',
      size: '1.1 MB',
      icon: <Chrome className="w-8 h-8 mb-4 text-emerald-400" />,
      color: 'hover:border-emerald-500/50 hover:bg-emerald-500/10'
    },
    firefox: {
      name: 'Firefox Add-on',
      version: 'v5.0 Stable',
      size: '1.0 MB',
      icon: <img src="https://upload.wikimedia.org/wikipedia/commons/a/a0/Firefox_logo%2C_2019.svg" alt="Firefox" className="w-8 h-8 mb-4" />,
      color: 'hover:border-orange-500/50 hover:bg-orange-500/10'
    },
    safari: {
      name: 'Safari Extension',
      version: 'v5.0 Stable',
      size: '1.2 MB',
      icon: <Compass className="w-8 h-8 mb-4 text-blue-400" />,
      color: 'hover:border-blue-500/50 hover:bg-blue-500/10'
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 font-sans selection:bg-emerald-500/30">
      {/* Top Nav */}
      <nav className="fixed top-0 w-full z-50 border-b border-zinc-800/80 bg-[#09090b]/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-emerald-500/10 rounded-xl flex items-center justify-center border border-emerald-500/20">
              <Terminal className="w-4 h-4 text-emerald-400" />
            </div>
            <span className="font-bold tracking-wide text-white text-base">Zero-Credit</span>
            <div className="hidden sm:flex items-center gap-3 ml-4">
              <ExtensionCredentialStatus />
            </div>
          </div>
          <div className="flex items-center gap-6 text-xs font-medium">
            <a href="#features" className="text-zinc-400 hover:text-white transition-colors">Architecture</a>
            <a href="#download" className="text-zinc-400 hover:text-white transition-colors">Download</a>
            <Link to="/admin" className="text-zinc-400 hover:text-white transition-colors flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              Admin Portal
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-36 pb-20 px-6 overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-emerald-500/10 blur-[140px] rounded-full pointer-events-none" />
        
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono mb-8">
              <Zap className="w-3.5 h-3.5" />
              v5.0 Stable — Credential-Gated Entitlement & Session Control
            </div>
            <h1 className="text-4xl sm:text-6xl md:text-7xl font-bold tracking-tight text-white mb-6 leading-[1.1]">
              Credential Access with <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400">
                Precision Interception.
              </span>
            </h1>
            <p className="text-base sm:text-lg text-zinc-400 mb-8 max-w-2xl mx-auto leading-relaxed">
              Zero-Credit delivers low-latency request interception gated exclusively by email and password authentication. Provision custom user credentials, duration windows, and active multi-device limits with real-time revocation.
            </p>
            
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <a href="#download" className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-black px-7 py-3.5 rounded-xl font-semibold text-sm transition-all hover:scale-105 active:scale-95 shadow-lg shadow-emerald-500/10">
                <Download className="w-4 h-4" />
                Download Direct v5.0
              </a>
              <Link to="/admin" className="inline-flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800 text-white px-7 py-3.5 rounded-xl font-semibold text-sm transition-all border border-zinc-800 hover:border-zinc-700">
                <Shield className="w-4 h-4 text-emerald-400" />
                Admin Dashboard
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            <UserPortalQuickLogin />
          </motion.div>
        </div>
      </section>

      {/* Architecture Highlights */}
      <section id="features" className="py-24 px-6 border-t border-zinc-800/80 bg-zinc-950/50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3">Enterprise Authentication & Security Standards</h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-xl mx-auto">
              Replaces insecure static license keys with TLS encrypted credential verification, role-based controls, and immutable audit logs.
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                icon: <Lock className="w-6 h-6 text-emerald-400" />,
                title: "Email & Password Authentication",
                desc: "Every download is locked by default. Users authenticate via secure bcrypt hashed credentials and receive cryptographically signed JWT session tokens."
              },
              {
                icon: <Clock className="w-6 h-6 text-cyan-400" />,
                title: "Granular Validity Controls",
                desc: "Provision validity durations with custom units (minutes, hours, days, months, years, or lifetime). Expirations propagate instantly via background alarm heartbeats."
              },
              {
                icon: <Smartphone className="w-6 h-6 text-purple-400" />,
                title: "Active Device Session Control",
                desc: "Limit concurrent devices per user account. View active sessions in real time and revoke device access with a single administrative action."
              }
            ].map((feature, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="bg-zinc-900/60 border border-zinc-800 p-6 rounded-2xl hover:border-zinc-700 transition-colors"
              >
                <div className="w-12 h-12 bg-black/50 rounded-xl flex items-center justify-center border border-zinc-800 mb-5">
                  {feature.icon}
                </div>
                <h3 className="text-base font-bold text-white mb-2">{feature.title}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{feature.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Download Section */}
      <section id="download" className="py-24 px-6 relative">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3">Direct Extension Deployment</h2>
            <p className="text-xs sm:text-sm text-zinc-400">Download the self-contained extension package for your browser.</p>
          </div>

          <div className="flex justify-center gap-2 mb-8">
            {(Object.keys(downloadLinks) as Array<keyof typeof downloadLinks>).map((browser) => (
              <button
                key={browser}
                onClick={() => setActiveTab(browser)}
                className={`px-5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  activeTab === browser 
                    ? 'bg-zinc-100 text-black font-semibold' 
                    : 'bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-white border border-zinc-800'
                }`}
              >
                <span className="capitalize">{browser}</span>
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className={`bg-zinc-900/80 border border-zinc-800 rounded-3xl p-8 md:p-10 backdrop-blur-sm transition-colors ${downloadLinks[activeTab].color}`}
            >
              <div className="flex flex-col md:flex-row items-center justify-between gap-8">
                <div className="flex items-center gap-6">
                  <div className="w-16 h-16 bg-zinc-950 rounded-2xl flex items-center justify-center border border-zinc-800">
                    {downloadLinks[activeTab].icon}
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-white mb-1">{downloadLinks[activeTab].name}</h3>
                    <div className="flex items-center gap-3 text-xs text-zinc-400 font-mono">
                      <span>{downloadLinks[activeTab].version}</span>
                      <span>•</span>
                      <span>{downloadLinks[activeTab].size}</span>
                    </div>
                  </div>
                </div>
                
                <button 
                  onClick={() => handleDownloadZip(activeTab)}
                  disabled={isDownloading}
                  className="w-full md:w-auto flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-black px-7 py-3.5 rounded-xl font-bold text-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-lg shadow-emerald-500/10"
                >
                  {isDownloading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  {isDownloading ? 'Packaging v5.0...' : `Download for ${activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}`}
                </button>
              </div>

              <div className="mt-8 pt-6 border-t border-zinc-800/80 grid sm:grid-cols-2 gap-3 text-xs text-zinc-300">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Credential-Gated Direct Download</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Real-Time Background Heartbeat Sync</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Multi-Device Session Enforcement</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Zero-Config Dynamic Error Interceptor</span>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-6 border-t border-zinc-800/80 text-center text-zinc-500 text-xs">
        <p>© {new Date().getFullYear()} Zero-Credit Project. Secure Authentication Architecture.</p>
      </footer>
    </div>
  );
}
