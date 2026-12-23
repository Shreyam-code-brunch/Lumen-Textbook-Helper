import {
  Activity,
  BookOpen,
  LayoutDashboard,
  Library,
  LineChart,
  MessageSquarePlus,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  X,
  Feather,
  Landmark,
  TrendingUp,
} from 'lucide-react';
import { AppView, AssistantSession, StudySet } from '../types/study';
import { formatSubjectLabel } from '../data/samples';

interface AppSidebarProps {
  activeView: AppView;
  isCollapsed: boolean;
  isMobileOpen: boolean;
  activeSet: StudySet | null;
  savedSets: StudySet[];
  sessions: AssistantSession[];
  activeSessionId: string;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onNavigateView: (view: AppView) => void;
  onOpenAssistantDrawer: (prefillPrompt?: string) => void;
  onSelectAssistantSession: (id: string) => void;
  onNewAssistantChat: () => void;
}

const SIDEBAR_NAV: { id: AppView; label: string; icon: typeof BookOpen }[] = [
  { id: 'studio', label: 'Study Studio', icon: BookOpen },
  { id: 'visuals', label: 'Visuals & Solver', icon: LineChart },
  { id: 'literature', label: 'Literature & Grammar', icon: Feather },
  { id: 'humanities', label: 'History & Geography', icon: Landmark },
  { id: 'commerce', label: 'Commerce & Economics', icon: TrendingUp },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'library', label: 'Document Library', icon: Library },
  { id: 'weakness', label: 'Weakness Detector', icon: Activity },
];

