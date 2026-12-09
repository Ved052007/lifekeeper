'use client';

import React, { useState, useEffect } from 'react';
import { useAuth, useUser, useClerk } from '@clerk/nextjs';
import { useTheme } from 'next-themes';
import { LifekeeperShell } from '@/components/layout/lifekeeper-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  User,
  Shield,
  Palette,
  Bell,
  Sparkles,
  Download,
  Trash2,
  Monitor,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Lock,
  Laptop,
  LogOut,
  KeyRound,
} from 'lucide-react';

type SettingsTab =
  | 'PROFILE'
  | 'ACCOUNT'
  | 'THEME'
  | 'NOTIFICATIONS'
  | 'AI_USAGE'
  | 'DATA_EXPORT'
  | 'SESSIONS'
  | 'DELETION'
  | 'INTEGRATIONS';

export default function SettingsPage() {
  const { userId, orgId } = useAuth();
  const { user: clerkUser } = useUser();
  const { signOut } = useClerk();
  const { theme: activeTheme, setTheme: setNextTheme } = useTheme();

  const [activeTab, setActiveTab] = useState<SettingsTab>('PROFILE');
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Profile State
  const [profile, setProfile] = useState({
    fullName: '',
    email: '',
    phone: '',
    emergencyContact: '',
    timezone: 'UTC',
  });

  // Theme State (synced with next-themes)
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');

  // Notification Preferences State
  const [notifications, setNotifications] = useState({
    inAppAlerts: true,
    emailReminders: true,
    leadDays: 7,
    warrantyAlerts: true,
    billAlerts: true,
    subscriptionAlerts: true,
  });

  // AI Usage State
  const [aiUsage, setAiUsage] = useState({
    tokensUsed: 0,
    queriesCount: 0,
    activeModel: 'Gemini 2.5 Flash',
    groundedStatus: 'Active & Verified',
  });

  // Account Deletion State
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState(false);

  // Data Export State
  const [isExporting, setIsExporting] = useState(false);

  // Populate initial state from Clerk / LocalStorage on mount
  useEffect(() => {
    let active = true;
    const init = async () => {
      if (clerkUser && active) {
        setProfile(prev => ({
          ...prev,
          fullName: clerkUser.fullName || clerkUser.username || prev.fullName,
          email: clerkUser.primaryEmailAddress?.emailAddress || prev.email,
        }));
      }

      try {
        const savedProfile = localStorage.getItem('lifekeeper_profile_notes');
        if (savedProfile && active) {
          const parsed = JSON.parse(savedProfile);
          setProfile(prev => ({
            ...prev,
            phone: parsed.phone || prev.phone,
            emergencyContact: parsed.emergencyContact || prev.emergencyContact,
          }));
        }

        const savedTheme = (activeTheme || localStorage.getItem('lifekeeper_theme')) as 'light' | 'dark' | 'system' | null;
        if (savedTheme && active) setTheme(savedTheme);

        const savedNotifs = localStorage.getItem('lifekeeper_notifications');
        if (savedNotifs && active) setNotifications(JSON.parse(savedNotifs));
      } catch (e) {
        console.warn('Failed to load local settings:', e);
      }

      // Only fetch authenticated server settings when signed in
      if (!userId) return;

      // Load profile, notification preferences, and AI usage stats in parallel
      const [profileResult, prefsResult, usageResult] = await Promise.allSettled([
        fetch('/api/v1/profile/personal').then(r => (r.ok ? r.json() : null)),
        fetch('/api/v1/reminders/preferences').then(r => (r.ok ? r.json() : null)),
        fetch('/api/v1/usage/stats').then(r => (r.ok ? r.json() : null)),
      ]);

      if (!active) return;

      if (profileResult.status === 'fulfilled' && profileResult.value?.profile) {
        const p = profileResult.value.profile;
        setProfile(prev => ({
          ...prev,
          fullName: p.fullName || prev.fullName,
          email: p.email || prev.email,
          phone: p.phone ?? prev.phone,
          emergencyContact: p.emergencyContact ?? prev.emergencyContact,
          timezone: p.timezone || prev.timezone,
        }));
      }

      if (prefsResult.status === 'fulfilled' && prefsResult.value?.preferences) {
        const pref = prefsResult.value.preferences;
        setNotifications(prev => ({
          ...prev,
          leadDays: pref.defaultLeadDays ?? pref.reminderLeadDays ?? prev.leadDays,
          emailReminders: Boolean(pref.email ?? pref.emailEnabled ?? prev.emailReminders),
          inAppAlerts: Boolean(pref.inApp ?? pref.inAppEnabled ?? prev.inAppAlerts),
        }));
      }

      const usageStats = usageResult.status === 'fulfilled'
        ? (usageResult.value?.stats ?? usageResult.value?.data)
        : null;
      if (usageStats) {
        setAiUsage(prev => ({
          ...prev,
          tokensUsed: usageStats.totalTokens ?? prev.tokensUsed,
          queriesCount: usageStats.totalRequests ?? prev.queriesCount,
        }));
      }
    };

    init();
    return () => {
      active = false;
    };
  }, [clerkUser, activeTheme, userId]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    try {
      localStorage.setItem(
        'lifekeeper_profile_notes',
        JSON.stringify({
          phone: profile.phone,
          emergencyContact: profile.emergencyContact,
        })
      );

      if (userId) {
        const res = await fetch('/api/v1/profile/personal', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: profile.fullName,
            phone: profile.phone,
            emergencyContact: profile.emergencyContact,
            timezone: profile.timezone,
          }),
        });
        if (!res.ok) {
          throw new Error('Failed to save profile to server');
        }
      }

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch {
      setSaveError('Unable to save profile changes right now.');
    }
  };

  const handleSaveTheme = (newTheme: 'light' | 'dark' | 'system') => {
    setTheme(newTheme);
    setNextTheme(newTheme);
    localStorage.setItem('lifekeeper_theme', newTheme);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleSaveNotifications = async () => {
    setSaveError(null);
    localStorage.setItem('lifekeeper_notifications', JSON.stringify(notifications));
    try {
      const res = await fetch('/api/v1/reminders/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          defaultLeadDays: notifications.leadDays,
          email: notifications.emailReminders,
          inApp: notifications.inAppAlerts,
        }),
      });
      if (!res.ok) {
        throw new Error('Failed to save notification preferences');
      }
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.warn('Save preferences notice:', err);
      setSaveError('Unable to save notification preferences right now.');
    }
  };

  const handleExportData = async () => {
    setIsExporting(true);
    try {
      const res = await fetch('/api/v1/account/export');
      if (!res.ok) throw new Error('Data export failed');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lifekeeper-vault-export-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      console.error('Export error:', err);
      setSaveError('Failed to export vault data.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'DELETE MY ACCOUNT') {
      setDeleteError('Please type "DELETE MY ACCOUNT" exactly to confirm.');
      return;
    }

    setIsDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch('/api/v1/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmText: deleteConfirmText,
          reason: 'User requested deletion from settings',
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Account deletion request failed');
      }

      setDeleteSuccess(true);
      setTimeout(() => {
        signOut();
      }, 3000);
    } catch (err: any) {
      console.error('Deletion error:', err);
      setDeleteError(err.message || 'Failed to process account deletion.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <LifekeeperShell breadcrumbs={['Lifekeeper', 'Settings']}>
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="archive-page-heading">
          <div>
            <h1 className="font-serif text-2xl font-normal text-foreground">Settings & Preferences</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Manage your profile, notifications and vault access.
            </p>
          </div>
        </div>

        {/* Success / Error Feedback */}
        {saveSuccess && (
          <div role="status" className="p-3 rounded-lg bg-sage/40 border border-forest/30 text-forest text-xs flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0" />
            <span>Settings saved successfully.</span>
          </div>
        )}
        {saveError && (
          <div role="alert" className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 text-xs flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0" />
            <span>{saveError}</span>
          </div>
        )}

        {/* Layout: Sidebar Navigation + Content */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[12rem_minmax(0,1fr)] items-start">
          {/* Navigation Tabs: Horizontal scroll on mobile so active content sits above the fold */}
          <nav aria-label="Settings sections" className="rounded-lg border border-border bg-card p-2">
            <div className="flex flex-wrap gap-1 xl:flex-col">
              {[
                { id: 'PROFILE', label: 'Profile', icon: User },
                { id: 'ACCOUNT', label: 'Account & Vault', icon: Shield },
                { id: 'THEME', label: 'Theme', icon: Palette },
                { id: 'NOTIFICATIONS', label: 'Notifications', icon: Bell },
                { id: 'AI_USAGE', label: 'AI Usage', icon: Sparkles },
                { id: 'DATA_EXPORT', label: 'Data Export', icon: Download },
                { id: 'SESSIONS', label: 'Sessions', icon: Monitor },
                { id: 'INTEGRATIONS', label: 'Security & API', icon: KeyRound },
                { id: 'DELETION', label: 'Delete Account', icon: Trash2, danger: true },
              ].map(tab => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button" aria-pressed={isActive} onClick={() => setActiveTab(tab.id as SettingsTab)}
                    className={`flex min-h-10 items-center gap-2 rounded-md px-2.5 text-sm font-medium text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-accent text-primary'
                        : tab.danger
                        ? 'text-terracotta hover:bg-muted'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`}
                  >
                    <Icon className="size-4 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Tab Content Panes */}
          <div className="min-w-0 space-y-6">
            {/* 1. Profile Tab */}
            {activeTab === 'PROFILE' && (
              <Card className="border-border bg-card shadow-none rounded-lg">
                <CardHeader className="pb-4 border-b border-border">
                  <CardTitle className="font-serif text-lg font-normal">Personal Profile</CardTitle>
                  <CardDescription className="text-xs">
                    Your personal information used for vault records and emergency contact linking.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-6 space-y-4">
                  <form onSubmit={handleSaveProfile} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="fullName" className="text-xs">Full Name</Label>
                        <Input
                          id="fullName"
                          value={profile.fullName}
                          onChange={e => setProfile({ ...profile, fullName: e.target.value })}
                          placeholder="Your legal name"
                          className="text-xs"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="email" className="text-xs">Email Address</Label>
                        <Input
                          id="email"
                          type="email"
                          value={profile.email}
                          disabled
                          className="text-xs bg-muted/30 cursor-not-allowed"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="phone" className="text-xs">Phone Number (Optional)</Label>
                        <Input
                          id="phone"
                          value={profile.phone}
                          onChange={e => setProfile({ ...profile, phone: e.target.value })}
                          placeholder="+1 (555) 000-0000"
                          className="text-xs"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="emergencyContact" className="text-xs">Emergency Contact</Label>
                        <Input
                          id="emergencyContact"
                          value={profile.emergencyContact}
                          onChange={e => setProfile({ ...profile, emergencyContact: e.target.value })}
                          placeholder="Name & Contact Number"
                          className="text-xs"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end">
                      <Button variant="forest" size="sm" type="submit" className="text-xs shadow-subtle">
                        Save Profile Changes
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}

            {/* 2. Account & Vault Tab */}
            {activeTab === 'ACCOUNT' && (
              <Card className="border-border bg-card shadow-none rounded-lg">
                <CardHeader className="pb-4 border-b border-border">
                  <CardTitle className="font-serif text-lg font-normal">Account & Vault Identity</CardTitle>
                  <CardDescription className="text-xs">
                    Authentication, security tier, and vault identifier.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-6 space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/20">
                      <div>
                        <div className="text-xs font-semibold text-foreground">Authentication Provider</div>
                        <div className="text-[11px] text-muted-foreground">Clerk Zero-Trust Identity</div>
                      </div>
                      <Badge variant="forest" size="sm" className="text-[10px]">Connected</Badge>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/20">
                      <div>
                        <div className="text-xs font-semibold text-foreground">Organization Tenant ID</div>
                        <div className="text-[11px] font-mono text-muted-foreground">{orgId || userId || 'org_personal_vault'}</div>
                      </div>
                      <Badge variant="neutral" size="sm" className="text-[10px]">Private Silo</Badge>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/20">
                      <div>
                        <div className="text-xs font-semibold text-foreground">Storage Encryption</div>
                        <div className="text-[11px] text-muted-foreground">AES-256-GCM envelope encryption at rest</div>
                      </div>
                      <Badge variant="forest" size="sm" className="text-[10px]">Active</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 3. Theme Preferences Tab */}
            {activeTab === 'THEME' && (
              <Card className="border-border bg-card shadow-none rounded-lg">
                <CardHeader className="pb-4 border-b border-border">
                  <CardTitle className="font-serif text-lg font-normal">Theme & Display</CardTitle>
                  <CardDescription className="text-xs">
                    Customize the Lifekeeper aesthetic for day or night reading.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-6 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { id: 'light', label: 'Light Theme', desc: 'Light surfaces for daytime reading' },
                      { id: 'dark', label: 'Dark Theme', desc: 'Dark surfaces for low light' },
                      { id: 'system', label: 'System Default', desc: 'Match your OS setting' },
                    ].map(t => (
                      <button
                        key={t.id}
                        onClick={() => handleSaveTheme(t.id as any)}
                        aria-pressed={theme === t.id} className={`p-4 rounded-lg border text-left transition-colors cursor-pointer ${
                          theme === t.id
                            ? 'border-forest bg-sage/30 ring-1 ring-forest'
                            : 'border-border bg-muted/20 hover:bg-muted/40'
                        }`}
                      >
                        <div className="text-xs font-semibold text-foreground">{t.label}</div>
                        <div className="text-[11px] text-muted-foreground mt-1">{t.desc}</div>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 4. Notification Preferences Tab */}
            {activeTab === 'NOTIFICATIONS' && (
              <Card className="border-border bg-card shadow-none rounded-lg">
                <CardHeader className="pb-4 border-b border-border">
                  <CardTitle className="font-serif text-lg font-normal">Notification Preferences</CardTitle>
                  <CardDescription className="text-xs">
                    Configure lead time and delivery channels for renewals and bills.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-6 space-y-4">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/10">
                      <div>
                        <div className="text-xs font-semibold text-foreground">In-App Banner Notifications</div>
                        <div className="text-[11px] text-muted-foreground">Show alerts on the timeline and overview dashboard</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={notifications.inAppAlerts}
                        onChange={e => setNotifications({ ...notifications, inAppAlerts: e.target.checked })}
                        className="size-4 accent-forest cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/10">
                      <div>
                        <div className="text-xs font-semibold text-foreground">Email Notifications</div>
                        <div className="text-[11px] text-muted-foreground">Receive digest emails before bills and warranties expire</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={notifications.emailReminders}
                        onChange={e => setNotifications({ ...notifications, emailReminders: e.target.checked })}
                        className="size-4 accent-forest cursor-pointer"
                      />
                    </div>

                    <div className="p-3 rounded-lg border border-border bg-muted/10 space-y-2">
                      <Label className="text-xs font-semibold text-foreground">
                        Default Lead Days for Reminders ({notifications.leadDays} days before due date)
                      </Label>
                      <input
                        type="range"
                        min="1"
                        max="30"
                        value={notifications.leadDays}
                        onChange={e => setNotifications({ ...notifications, leadDays: parseInt(e.target.value, 10) })}
                        className="w-full accent-forest cursor-pointer"
                      />
                      <div className="flex justify-between text-[10px] text-muted-foreground">
                        <span>1 day</span>
                        <span>7 days (Recommended)</span>
                        <span>14 days</span>
                        <span>30 days</span>
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end">
                      <Button variant="forest" size="sm" onClick={handleSaveNotifications} className="text-xs shadow-subtle">
                        Save Notification Preferences
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 5. AI Usage & Models Tab */}
            {activeTab === 'AI_USAGE' && (
              <Card className="border-border bg-card shadow-none rounded-lg">
                <CardHeader className="pb-4 border-b border-border">
                  <CardTitle className="font-serif text-lg font-normal">AI Intelligence & Usage</CardTitle>
                  <CardDescription className="text-xs">
                    Information regarding tokens consumed, extraction models, and query metrics.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-6 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-1">
                      <div className="text-[11px] text-muted-foreground">AI Queries Handled</div>
                      <div className="text-2xl font-serif font-normal text-foreground tabular-nums">{aiUsage.queriesCount}</div>
                    </div>
                    <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-1">
                      <div className="text-[11px] text-muted-foreground">Estimated Tokens</div>
                      <div className="text-2xl font-serif font-normal text-foreground tabular-nums">{aiUsage.tokensUsed.toLocaleString()}</div>
                    </div>
                    <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-1">
                      <div className="text-[11px] text-muted-foreground">Intelligence Model</div>
                      <div className="text-xs font-semibold text-forest mt-1.5">{aiUsage.activeModel}</div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-forest/20 bg-sage/20 space-y-1 text-xs">
                    <div className="font-semibold text-forest">Grounded Retrieval Mode: Active</div>
                    <div className="text-muted-foreground text-[11px] leading-relaxed">
                      All assistant answers are synthesized exclusively from your authenticated vault documents and database records with clickable source citations.
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 6. Data Export Tab */}
            {activeTab === 'DATA_EXPORT' && (
              <Card className="border-border bg-card shadow-none rounded-lg">
                <CardHeader className="pb-4 border-b border-border">
                  <CardTitle className="font-serif text-lg font-normal">Data Portability & Export</CardTitle>
                  <CardDescription className="text-xs">
                    Download a full copy of all your records, metadata, and subscriptions in JSON format.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-6 space-y-4">
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Under GDPR and CCPA data portability standards, you can download a complete structured export of your Lifekeeper vault at any time. This includes metadata for all deposited documents, active and historical subscriptions, utility bills, warranty cards, property assets, timeline reminders, and AI conversations.
                  </p>

                  <div className="pt-2">
                    <Button
                      variant="forest"
                      size="sm"
                      onClick={handleExportData}
                      disabled={isExporting}
                      className="flex items-center gap-2 text-xs shadow-subtle"
                    >
                      {isExporting ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                      {isExporting ? 'Preparing Export...' : 'Download Full Vault Export (.json)'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 7. Active Sessions Tab */}
            {activeTab === 'SESSIONS' && (
              <Card className="border-border bg-card shadow-none rounded-lg">
                <CardHeader className="pb-4 border-b border-border">
                  <CardTitle className="font-serif text-lg font-normal">Session Management</CardTitle>
                  <CardDescription className="text-xs">
                    Review active devices and browser sessions logged into your account.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-6 space-y-4">
                  <div className="p-4 rounded-xl border border-border bg-muted/20 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="size-9 rounded-lg bg-sage/60 text-forest flex items-center justify-center">
                        <Laptop className="size-5" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-foreground flex items-center gap-2">
                          <span>Current Browser Session</span>
                          <Badge variant="forest" size="sm" className="text-[10px]">Active Now</Badge>
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          Logged in via Clerk Authentication • Encrypted Connection
                        </div>
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => signOut()}
                      className="text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <LogOut className="size-3.5" />
                      Sign Out
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 8. Integrations & Security Configuration Tab */}
            {activeTab === 'INTEGRATIONS' && (
              <Card className="border-border bg-card shadow-none rounded-lg">
                <CardHeader className="pb-4 border-b border-border">
                  <CardTitle className="font-serif text-lg font-normal">Server-Managed Integrations</CardTitle>
                  <CardDescription className="text-xs">
                    AI providers, storage buckets, and authentication credentials are managed exclusively on the server.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-6 space-y-4">
                  <div className="p-4 rounded-xl border border-forest/20 bg-sage/20 space-y-1.5 text-xs">
                    <div className="font-semibold text-forest flex items-center gap-1.5">
                      <Lock className="size-3.5" />
                      Zero Browser-Stored Credentials
                    </div>
                    <p className="text-muted-foreground text-[11px] leading-relaxed">
                      For vault security, Lifekeeper never collects or stores API keys in browser storage. All AI extraction, assistant inference, encrypted storage, and scheduled reminder jobs run through authenticated server-side routes configured via deployment environment variables.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg border border-border bg-muted/20">
                      <div className="text-xs font-semibold text-foreground">AI Intelligence Provider</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">Configured via server environment (Gemini / OpenRouter)</div>
                    </div>
                    <div className="p-3 rounded-lg border border-border bg-muted/20">
                      <div className="text-xs font-semibold text-foreground">Private Document Storage</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">Tenant-scoped private bucket with server-proxied downloads</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 9. Account Deletion Tab */}
            {activeTab === 'DELETION' && (
              <Card className="border-red-500/30 bg-card shadow-card rounded-xl">
                <CardHeader className="pb-4 border-b border-red-500/20 bg-red-500/5 rounded-t-xl">
                  <CardTitle className="font-serif text-lg font-normal text-red-600">Delete Vault & Account</CardTitle>
                  <CardDescription className="text-xs text-red-600/80">
                    Permanently delete your account, encrypted files, and personal records.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-6 space-y-4">
                  <div className="p-4 rounded-xl border border-red-500/20 bg-red-500/10 space-y-2 text-xs text-red-700 dark:text-red-300">
                    <div className="font-semibold flex items-center gap-1.5">
                      <AlertTriangle className="size-4" />
                      Warning: Irreversible Deletion
                    </div>
                    <div className="leading-relaxed">
                      Requesting account deletion will cancel active billing, soft delete your records for a 30-day grace period, and permanently purge all stored documents, extracted intelligence, and encryption keys thereafter.
                    </div>
                  </div>

                  {deleteSuccess ? (
                    <div className="p-4 rounded-xl bg-forest/10 border border-forest/30 text-forest text-xs">
                      Account deletion scheduled. You will be signed out shortly.
                    </div>
                  ) : (
                    <div className="space-y-3 pt-2">
                      <Label className="text-xs text-foreground">
                        Type <strong>DELETE MY ACCOUNT</strong> to proceed:
                      </Label>
                      <Input
                        value={deleteConfirmText}
                        onChange={e => setDeleteConfirmText(e.target.value)}
                        placeholder="DELETE MY ACCOUNT"
                        className="text-xs border-red-500/30 focus-visible:ring-red-500/30"
                      />

                      {deleteError && (
                        <div className="text-xs text-red-600">{deleteError}</div>
                      )}

                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={handleDeleteAccount}
                        disabled={deleteConfirmText !== 'DELETE MY ACCOUNT' || isDeleting}
                        className="text-xs"
                      >
                        {isDeleting ? <Loader2 className="size-3.5 animate-spin mr-1.5" /> : null}
                        Permanently Delete My Account
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </LifekeeperShell>
  );
}
