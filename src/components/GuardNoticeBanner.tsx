import { ArrowRight, ShieldAlert, X } from 'lucide-react';
import { AppView, GuardNotice } from '../types/study';

interface GuardNoticeBannerProps {
  notice: GuardNotice;
  onDismiss: () => void;
  onNavigateView?: (view: AppView) => void;
}

function sectionToView(section?: string): AppView | null {
  if (!section) return null;
  const s = section.toLowerCase();
  if (s.includes('visual') || s.includes('solver')) return 'visuals';
  if (s.includes('literature') || s.includes('grammar')) return 'literature';
  if (s.includes('history') || s.includes('geography') || s.includes('humanit')) return 'humanities';
  if (s.includes('commerce') || s.includes('econom') || s.includes('account')) return 'commerce';
  if (s.includes('studio')) return 'studio';
  if (s.includes('assistant') || s.includes('lumen')) return 'assistant';
  return null;
}

export function GuardNoticeBanner({
  notice,
  onDismiss,
  onNavigateView,
}: GuardNoticeBannerProps) {
  const isVulgar = notice.reason === 'vulgar';
  const targetView = sectionToView(notice.suggestedSection);

  return (
    <div
      role="alert"
      className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#641c32]/35 dark:border-[#d9708e]/35 bg-[#fdf2f4] p-4"
    >
      <div className="flex items-start gap-2.5">
        <ShieldAlert className="mt-0.5 h-4 w-4 text-[#641c32] dark:text-[#f4a4b8] shrink-0" aria-hidden="true" />
        <div>
          <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
            {isVulgar ? 'Inappropriate Content Blocked' : 'Subject Barrier Notice'}
            {notice.detectedSubject ? ` · ${notice.detectedSubject}` : ''}
          </p>
          <p className="mt-0.5 text-sm leading-relaxed text-[#202b43] dark:text-[#f3f0e8]">{notice.message}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {!isVulgar && targetView && onNavigateView && (
          <button
            type="button"
            onClick={() => onNavigateView(targetView)}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#202b43] px-3 py-1.5 text-xs font-semibold text-[#f5ebd7] transition-colors hover:bg-[#172033] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Open {notice.suggestedSection}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notice"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-sheet text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
