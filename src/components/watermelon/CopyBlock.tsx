import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, RotateCcw } from 'lucide-react';

export type CopyBlockType = 'PROMPT' | 'BASH' | 'JSON / MCP CONFIG';

interface CopyBlockProps {
  title?: string;
  content: string;
  language?: CopyBlockType;
  maxCollapsedLines?: number;
  className?: string;
}

const VARIABLE_PATTERN = /\{\{([A-Za-z0-9_.-]+)\}\}/g;

export function extractTemplateVariables(content: string): string[] {
  const seen = new Set<string>();
  const matches = content.matchAll(VARIABLE_PATTERN);
  for (const match of matches) {
    const varName = match[1]?.trim();
    if (varName) {
      seen.add(varName);
    }
  }
  return Array.from(seen);
}

export function interpolateTemplateVariables(
  content: string,
  values: Record<string, string>,
): string {
  return content.replace(VARIABLE_PATTERN, (fullMatch, varName: string) => {
    const replacement = values[varName];
    return replacement && replacement.length > 0 ? replacement : fullMatch;
  });
}

export function inferCopyBlockType(
  content: string,
  title = '',
): CopyBlockType {
  const trimmed = content.trim();
  const lowerTitle = title.toLowerCase();

  if (
    lowerTitle.includes('mcp') ||
    lowerTitle.includes('json') ||
    ((trimmed.startsWith('{') || trimmed.startsWith('[')) &&
      (trimmed.includes('"') || trimmed.includes('mcpServers')))
  ) {
    return 'JSON / MCP CONFIG';
  }

  if (
    lowerTitle.includes('bash') ||
    lowerTitle.includes('cli') ||
    lowerTitle.includes('docker') ||
    lowerTitle.includes('quickstart') ||
    /^(git |npm |npx |pnpm |yarn |docker |curl |export |pip |uv |ollama |brew )/.test(
      trimmed,
    )
  ) {
    return 'BASH';
  }

  return 'PROMPT';
}

function legacyExecCommandCopy(text: string): void {
  if (typeof document === 'undefined') return;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    document.execCommand('copy');
  } finally {
    document.body.removeChild(textarea);
  }
}

async function copyToClipboard(text: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fallback for non-HTTPS or sandboxed environments
    }
  }
  legacyExecCommandCopy(text);
}

const BADGE_CLASSES: Record<CopyBlockType, string> = {
  PROMPT:
    'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  BASH: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  'JSON / MCP CONFIG':
    'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300',
};

export function CopyBlock({
  title,
  content,
  language,
  maxCollapsedLines = 12,
  className = '',
}: CopyBlockProps) {
  const [variables, setVariables] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const timerRef = useRef<number | null>(null);

  const detectedLanguage = useMemo(
    () => language ?? inferCopyBlockType(content, title),
    [content, language, title],
  );

  const variableNames = useMemo(
    () => extractTemplateVariables(content),
    [content],
  );

  const resolvedContent = useMemo(
    () => interpolateTemplateVariables(content, variables),
    [content, variables],
  );

  const lines = useMemo(() => resolvedContent.split(/\r?\n/), [resolvedContent]);
  const isLongPrompt = lines.length > maxCollapsedLines;
  const visibleText =
    isLongPrompt && !expanded
      ? lines.slice(0, maxCollapsedLines).join('\n')
      : resolvedContent;

  const hasAnyFilledVariable = variableNames.some(
    (name) => (variables[name] ?? '').length > 0,
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    await copyToClipboard(resolvedContent);
    setCopied(true);
    if (timerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(timerRef.current);
    }
    if (typeof window !== 'undefined') {
      timerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    }
  };

  return (
    <div
      className={`overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] ${className}`}
    >
      {/* Top Bar: Type Badge, Optional Title, Single-Click Copy Button */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)]/70 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 font-mono-code text-[10px] font-semibold tracking-wider uppercase ${BADGE_CLASSES[detectedLanguage]}`}
          >
            {detectedLanguage}
          </span>
          {title && (
            <h3 className="truncate text-xs font-semibold text-[var(--ink-primary)] sm:text-sm">
              {title}
            </h3>
          )}
        </div>

        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? 'Copied to clipboard' : `Copy ${title || detectedLanguage}`}
          className={`tactile-press inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ink-primary)] focus-visible:outline-none ${
            copied
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]'
          }`}
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Interactive Variable Fill-In Pills when {{VARIABLE}} placeholders exist */}
      {variableNames.length > 0 && (
        <div className="border-b border-[var(--border-subtle)] bg-[var(--surface-page)]/70 px-3.5 py-2.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="font-mono-code text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              Fill Variables ({variableNames.length})
            </span>
            {hasAnyFilledVariable && (
              <button
                type="button"
                onClick={() => setVariables({})}
                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {variableNames.map((varName) => (
              <label
                key={varName}
                className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-1 text-xs focus-within:border-[var(--border-strong)]"
              >
                <span className="shrink-0 font-mono-code text-[10px] font-semibold text-[var(--ink-secondary)]">
                  {`{{${varName}}}`}
                </span>
                <input
                  type="text"
                  value={variables[varName] ?? ''}
                  onChange={(e) =>
                    setVariables((prev) => ({
                      ...prev,
                      [varName]: e.target.value,
                    }))
                  }
                  placeholder={varName.toLowerCase().replace(/_/g, ' ')}
                  aria-label={`Value for ${varName}`}
                  className="w-28 min-w-0 bg-transparent text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none sm:w-36"
                />
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Prompt / Code Body */}
      <div className="relative p-3.5">
        <pre className="overflow-x-auto font-mono-code text-xs leading-relaxed whitespace-pre-wrap break-words text-[var(--ink-primary)]">
          <code>{visibleText}</code>
        </pre>

        {isLongPrompt && (
          <div className="mt-3 flex justify-end border-t border-[var(--border-subtle)]/70 pt-2">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              {expanded ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Collapse ({lines.length} lines)</span>
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Expand ({lines.length} lines)</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
