import { ArrowLeft, Bookmark, Menu } from 'lucide-react';
import { AppView } from '../types/study';

interface HeaderProps {
  activeView: AppView;
  savedCount: number;
  onChangeView: (view: AppView) => void;
  onOpenSaved: () => void;
  onOpenMobileSidebar: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'studio', label: 'Studio' },
  { id: 'visuals', label: 'Visuals & Solver' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'library', label: 'Library' },
  { id: 'weakness', label: 'Weakness' },
  { id: 'assistant', label: 'Ask Lumen' },
];

const SUBJECT_DESKS: { id: AppView; label: string; short: string }[] = [
  { id: 'literature', label: 'Literature & Grammar', short: 'Literature' },
  { id: 'humanities', label: 'History & Geography', short: 'History & Geo' },
  { id: 'commerce', label: 'Commerce & Economics', short: 'Commerce' },
];

export function Header({
  activeView,
  savedCount,
  onChangeView,
  onOpenSaved,
  onOpenMobileSidebar,
}: HeaderProps) {
  const activeSubjectDesk = SUBJECT_DESKS.find((d) => d.id === activeView) || null;
  const isDashboardSectionActive = activeView === 'dashboard' || Boolean(activeSubjectDesk);

  return (
    <header className="no-print sticky top-0 z-30 border-b border-rule/90 bg-paper/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open workspace sidebar"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rule bg-sheet text-[#641c32] hover:border-[#d4af61] lg:hidden cursor-pointer"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onChangeView('studio')}
            className="font-display whitespace-nowrap shrink-0 text-lg font-bold tracking-tight text-[#641c32] hover:text-[#481224] transition-colors lumen-heading-shadow cursor-pointer"
          >
            Lumen
          </button>
        </div>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium text-ink-muted"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.id === 'dashboard' ? isDashboardSectionActive : activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#641c32] font-semibold text-[#641c32]'
                    : 'border-transparent hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onOpenSaved}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-rule bg-sheet px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-[#d4af61] hover:bg-[#f8efd6]/55 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Bookmark className="h-4 w-4 text-[#641c32] shrink-0" aria-hidden="true" />
          <span>Saved</span>
          {savedCount > 0 && (
            <span className="font-mono text-xs text-ink-muted tabular-nums">({savedCount})</span>
          )}
        </button>
      </div>

      {/* Compact mobile view switcher */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-1 overflow-x-auto border-t border-rule/70 bg-paper px-3 py-1.5"
      >
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.id === 'dashboard' ? isDashboardSectionActive : activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeView(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#641c32] text-[#f5ebd7]'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Option B slim breadcrumb bar when viewing a Subject Desk inside Dashboard */}
      {activeSubjectDesk && (
        <div className="border-t border-rule/80 bg-[#f8efd6]/65">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6 lg:px-8">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[#202b43]">
              <button
                type="button"
                onClick={() => onChangeView('dashboard')}
                className="inline-flex items-center gap-1.5 font-semibold text-[#202b43] hover:text-[#641c32] whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Back to Dashboard</span>
              </button>
              <span aria-hidden="true" className="text-ink-muted/60">/</span>
              <span className="hidden sm:inline text-ink-muted whitespace-nowrap">
                Subject Desks
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-ink-muted/60">/</span>
              <span className="font-semibold text-[#641c32] whitespace-nowrap">
                {activeSubjectDesk.label}
              </span>
            </nav>

            <div className="flex items-center gap-1.5 overflow-x-auto">
              <span className="hidden md:inline text-[11px] text-ink-muted mr-1 whitespace-nowrap">
                Switch subject:
              </span>
              {SUBJECT_DESKS.map((desk) => {
                const isCurrent = desk.id === activeView;
                return (
                  <button
                    key={desk.id}
                    type="button"
                    onClick={() => onChangeView(desk.id)}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-[#641c32] text-[#f5ebd7]'
                        : 'text-[#202b43]/80 hover:bg-sheet hover:text-[#641c32]'
                    }`}
                  >
                    {desk.short}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

