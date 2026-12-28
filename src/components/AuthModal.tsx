import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import {
  ArrowRight,
  Cloud,
  Loader2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { OutputLanguage } from '../types/study';

export interface UserProfileData {
  userId: string;
  fullName: string;
  email: string;
  createdAt: string;
  photoURL?: string;
  isCloud?: boolean;
  emailVerified?: boolean;
  providerIds?: string[];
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const user = cred.user;
      const profile: UserProfileData = {
        userId: user.uid,
        fullName: (user.displayName || user.email?.split('@')[0] || 'Student').trim(),
        email: (user.email || '').trim().toLowerCase(),
        photoURL: user.photoURL || undefined,
        createdAt: user.metadata.creationTime
          ? new Date(user.metadata.creationTime).toISOString().split('T')[0]
          : new Date().toISOString().split('T')[0],
        isCloud: true,
        emailVerified: Boolean(user.emailVerified),
        providerIds: user.providerData.map((p) => p.providerId),
      };
      persistStoredProfile(profile);
      onNotify('ok', `Signed in as ${profile.fullName}. Syncing your study library...`);
      onSuccess(profile);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg('Sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg('Browser blocked the sign-in popup. Please allow popups for this site and try again.');
      } else if (code === 'auth/unauthorized-domain') {
        setErrorMsg('This preview domain is not authorized in Firebase Authentication settings yet.');
      } else if (code === 'auth/network-request-failed') {
        setErrorMsg('Network error while connecting to Google. Check your connection and retry.');
      } else {
        setErrorMsg('Could not sign in with Google right now. Please try again.');
      }
      onNotify('error', 'Google sign-in did not complete.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to Lumen"
    >
      <div
        className="backdrop-fade fixed inset-0 bg-[#202b43]/50 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="modal-pop relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-rule bg-sheet p-6 shadow-2xl sm:p-8">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="absolute top-4 right-4 inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-paper hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        {/* Brand header */}
        <div className="text-center">
          <img
            src="/pwa-192x192.png"
            alt="Lumen logo"
            className="mx-auto h-12 w-12 rounded-2xl object-cover shadow-md"
          />
          <h2 className="font-display mt-3 text-2xl font-bold tracking-tight text-[#202b43] dark:text-[#f3f0e8]">
            {initialMode === 'signup' ? 'Sync Your Lumen Account' : 'Welcome back to Lumen'}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
            Sign in with Google to back up and sync your saved study sets, scratch notes, streaks, and Ask Lumen chats across devices.
          </p>
        </div>

        {/* Sync benefits */}
        <div className="mt-5 space-y-2 rounded-2xl border border-rule/80 bg-paper/70 p-4 text-xs text-[#202b43] dark:text-[#f3f0e8]">
          <div className="flex items-start gap-2.5">
            <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
            <span>Automatic cloud sync for Study Notes, Flashcards, Quiz history &amp; Quick Scratch Notes</span>
          </div>
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#9c7426] dark:text-[#f0c96e]" aria-hidden="true" />
            <span>Any local study sets saved on this device are merged safely when you sign in</span>
          </div>
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-ok" aria-hidden="true" />
            <span>Private account data protected by verified owner-only cloud rules</span>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-xl border border-coral-err/30 bg-coral-soft px-3.5 py-2.5 text-xs font-medium text-coral-err">
            {errorMsg}
          </div>
        )}

        <div className="mt-6 space-y-3">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void handleGoogleSignIn()}
            className="btn-glow inline-flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#641c32] px-4 py-3 text-sm font-bold text-[#f5ebd7] transition-colors hover:bg-[#481224] disabled:opacity-65 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-[#d4af61]" aria-hidden="true" />
                <span>Connecting to Google...</span>
              </>
            ) : (
              <>
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#F5EBD7"
                    d="M21.8 12.23c0-.68-.06-1.36-.18-2.02H12v3.83h5.5a4.7 4.7 0 0 1-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.46z"
                  />
                  <path
                    fill="#D4AF61"
                    d="M12 22c2.76 0 5.08-.91 6.77-2.47l-3.3-2.56c-.92.62-2.09.98-3.47.98-2.66 0-4.92-1.8-5.73-4.22H2.86v2.64A10 10 0 0 0 12 22z"
                  />
                  <path
                    fill="#F5EBD7"
                    d="M6.27 13.73a6 6 0 0 1 0-3.46V7.63H2.86a10 10 0 0 0 0 8.74l3.41-2.64z"
                  />
                  <path
                    fill="#D4AF61"
                    d="M12 6.05c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.07 2.99 14.76 2 12 2a10 10 0 0 0-9.14 5.63l3.41 2.64C7.08 7.85 9.34 6.05 12 6.05z"
                  />
                </svg>
                <span>Continue with Google</span>
                <ArrowRight className="h-4 w-4 text-[#d4af61]" aria-hidden="true" />
              </>
            )}
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[40px] w-full items-center justify-center rounded-xl border border-rule bg-paper px-4 py-2 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61] cursor-pointer"
            >
              Continue Locally on This Device
            </button>
          )}
        </div>

        <p className="mt-4 text-center text-[11px] text-ink-muted">
          You can use all study tools offline without signing in; Google sign-in enables multi-device cloud backup.
        </p>
      </div>
    </div>
  );
}
