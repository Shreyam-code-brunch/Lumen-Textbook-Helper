import { useState } from 'react';
import {
  Mail,
  Shield,
  Calendar,
  LogOut,
  Edit3,
  Check,
  X,
  Sparkles,
  Cloud,
  RefreshCw,
  Loader2,
  Sun,
  Moon,
} from 'lucide-react';
import { OutputLanguage } from '../types/study';
import { UserProfileData } from './AuthModal';
import { AudioSettingsPanel } from './AudioSettingsPanel';
import { useTheme } from '../lib/theme';

interface ProfileViewProps {
  profile: UserProfileData;
  language: OutputLanguage;
  isSyncing?: boolean;
  lastSyncedAt?: string | null;
  onSyncNow?: () => Promise<void> | void;
  onUpdateProfile: (updated: UserProfileData) => Promise<void> | void;
  onLogout: () => Promise<void> | void;
  onNotify: (kind: 'ok' | 'error', message: string) => void;
}

export function ProfileView({
  profile,
  language: _language,
  isSyncing = false,
  lastSyncedAt = null,
  onSyncNow,
  onUpdateProfile,
  onLogout,
  onNotify,
}: ProfileViewProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [fullName, setFullName] = useState(profile.fullName);
  const [isSavingName, setIsSavingName] = useState(false);
  const [theme, setTheme] = useTheme();

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = fullName.trim();
    if (!cleanName) {
      onNotify('error', 'Full name cannot be empty.');
      return;
    }
    setIsSavingName(true);
    try {
      const updated = { ...profile, fullName: cleanName };
      await onUpdateProfile(updated);
      setIsEditing(false);
      onNotify('ok', 'Profile details updated successfully.');
    } catch {
      onNotify('error', 'Could not update profile name right now.');
    } finally {
      setIsSavingName(false);
    }
  };

  return (
    <section className="stagger-rise mx-auto max-w-4xl space-y-6 px-4 pt-8 pb-16 sm:px-6 lg:px-8">
      {/* Profile Header Card */}
      <div className="relative overflow-hidden rounded-3xl border border-rule bg-sheet p-6 shadow-sm sm:p-8">
        <div className="pointer-events-none absolute top-0 right-0 -mt-8 -mr-8 h-48 w-48 rounded-full bg-[#f8efd6]/50 dark:bg-[#272013]/50 blur-2xl" />

        <div className="relative z-10 flex flex-col items-center gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
            {profile.photoURL ? (
              <img
                src={profile.photoURL}
                alt={profile.fullName}
                referrerPolicy="no-referrer"
                className="h-24 w-24 shrink-0 rounded-3xl border border-rule object-cover shadow-xl"
              />
            ) : (
              <div className="font-display flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-[#641c32] to-[#481224] text-2xl font-bold text-[#f5ebd7] shadow-xl">
                {profile.fullName
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()
                  .slice(0, 2) || 'LU'}
              </div>
            )}
            <div className="text-center sm:text-left">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#f8efd6] dark:bg-[#272013] px-3 py-1 text-[11px] font-semibold text-[#641c32] dark:text-[#f4a4b8]">
                {profile.isCloud ? (
                  <Cloud className="h-3 w-3 text-emerald-ok" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3 w-3 text-[#d4af61]" aria-hidden="true" />
                )}
                <span>
                  {profile.isCloud && profile.emailVerified
                    ? 'Google Cloud Sync Active'
                    : 'Local Browser Profile'}
                </span>
              </div>
              <h1 className="font-display mt-2 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8] sm:text-3xl">
                {profile.fullName}
              </h1>
              <p className="mt-0.5 text-sm text-ink-muted">{profile.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {profile.isCloud && onSyncNow && (
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => void onSyncNow()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#d4af61]/60 bg-[#faf2e3] dark:bg-[#1e1b15] px-4 py-2 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:border-[#641c32] dark:hover:border-[#e68ea6] disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{isSyncing ? 'Syncing...' : 'Sync Now'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setFullName(profile.fullName);
                setIsEditing(true);
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rule bg-paper px-4 py-2 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61] hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit Profile</span>
            </button>
            <button
              type="button"
              onClick={() => void onLogout()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-coral-soft px-4 py-2 text-xs font-semibold text-coral-err hover:bg-red-100 dark:hover:bg-[#471b20] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Account Details Grid */}
        <div className="mt-8 grid grid-cols-1 gap-4 border-t border-rule/80 pt-6 sm:grid-cols-3">
          <div className="rounded-2xl border border-rule bg-paper/60 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
              <Shield className="h-4 w-4 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
              <span>Account ID</span>
            </div>
            <p className="font-mono mt-1.5 truncate text-xs font-bold text-[#202b43] dark:text-[#f3f0e8] tabular-nums" title={profile.userId}>
              {profile.userId}
            </p>
          </div>

          <div className="rounded-2xl border border-rule bg-paper/60 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
              <Mail className="h-4 w-4 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
              <span>Registered Email</span>
            </div>
            <p className="mt-1.5 truncate text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">{profile.email}</p>
          </div>

          <div className="rounded-2xl border border-rule bg-paper/60 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
              <Calendar className="h-4 w-4 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
              <span>Account Created</span>
            </div>
            <p className="font-mono mt-1.5 text-sm font-bold text-[#202b43] dark:text-[#f3f0e8] tabular-nums">
              {profile.createdAt}
            </p>
          </div>
        </div>

        {/* Cloud Sync & Security Summary */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rule bg-paper/40 p-4">
          <div>
            <h3 className="text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">Cloud Backup &amp; Security</h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              {profile.isCloud
                ? lastSyncedAt
                  ? `Managed securely by Google Sign-In. Last synced at ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`
                  : 'Managed securely by Google Sign-In. Passwords and 2-step verification are handled by your Google Account.'
                : 'This profile is currently stored locally on this device. Sign out and continue with Google to enable cloud sync.'}
            </p>
          </div>
          {profile.isCloud && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-ok/30 bg-emerald-soft px-3 py-1.5 text-xs font-semibold text-emerald-ok">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Owner-Only Rules</span>
            </span>
          )}
        </div>
      </div>

      {/* Appearance & Reading Theme Panel */}
      <div className="rounded-3xl border border-rule bg-sheet p-6 shadow-sm sm:p-8 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule/80 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f0c96e]">
              {theme === 'dark' ? (
                <Moon className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Sun className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f5f2eb]">
                Reading Theme
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Switch between warm daylight parchment and high-contrast dark mode for late-night study sessions.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              setTheme('light');
              onNotify('ok', 'Switched to Light Parchment theme.');
            }}
            aria-pressed={theme === 'light'}
            className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
              theme === 'light'
                ? 'border-[#641c32] dark:border-[#d9708e] bg-[#f8efd6]/75 dark:bg-[#272013]'
                : 'border-rule bg-paper/60 hover:border-[#d4af61]'
            }`}
          >
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rule bg-[#fffdfa] dark:bg-[#131823] text-[#9c7426] dark:text-[#f0c96e]">
              <Sun className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#202b43] dark:text-[#f5f2eb]">Light Parchment</p>
              <p className="mt-0.5 text-xs text-ink-muted">
                Warm cream paper with crisp navy and burgundy ink for daytime reading.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setTheme('dark');
              onNotify('ok', 'Switched to High-Contrast Dark theme.');
            }}
            aria-pressed={theme === 'dark'}
            className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
              theme === 'dark'
                ? 'border-[#f0c96e] bg-[#272013] dark:border-[#f0c96e]'
                : 'border-rule bg-paper/60 hover:border-[#d4af61]'
            }`}
          >
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#2e374b] bg-[#0b0e14] text-[#f0c96e]">
              <Moon className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className={`text-sm font-bold ${theme === 'dark' ? 'text-[#f5f2eb]' : 'text-[#202b43] dark:text-[#f5f2eb]'}`}>
                High-Contrast Dark
              </p>
              <p className={`mt-0.5 text-xs ${theme === 'dark' ? 'text-[#c4cad6]' : 'text-ink-muted'}`}>
                Deep obsidian backdrop with bright ivory text and gold focus accents.
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Sound & Audio Cues Settings Panel */}
      <AudioSettingsPanel cloudSynced={Boolean(profile.isCloud)} onNotify={onNotify} />

      {/* Edit Profile Modal */}
      {isEditing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Profile"
        >
          <div
            className="backdrop-fade fixed inset-0 bg-[#202b43]/45"
            onClick={() => setIsEditing(false)}
            aria-hidden="true"
          />
          <form
            onSubmit={(e) => void handleSaveProfile(e)}
            className="modal-pop relative z-10 w-full max-w-md space-y-4 rounded-3xl border border-rule bg-sheet p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">Edit Profile</h3>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                aria-label="Close edit profile"
                className="text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">Full Name</label>
              <input
                type="text"
                required
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-rule bg-paper px-3 text-sm text-ink focus:border-[#641c32] focus:bg-sheet focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">Email Address (Read-only)</label>
              <input
                type="email"
                disabled
                value={profile.email}
                className="mt-1 h-11 w-full cursor-not-allowed rounded-xl border border-rule bg-paper/50 px-3 text-sm text-ink-muted"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="min-h-[38px] rounded-xl border border-rule bg-paper px-4 text-xs font-medium text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingName}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#641c32] px-4 text-xs font-semibold text-[#f5ebd7] hover:bg-[#481224] disabled:opacity-60 cursor-pointer"
              >
                {isSavingName ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Save Changes</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
