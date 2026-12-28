import { useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Check, Copy } from 'lucide-react';

interface MarkdownMathProps {
  content: string;
  className?: string;
}

function CodeBlock({
  language,
  code,
}: {
  language: string;
  code: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures silently
    }
  };

  return (
    <div className="my-2.5 overflow-hidden rounded-xl border border-[#d4af61]/30 bg-[#141c2e] text-[#f5ebd7]">
      <div className="flex items-center justify-between border-b border-[#f5ebd7]/10 bg-[#202b43] px-3 py-1.5 text-[11px]">
        <span className="font-mono font-semibold text-[#d4af61] uppercase">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-[#f5ebd7]/80 hover:bg-[#f5ebd7]/10 dark:hover:bg-[#2b251b]/10 hover:text-[#f5ebd7] cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[#d4af61]" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 text-xs leading-relaxed font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownMath({ content, className = '' }: MarkdownMathProps) {
  return (
    <div className={`lumen-markdown space-y-2.5 text-sm leading-relaxed text-[#202b43] dark:text-[#f3f0e8] ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          h1: ({ children }: { children?: ReactNode }) => (
            <h3 className="font-display mt-3 text-base font-bold text-[#641c32] dark:text-[#f4a4b8]">{children}</h3>
          ),
          h2: ({ children }: { children?: ReactNode }) => (
            <h3 className="font-display mt-2.5 text-base font-bold text-[#641c32] dark:text-[#f4a4b8]">{children}</h3>
          ),
          h3: ({ children }: { children?: ReactNode }) => (
            <h4 className="font-display mt-2 text-sm font-bold text-[#641c32] dark:text-[#f4a4b8]">{children}</h4>
          ),
          p: ({ children }: { children?: ReactNode }) => (
            <p className="leading-relaxed">{children}</p>
          ),
          ul: ({ children }: { children?: ReactNode }) => (
            <ul className="list-disc space-y-1 pl-5 marker:text-[#641c32]">{children}</ul>
          ),
          ol: ({ children }: { children?: ReactNode }) => (
            <ol className="list-decimal space-y-1 pl-5 marker:font-semibold marker:text-[#641c32]">
              {children}
            </ol>
          ),
          li: ({ children }: { children?: ReactNode }) => <li className="leading-relaxed">{children}</li>,
          strong: ({ children }: { children?: ReactNode }) => (
            <strong className="font-semibold text-[#202b43] dark:text-[#f3f0e8]">{children}</strong>
          ),
          blockquote: ({ children }: { children?: ReactNode }) => (
            <blockquote className="rounded-lg border border-[#d4af61]/45 bg-[#f5ebd7]/50 dark:bg-[#231f17]/50 px-3.5 py-2 text-xs italic text-[#202b43]/90 dark:text-[#eef0f6]">
              {children}
            </blockquote>
          ),
          table: ({ children }: { children?: ReactNode }) => (
            <div className="my-2 overflow-x-auto rounded-xl border border-rule">
              <table className="w-full border-collapse text-left text-xs">{children}</table>
            </div>
          ),
          thead: ({ children }: { children?: ReactNode }) => (
            <thead className="bg-[#f5ebd7]/75 dark:bg-[#231f17]/75 font-semibold text-[#641c32] dark:text-[#f4a4b8]">{children}</thead>
          ),
          th: ({ children }: { children?: ReactNode }) => (
            <th className="border-b border-rule px-3 py-2">{children}</th>
          ),
          td: ({ children }: { children?: ReactNode }) => (
            <td className="border-b border-rule/70 px-3 py-2">{children}</td>
          ),
          code: ({ className: codeClass, children }) => {
            const raw = String(children ?? '').replace(/\n$/, '');
            const match = /language-([\w-]+)/.exec(codeClass || '');
            const isBlock = Boolean(match) || raw.includes('\n');
            if (isBlock) {
              return <CodeBlock language={match?.[1] || 'code'} code={raw} />;
            }
            return (
              <code className="rounded bg-[#f5ebd7] dark:bg-[#231f17] px-1.5 py-0.5 font-mono text-[12px] font-medium text-[#641c32] dark:text-[#f4a4b8]">
                {children}
              </code>
            );
          },
          pre: ({ children }: { children?: ReactNode }) => <>{children}</>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
