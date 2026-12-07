import { useEffect, useState } from 'react';
import { sanitizeHttpUrl } from '@shared/security';

interface ToolMonogramProps {
  name: string;
  slug: string;
  logoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
  priority?: boolean;
}

const PALETTE = [
  { bg: '#F1F5F9', fg: '#0F172A', border: '#E2E8F0' },
  { bg: '#F8FAFC', fg: '#1E293B', border: '#E2E8F0' },
  { bg: '#F3F4F6', fg: '#111827', border: '#E5E7EB' },
  { bg: '#EFF6FF', fg: '#1E3A8A', border: '#DBEAFE' },
  { bg: '#ECFDF5', fg: '#064E3B', border: '#D1FAE5' },
  { bg: '#FEF3C7', fg: '#78350F', border: '#FDE68A' },
  { bg: '#F5F3FF', fg: '#312E81', border: '#E0E7FF' },
] as const;

function hashSlug(slug: string): number {
  let hash = 0;
  for (let i = 0; i < slug.length; i += 1) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  }
  return hash % PALETTE.length;
}

function getInitials(name: string): string {
  const words = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'AI';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function ToolMonogram({
  name,
  slug,
  logoUrl,
  size = 'md',
  priority = false,
}: ToolMonogramProps) {
  const [imgError, setImgError] = useState(false);
  const safeLogoUrl = sanitizeHttpUrl(logoUrl);

  useEffect(() => {
    setImgError(false);
  }, [safeLogoUrl]);

  const px = size === 'lg' ? 56 : size === 'sm' ? 32 : 44;
  const sizeClass =
    size === 'lg'
      ? 'h-14 w-14 rounded-2xl text-lg'
      : size === 'sm'
        ? 'h-8 w-8 rounded-lg text-xs'
        : 'h-11 w-11 rounded-xl text-sm';

  if (safeLogoUrl && !imgError) {
    return (
      <div
        className={`${sizeClass} shrink-0 overflow-hidden border border-[#E5E7EB] bg-white flex items-center justify-center`}
      >
        <img
          src={safeLogoUrl}
          alt={`${name} official app icon`}
          width={px}
          height={px}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          className="h-full w-full object-cover"
          onError={() => setImgError(true)}
        />
      </div>
    );
  }

  const tone = PALETTE[hashSlug(slug)];
  const initials = getInitials(name);

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} shrink-0 flex items-center justify-center font-semibold tracking-tight select-none`}
      style={{
        backgroundColor: tone.bg,
        color: tone.fg,
        border: `1px solid ${tone.border}`,
      }}
    >
      {initials}
    </div>
  );
}