export function AppSidebar({
  activeView,
  isCollapsed,
  isMobileOpen,
  activeSet,
  savedSets,
  sessions,
  activeSessionId,
  onToggleCollapse,
  onCloseMobile,
  onNavigateView,
  onOpenAssistantDrawer,
  onSelectAssistantSession,
  onNewAssistantChat,
}: AppSidebarProps) {
  const activeBookTitle =
    activeSet?.topic ||
    (activeSet ? formatSubjectLabel(activeSet.subject) : null) ||
    savedSets[0]?.topic ||
    (savedSets[0] ? formatSubjectLabel(savedSets[0].subject) : null);

  const sidebarBody = (mobileMode: boolean) => (
    <div className="flex h-full flex-col justify-between overflow-y-auto px-3 py-4">
      <div className="space-y-5">
        {/* Top Collapse / Mobile Close Row */}
        <div className="flex items-center justify-between px-1">
          {(!isCollapsed || mobileMode) && (
            <span className="font-display text-xs font-bold tracking-[0.16em] text-[#641c32] uppercase">
              Workspace
            </span>
          )}
          {mobileMode ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation sidebar"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule text-ink-muted hover:text-ink cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-paper text-[#202b43] hover:border-[#d4af61] hover:text-[#641c32] cursor-pointer"
            >
              {isCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav aria-label="Sidebar workspace links" className="space-y-1">
          {SIDEBAR_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigateView(item.id);
                  if (mobileMode) onCloseMobile();
                }}
                title={isCollapsed && !mobileMode ? item.label : undefined}
                className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  isCollapsed && !mobileMode ? 'justify-center' : ''
                } ${
                  active
                    ? 'bg-[#641c32] text-[#f5ebd7] shadow-xs'
                    : 'text-[#202b43] hover:bg-[#f5ebd7]/75 hover:text-[#641c32]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {(!isCollapsed || mobileMode) && (
                  <span className="truncate">{item.label}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Chatbot Section in Sidebar: Ask Lumen */}
        <div className="border-t border-rule pt-4">
          {isCollapsed && !mobileMode ? (
            <button
              type="button"
              onClick={() => onNavigateView('assistant')}
              title="Ask Lumen"
              aria-label="Open Ask Lumen"
              className={`flex w-full items-center justify-center rounded-xl border p-2.5 transition-colors cursor-pointer ${
                activeView === 'assistant'
                  ? 'border-[#d4af61] bg-[#641c32] text-[#f5ebd7]'
                  : 'border-[#d4af61]/60 bg-[#f5ebd7]/75 text-[#641c32] hover:bg-[#f5ebd7]'
              }`}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <div className="space-y-3 rounded-2xl border border-[#d4af61]/60 bg-gradient-to-br from-[#641c32] via-[#511528] to-[#3a0f1d] p-3.5 text-[#f5ebd7] shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold tracking-[0.16em] text-[#d4af61] uppercase">
                    Study Chat
                  </p>
                  <h3 className="font-display text-sm font-bold text-[#f5ebd7]">
                    Ask Lumen
                  </h3>
                </div>
                <Sparkles className="h-4 w-4 shrink-0 text-[#d4af61]" aria-hidden="true" />
              </div>

              <p className="text-[11px] leading-relaxed text-[#f5ebd7]/80">
                {activeBookTitle
                  ? `Linked to: ${activeBookTitle}`
                  : 'Ask general questions or load a textbook to cite pages.'}
              </p>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onNavigateView('assistant');
                    if (mobileMode) onCloseMobile();
                  }}
                  className="flex-1 rounded-lg bg-[#d4af61] px-2.5 py-1.5 text-[11px] font-bold text-[#202b43] hover:bg-[#e2c27a] cursor-pointer"
                >
                  Open Chat
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNewAssistantChat();
                    onOpenAssistantDrawer();
                    if (mobileMode) onCloseMobile();
                  }}
                  title="Start a new chat"
                  aria-label="New Assistant Chat"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#d4af61]/50 bg-[#f5ebd7]/10 text-[#f5ebd7] hover:bg-[#f5ebd7]/20 cursor-pointer"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Quick Suggested Prompts right in the sidebar */}
              <div className="space-y-1 border-t border-[#f5ebd7]/15 pt-2.5">
                <p className="text-[10px] font-medium text-[#d4af61]">Quick Ask</p>
                {['Explain this chapter simply.', 'Give me a practice quiz.'].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => {
                      onOpenAssistantDrawer(q);
                      if (mobileMode) onCloseMobile();
                    }}
                    className="block w-full truncate rounded-lg bg-[#f5ebd7]/10 px-2.5 py-1.5 text-left text-[11px] text-[#f5ebd7]/90 hover:bg-[#f5ebd7]/20 cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {/* Recent Chat History Threads */}
              {sessions.length > 0 && (
                <div className="space-y-1 border-t border-[#f5ebd7]/15 pt-2.5">
                  <p className="text-[10px] font-medium text-[#d4af61]">Recent Chats</p>
                  <div className="max-h-36 space-y-1 overflow-y-auto pr-0.5">
                    {sessions.slice(0, 5).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          onSelectAssistantSession(s.id);
                          onNavigateView('assistant');
                          if (mobileMode) onCloseMobile();
                        }}
                        className={`block w-full truncate rounded-lg px-2 py-1 text-left text-[11px] transition-colors cursor-pointer ${
                          s.id === activeSessionId && activeView === 'assistant'
                            ? 'bg-[#f5ebd7] font-semibold text-[#641c32]'
                            : 'text-[#f5ebd7]/80 hover:bg-[#f5ebd7]/12'
                        }`}
                      >
                        {s.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {(!isCollapsed || mobileMode) && (
        <div className="mt-4 border-t border-rule pt-3 text-[11px] text-ink-muted">
          <p className="truncate font-medium text-[#202b43]">
            {savedSets.length} saved {savedSets.length === 1 ? 'book' : 'books'} in Library
          </p>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop persistent collapsible sidebar */}
      <aside
        aria-label="Lumen Workspace Sidebar"
        className={`no-print hidden lg:block shrink-0 border-r border-rule/90 bg-sheet/85 backdrop-blur-xs transition-all duration-200 ${
          isCollapsed ? 'w-16' : 'w-68'
        }`}
      >
        <div className="sticky top-16 h-[calc(100vh-4rem)]">{sidebarBody(false)}</div>
      </aside>

      {/* Mobile slide-over sidebar drawer */}
      {isMobileOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation sidebar"
        >
          <div
            className="backdrop-fade fixed inset-0 bg-[#202b43]/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-rule bg-sheet shadow-2xl">
            {sidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
}
