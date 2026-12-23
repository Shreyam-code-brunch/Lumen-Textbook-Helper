import { useState } from 'react';
import {
  BookOpen,
  Mail,
  Lock,
  User,
  ArrowRight,
  ShieldCheck,
  Eye,
  EyeOff,
  Sparkles,
} from 'lucide-react';
import { OutputLanguage } from '../types/study';

export interface UserProfileData {
  userId: string;
  fullName: string;
  email: string;
  createdAt: string;
}

interface AuthModalProps {
  initialMode?: 'login' | 'signup';
  language: OutputLanguage;
  onSuccess: (profile: UserProfileData) => void;
  onClose?: () => void;
  onNotify: (kind: 'ok' | 'error', message: string) => void;
}

const STORAGE_PROFILE_KEY = 'lumen_user_profile_v1';

export function loadStoredProfile(): UserProfileData | null {
  try {
    const raw = localStorage.getItem(STORAGE_PROFILE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (p && typeof p.userId === 'string' && typeof p.email === 'string') {
      return p;
    }
  } catch {
    // ignore
  }
  return null;
}

export function persistStoredProfile(profile: UserProfileData | null): void {
  try {
    if (!profile) {
      localStorage.removeItem(STORAGE_PROFILE_KEY);
    } else {
      localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(profile));
    }
  } catch {
    // ignore
  }
}

export function AuthModal({
  initialMode = 'login',
  language: _language,
  onSuccess,
  onClose,
  onNotify,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim();

    if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      onNotify('error', 'Please enter a valid email address.');
      return;
    }
    if (!password || password.length < 6) {
      onNotify('error', 'Password must be at least 6 characters long.');
      return;
    }

    if (mode === 'signup') {
      if (!cleanName) {
        onNotify('error', 'Please enter your full name.');
        return;
      }
      if (password !== confirmPassword) {
        onNotify('error', 'Passwords do not match. Please check and try again.');
        return;
      }
    }

    setIsSubmitting(true);
    window.setTimeout(() => {
      setIsSubmitting(false);
      const uniqueId = `lumen-uid-${Math.random().toString(36).slice(2, 8)}`;
      const profile: UserProfileData = {
        userId: uniqueId,
        fullName: cleanName || cleanEmail.split('@')[0],
        email: cleanEmail,
        createdAt: new Date().toISOString().split('T')[0],
      };
      persistStoredProfile(profile);
      onNotify('ok', mode === 'signup' ? 'Account created successfully! Welcome to Lumen.' : 'Logged in successfully.');
      onSuccess(profile);
    }, 450);
  };

  const handleForgot = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      onNotify('error', 'Please enter your account email address for recovery.');
      return;
    }
    setIsSubmitting(true);
    window.setTimeout(() => {
      setIsSubmitting(false);
      setForgotSent(true);
      onNotify('ok', 'Password recovery link sent to your email (Prototype simulation).');
    }, 400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="User Authentication"
    >
      <div
        className="backdrop-fade fixed inset-0 bg-[#202b43]/50 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="modal-pop relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-rule bg-sheet p-6 shadow-2xl sm:p-8">
        {/* Brand header */}
        <div className="text-center">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#641c32] text-[#f5ebd7] shadow-md">
            <BookOpen className="h-6 w-6 text-[#d4af61]" aria-hidden="true" />
          </div>
          <h2 className="font-display mt-3 text-2xl font-bold tracking-tight text-[#202b43]">
            {mode === 'signup'
              ? 'Create your Lumen Account'
              : mode === 'forgot'
                ? 'Reset Password'
                : 'Welcome back to Lumen'}
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            {mode === 'signup'
              ? 'Join the AI-powered textbook study platform'
              : mode === 'forgot'
                ? 'Enter your email to receive recovery instructions'
                : 'Sign in to access your saved notes, flashcards and progress'}
          </p>
        </div>

        {mode === 'forgot' ? (
          <form onSubmit={handleForgot} className="mt-6 space-y-4">
            {forgotSent ? (
              <div className="rounded-2xl border border-emerald-ok/30 bg-emerald-soft p-4 text-center">
                <ShieldCheck className="mx-auto h-8 w-8 text-emerald-ok" />
                <p className="mt-2 text-xs font-semibold text-[#202b43]">Recovery email sent!</p>
                <p className="mt-1 text-xs text-ink-muted">
                  Check your inbox for password reset instructions.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setForgotSent(false);
                  }}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#641c32] hover:underline cursor-pointer"
                >
                  Return to Login
                </button>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[#202b43]">Email Address</label>
                  <div className="relative mt-1">
                    <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@university.edu"
                      className="h-11 w-full rounded-xl border border-rule bg-paper pl-10 pr-3 text-sm text-ink focus:border-[#641c32] focus:bg-sheet focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-glow inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#641c32] px-4 py-3 text-xs font-bold text-[#f5ebd7] hover:bg-[#481224] disabled:opacity-60 cursor-pointer"
                >
                  <span>{isSubmitting ? 'Sending Link...' : 'Send Recovery Link'}</span>
                  <ArrowRight className="h-4 w-4 text-[#d4af61]" />
                </button>

                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className="text-xs font-semibold text-[#641c32] hover:underline cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                </div>
              </>
            )}
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold text-[#202b43]">Full Name</label>
                <div className="relative mt-1">
                  <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Johnson"
                    className="h-11 w-full rounded-xl border border-rule bg-paper pl-10 pr-3 text-sm text-ink focus:border-[#641c32] focus:bg-sheet focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#202b43]">Email Address</label>
              <div className="relative mt-1">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@university.edu"
                  className="h-11 w-full rounded-xl border border-rule bg-paper pl-10 pr-3 text-sm text-ink focus:border-[#641c32] focus:bg-sheet focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-[#202b43]">Password</label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => setMode('forgot')}
                    className="text-[11px] font-semibold text-[#641c32] hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                )}
              </div>
              <div className="relative mt-1">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="h-11 w-full rounded-xl border border-rule bg-paper pl-10 pr-10 text-sm text-ink focus:border-[#641c32] focus:bg-sheet focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold text-[#202b43]">Confirm Password</label>
                <div className="relative mt-1">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="h-11 w-full rounded-xl border border-rule bg-paper pl-10 pr-3 text-sm text-ink focus:border-[#641c32] focus:bg-sheet focus:outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-glow inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#641c32] px-4 py-3 text-xs font-bold text-[#f5ebd7] hover:bg-[#481224] disabled:opacity-60 cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-[#d4af61]" />
              <span>
                {isSubmitting
                  ? 'Please wait...'
                  : mode === 'signup'
                    ? 'Create Account'
                    : 'Sign In'}
              </span>
              <ArrowRight className="h-4 w-4 text-[#d4af61]" />
            </button>

            <div className="text-center pt-3 border-t border-rule/80">
              {mode === 'login' ? (
                <p className="text-xs text-ink-muted">
                  Don't have an account?{' '}
                  <button
                    type="button"
                    onClick={() => setMode('signup')}
                    className="font-bold text-[#641c32] hover:underline cursor-pointer"
                  >
                    Create Account
                  </button>
                </p>
              ) : (
                <p className="text-xs text-ink-muted">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className="font-bold text-[#641c32] hover:underline cursor-pointer"
                  >
                    Sign In
                  </button>
                </p>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
