import { useState } from 'react';
import {
  User,
  Mail,
  Shield,
  Calendar,
  Lock,
  LogOut,
  Edit3,
  Check,
  X,
  Sparkles,
} from 'lucide-react';
import { OutputLanguage } from '../types/study';
import { UserProfileData } from './AuthModal';

interface ProfileViewProps {
  profile: UserProfileData;
  language: OutputLanguage;
  onUpdateProfile: (updated: UserProfileData) => void;
  onLogout: () => void;
  onNotify: (kind: 'ok' | 'error', message: string) => void;
}

export function ProfileView({
  profile,
  language: _language,
  onUpdateProfile,
  onLogout,
  onNotify,
}: ProfileViewProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [fullName, setFullName] = useState(profile.fullName);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = fullName.trim();
    if (!cleanName) {
      onNotify('error', 'Full name cannot be empty.');
      return;
    }
    const updated = { ...profile, fullName: cleanName };
    onUpdateProfile(updated);
    setIsEditing(false);
    onNotify('ok', 'Profile details updated successfully.');
  };

  const handlePasswordChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      onNotify('error', 'Please enter your current password.');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      onNotify('error', 'New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      onNotify('error', 'New passwords do not match.');
      return;
    }
    setIsPasswordModalOpen(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    onNotify('ok', 'Password changed successfully.');
  };

  return (
    <section className="stagger-rise mx-auto max-w-4xl space-y-6 px-4 pt-8 pb-16 sm:px-6 lg:px-8">
      {/* Profile Header Card */}
      <div className="relative overflow-hidden rounded-3xl border border-rule bg-sheet p-6 shadow-sm sm:p-8">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 h-48 w-48 rounded-full bg-[#f8efd6]/50 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-[#641c32] to-[#481224] text-2xl font-bold text-[#f5ebd7] shadow-xl font-display">
              {profile.fullName
                .split(' ')
                .map((n) => n[0])
                .join('')
                .toUpperCase()
                .slice(0, 2) || 'LU'}
            </div>
            <div className="text-center sm:text-left">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#f8efd6] px-3 py-1 text-[11px] font-semibold text-[#641c32]">
                <Sparkles className="h-3 w-3 text-[#d4af61]" />
                <span>Verified Student Account</span>
              </div>
              <h1 className="font-display mt-2 text-2xl font-bold text-[#202b43] sm:text-3xl">
                {profile.fullName}
              </h1>
              <p className="mt-0.5 text-sm text-ink-muted">{profile.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rule bg-paper px-4 py-2 text-xs font-semibold text-[#202b43] hover:border-[#d4af61] hover:text-[#641c32] cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit Profile</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-coral-soft px-4 py-2 text-xs font-semibold text-coral-err hover:bg-red-100 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>

        {/* Account Details Grid */}
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3 border-t border-rule/80 pt-6">
          <div className="rounded-2xl border border-rule bg-paper/60 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
              <Shield className="h-4 w-4 text-[#641c32]" />
              <span>Unique User ID</span>
            </div>
            <p className="font-mono mt-1.5 text-sm font-bold text-[#202b43] tabular-nums">
              {profile.userId}
            </p>
          </div>

          <div className="rounded-2xl border border-rule bg-paper/60 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
              <Mail className="h-4 w-4 text-[#641c32]" />
              <span>Registered Email</span>
            </div>
            <p className="mt-1.5 truncate text-sm font-bold text-[#202b43]">{profile.email}</p>
          </div>

          <div className="rounded-2xl border border-rule bg-paper/60 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
              <Calendar className="h-4 w-4 text-[#641c32]" />
              <span>Account Created</span>
            </div>
            <p className="font-mono mt-1.5 text-sm font-bold text-[#202b43] tabular-nums">
              {profile.createdAt}
            </p>
          </div>
        </div>

        {/* Security / Password row */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rule bg-paper/40 p-4">
          <div>
            <h3 className="text-sm font-bold text-[#202b43]">Password &amp; Security</h3>
            <p className="text-xs text-ink-muted">Manage your account credentials and security settings.</p>
          </div>
          <button
            type="button"
            onClick={() => setIsPasswordModalOpen(true)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rule bg-sheet px-3.5 py-1.5 text-xs font-semibold text-[#202b43] hover:border-[#641c32] cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5 text-[#641c32]" />
            <span>Change Password</span>
          </button>
        </div>
      </div>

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
            onSubmit={handleSaveProfile}
            className="modal-pop relative z-10 w-full max-w-md rounded-3xl border border-rule bg-sheet p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#202b43]">Edit Profile</h3>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#202b43]">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-rule bg-paper px-3 text-sm text-ink focus:border-[#641c32] focus:bg-sheet focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#202b43]">Email Address (Read-only)</label>
              <input
                type="email"
                disabled
                value={profile.email}
                className="mt-1 h-11 w-full rounded-xl border border-rule bg-paper/50 px-3 text-sm text-ink-muted cursor-not-allowed"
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
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#641c32] px-4 text-xs font-semibold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Save Changes</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Change Password Modal */}
      {isPasswordModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Change Password"
        >
          <div
            className="backdrop-fade fixed inset-0 bg-[#202b43]/45"
            onClick={() => setIsPasswordModalOpen(false)}
            aria-hidden="true"
          />
          <form
            onSubmit={handlePasswordChange}
            className="modal-pop relative z-10 w-full max-w-md rounded-3xl border border-rule bg-sheet p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#202b43]">Change Password</h3>
              <button
                type="button"
                onClick={() => setIsPasswordModalOpen(false)}
                className="text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#202b43]">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 h-11 w-full rounded-xl border border-rule bg-paper px-3 text-sm text-ink focus:border-[#641c32] focus:bg-sheet focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#202b43]">New Password</label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="mt-1 h-11 w-full rounded-xl border border-rule bg-paper px-3 text-sm text-ink focus:border-[#641c32] focus:bg-sheet focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#202b43]">Confirm New Password</label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="mt-1 h-11 w-full rounded-xl border border-rule bg-paper px-3 text-sm text-ink focus:border-[#641c32] focus:bg-sheet focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsPasswordModalOpen(false)}
                className="min-h-[38px] rounded-xl border border-rule bg-paper px-4 text-xs font-medium text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#641c32] px-4 text-xs font-semibold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Update Password</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
