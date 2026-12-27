import { useState, type ComponentType } from 'react';
import {
  Bookmark,
  Menu,
  X,
  Home,
  LayoutGrid,
  BookOpen,
  Atom,
  BarChart3,
  User as UserIcon,
  LogIn,
} from 'lucide-react';
import { AppView } from '../types/study';
import { UserProfileData } from './AuthModal';
import { AskLumenChatIcon } from './LumenAssistantPanel';
import { PWAInstallButton } from './PWAInstallButton';

export interface TopHeaderProps {
  activeView: AppView;
  savedCount: number;
  userProfile: UserProfileData | null;
  onChangeView: (view: AppView) => void;
  onOpenSaved: () => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
}

type NavIconComponent = ComponentType<{ className?: string }>;

const PRIMARY_NAV_ITEMS: { id: AppView; label: string; icon: NavIconComponent }[] = [
  { id: 'studio', label: 'Home', icon: Home },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { id: 'library', label: 'Study Notes', icon: BookOpen },
  { id: 'visuals', label: 'Visuals', icon: Atom },
  { id: 'weakness', label: 'My Progress', icon: BarChart3 },
  { id: 'assistant', label: 'Ask Lumen', icon: AskLumenChatIcon },
];

export function TopHeader({
  activeView,
  savedCount,
  userProfile,
  onChangeView,
  onOpenSaved,
  onOpenAuth,
}: TopHeaderProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <header className="no-print sticky top-0 z-40 w-full overflow-x-clip border-b border-rule/90 bg-paper/95 backdrop-blur-md shadow-xs transition-all">
      <div className="mx-auto flex h-16 sm:h-18 max-w-7xl items-center justify-between gap-2 sm:gap-4 px-2.5 sm:px-6 lg:px-8">
        {/* Left: Logo & Brand Name */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((p) => !p)}
            aria-label="Toggle mobile menu"
            aria-expanded={isMobileMenuOpen}
            className="inline-flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl border border-rule bg-sheet text-[#641c32] hover:border-[#d4af61] lg:hidden cursor-pointer"
          >
            {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              onChangeView('studio');
              setIsMobileMenuOpen(false);
            }}
            className="group flex min-w-0 items-center gap-2 sm:gap-2.5 text-left cursor-pointer"
          >
            <img
              src="/pwa-192x192.png"
              alt="Lumen logo"
              className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-xl object-cover shadow-sm transition-transform group-hover:scale-105"
            />
            <div className="min-w-0">
              <span className="font-display block text-base sm:text-lg leading-tight font-bold tracking-tight text-[#641c32] lumen-heading-shadow">
                Lumen
              </span>
              <span className="hidden sm:block font-mono text-[9px] tracking-wider text-ink-muted uppercase">
                Textbook Helper
              </span>
            </div>
          </button>
        </div>

        {/* Center: Navigation Links */}
        <nav
          aria-label="Main Navigation"
          className="hidden lg:flex items-center gap-1 rounded-2xl border border-rule/80 bg-sheet p-1.5 shadow-xs"
        >
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            const isAskLumen = item.id === 'assistant';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onChangeView(item.id);
                  setIsMobileMenuOpen(false);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 xl:px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#641c32] text-[#f5ebd7] shadow-xs'
                    : isAskLumen
                    ? 'text-[#641c32] hover:bg-[#f8efd6]/70 hover:text-[#481224]'
                    : 'text-ink-muted hover:bg-paper hover:text-[#202b43]'
                }`}
              >
                {isAskLumen ? (
                  <span className="relative inline-flex shrink-0 items-center justify-center">
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute -inset-0.5 rounded-full blur-[4px] ${
                        isActive ? 'bg-[#f5d06c]/45' : 'bg-[#e8bf5a]/35'
                      }`}
                    />
                    <Icon
                      className={`relative h-4 w-4 shrink-0 ${
                        isActive ? 'text-[#f0d896]' : 'text-[#641c32]'
                      }`}
                    />
                  </span>
                ) : (
                  <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#d4af61]' : ''}`} />
                )}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Install, Saved Drawer & Login / User Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <PWAInstallButton variant="header" />
          <button
            type="button"
            onClick={onOpenSaved}
            aria-label={savedCount > 0 ? `Saved items (${savedCount})` : 'Saved items'}
            className="inline-flex min-h-[36px] sm:min-h-[40px] items-center gap-1.5 sm:gap-2 rounded-xl border border-rule bg-sheet px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold text-ink transition-colors hover:border-[#d4af61] hover:bg-[#f8efd6]/55 whitespace-nowrap cursor-pointer"
          >
            <Bookmark className="h-4 w-4 text-[#641c32] shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Saved</span>
            {savedCount > 0 && (
              <span className="font-mono text-[11px] sm:text-xs text-ink-muted tabular-nums">({savedCount})</span>
            )}
          </button>

          {userProfile ? (
            <button
              type="button"
              onClick={() => {
                onChangeView('profile' as AppView);
                setIsMobileMenuOpen(false);
              }}
              aria-label={`My profile (${userProfile.fullName})`}
              className={`inline-flex min-h-[36px] sm:min-h-[40px] items-center gap-2 rounded-xl border px-2 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeView === ('profile' as AppView)
                  ? 'border-[#641c32] bg-[#641c32] text-[#f5ebd7]'
                  : 'border-rule bg-sheet text-[#202b43] hover:border-[#d4af61]'
              }`}
            >
              {userProfile.photoURL ? (
                <img
                  src={userProfile.photoURL}
                  alt={userProfile.fullName}
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#f8efd6] text-[10px] font-bold text-[#641c32]">
                  {userProfile.fullName[0]?.toUpperCase() || 'U'}
                </div>
              )}
              <span className="hidden sm:inline truncate max-w-[100px]">{userProfile.fullName}</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                aria-label="Login"
                className="inline-flex h-9 w-9 sm:h-auto sm:w-auto sm:min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-rule bg-sheet sm:px-3.5 sm:py-2 text-xs font-semibold text-[#202b43] hover:border-[#641c32] cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5 text-[#641c32]" aria-hidden="true" />
                <span className="hidden sm:inline">Login</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="btn-glow inline-flex min-h-[36px] sm:min-h-[40px] items-center gap-1 rounded-xl bg-[#641c32] px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs font-bold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer whitespace-nowrap"
              >
                <span>Sign Up</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {isMobileMenuOpen && (
        <nav
          aria-label="Mobile Navigation Drawer"
          className="modal-pop flex flex-col gap-1.5 border-t border-rule bg-sheet p-4 lg:hidden shadow-xl"
        >
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            const isAskLumen = item.id === 'assistant';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onChangeView(item.id);
                  setIsMobileMenuOpen(false);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#641c32] text-[#f5ebd7]'
                    : isAskLumen
                    ? 'bg-[#faf2e3] text-[#641c32] border border-[#d4af61]/45 hover:bg-[#f5ebd7]'
                    : 'text-[#202b43] hover:bg-paper hover:text-[#641c32]'
                }`}
              >
                {isAskLumen ? (
                  <span className="relative inline-flex shrink-0 items-center justify-center">
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute -inset-0.5 rounded-full blur-[4px] ${
                        isActive ? 'bg-[#f5d06c]/45' : 'bg-[#e8bf5a]/35'
                      }`}
                    />
                    <Icon
                      className={`relative h-4 w-4 shrink-0 ${
                        isActive ? 'text-[#f0d896]' : 'text-[#641c32]'
                      }`}
                    />
                  </span>
                ) : (
                  <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#d4af61]' : ''}`} />
                )}
                <span>{item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              onChangeView('profile' as AppView);
              setIsMobileMenuOpen(false);
            }}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-colors cursor-pointer ${
              activeView === ('profile' as AppView)
                ? 'bg-[#641c32] text-[#f5ebd7]'
                : 'text-[#202b43] hover:bg-paper hover:text-[#641c32]'
            }`}
          >
            <UserIcon className="h-4 w-4 shrink-0" />
            <span>My Profile</span>
          </button>

          <PWAInstallButton variant="menu" onAction={() => setIsMobileMenuOpen(false)} />

          {!userProfile && (
            <div className="mt-1 grid grid-cols-2 gap-2 border-t border-rule pt-3">
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onOpenAuth('login');
                }}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-rule bg-paper px-3 py-2 text-xs font-semibold text-[#202b43] hover:border-[#641c32] cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5 text-[#641c32]" aria-hidden="true" />
                <span>Login</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onOpenAuth('signup');
                }}
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#641c32] px-3 py-2 text-xs font-bold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
              >
                Sign Up
              </button>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
