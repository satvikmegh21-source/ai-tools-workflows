import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useLocation } from 'react-router-dom';
import type { EntryType, PricingModel, Tool, ToolCategory } from '@shared/types';
import { fetchCompareTools } from '@/api/client';

export const MAX_COMPARE_ITEMS = 4;
const COMPARE_STORAGE_KEY = 'koshai_compare_items_v1';

export interface CompareItemSummary {
  slug: string;
  name: string;
  category: ToolCategory | string;
  pricing_model: PricingModel | string;
  logo_url?: string | null;
  entry_type?: EntryType;
}

interface CompareContextValue {
  selectedItems: CompareItemSummary[];
  selectedSlugs: string[];
  isSelected: (slug: string) => boolean;
  toggleCompare: (tool: Tool | CompareItemSummary) => void;
  removeCompare: (slug: string) => void;
  clearCompare: () => void;
  notice: string | null;
  dismissNotice: () => void;
}

const CompareContext = createContext<CompareContextValue | null>(null);

function parseSlugsParam(raw: string | null): string[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter((s) => /^[a-z0-9][a-z0-9_-]*$/.test(s)),
    ),
  ).slice(0, MAX_COMPARE_ITEMS);
}

function toCompareSummary(tool: Tool | CompareItemSummary): CompareItemSummary {
  return {
    slug: tool.slug.trim().toLowerCase(),
    name: tool.name,
    category: tool.category,
    pricing_model: tool.pricing_model,
    logo_url: tool.logo_url ?? null,
    entry_type: tool.entry_type,
  };
}

export function CompareProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [selectedItems, setSelectedItems] = useState<CompareItemSummary[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(noticeTimerRef.current);
    }
    if (typeof window !== 'undefined') {
      noticeTimerRef.current = window.setTimeout(() => {
        setNotice(null);
      }, 3600);
    }
  }, []);

  const dismissNotice = useCallback(() => {
    setNotice(null);
  }, []);

  // Hydrate compare list deterministically on mount (SSR-safe): prefer URL ?compare= / ?tools=, fallback to sessionStorage.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let storedItems: CompareItemSummary[] = [];
    try {
      const raw = window.sessionStorage.getItem(COMPARE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          storedItems = parsed
            .filter(
              (item): item is CompareItemSummary =>
                Boolean(item) &&
                typeof item.slug === 'string' &&
                typeof item.name === 'string',
            )
            .slice(0, MAX_COMPARE_ITEMS);
        }
      }
    } catch {
      storedItems = [];
    }

    const params = new URLSearchParams(window.location.search);
    const urlSlugs = parseSlugsParam(params.get('compare') ?? params.get('tools'));

    if (urlSlugs.length > 0) {
      const storedMap = new Map(storedItems.map((i) => [i.slug.toLowerCase(), i]));
      const initial: CompareItemSummary[] = urlSlugs.map(
        (slug) =>
          storedMap.get(slug) ?? {
            slug,
            name: slug,
            category: 'AI Tool',
            pricing_model: 'Freemium',
          },
      );
      setSelectedItems(initial);
      setHydrated(true);

      const missing = urlSlugs.filter((s) => !storedMap.has(s));
      if (missing.length > 0) {
        fetchCompareTools(urlSlugs)
          .then((fetched) => {
            if (fetched.length === 0) return;
            const fetchedMap = new Map(
              fetched.map((t) => [t.slug.toLowerCase(), toCompareSummary(t)]),
            );
            setSelectedItems((prev) =>
              prev.map((item) => fetchedMap.get(item.slug.toLowerCase()) ?? item),
            );
          })
          .catch(() => {
            // Keep slug fallback summaries
          });
      }
      return;
    }

    setSelectedItems(storedItems);
    setHydrated(true);
  }, []);

  // Persist selected items to sessionStorage and mirror ?compare= query param outside /compare.
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(
        COMPARE_STORAGE_KEY,
        JSON.stringify(selectedItems),
      );
    } catch {
      // Ignore storage quota issues
    }

    if (location.pathname === '/compare') return;
    const params = new URLSearchParams(window.location.search);
    const slugsValue = selectedItems.map((item) => item.slug).join(',');
    const currentValue = params.get('compare') ?? '';
    if (slugsValue === currentValue) return;

    if (slugsValue) {
      params.set('compare', slugsValue);
    } else {
      params.delete('compare');
    }
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
    window.history.replaceState(window.history.state, '', nextUrl);
  }, [hydrated, selectedItems, location.pathname]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const selectedSlugs = useMemo(
    () => selectedItems.map((item) => item.slug.toLowerCase()),
    [selectedItems],
  );

  const selectedSet = useMemo(() => new Set(selectedSlugs), [selectedSlugs]);

  const isSelected = useCallback(
    (slug: string) => selectedSet.has(slug.trim().toLowerCase()),
    [selectedSet],
  );

  const toggleCompare = useCallback(
    (tool: Tool | CompareItemSummary) => {
      const summary = toCompareSummary(tool);
      setSelectedItems((prev) => {
        const exists = prev.some(
          (item) => item.slug.toLowerCase() === summary.slug,
        );
        if (exists) {
          return prev.filter((item) => item.slug.toLowerCase() !== summary.slug);
        }
        if (prev.length >= MAX_COMPARE_ITEMS) {
          showNotice(
            `You can compare up to ${MAX_COMPARE_ITEMS} tools side-by-side. Remove one from the tray first.`,
          );
          return prev;
        }
        setNotice(null);
        return [...prev, summary];
      });
    },
    [showNotice],
  );

  const removeCompare = useCallback((slug: string) => {
    const normalized = slug.trim().toLowerCase();
    setSelectedItems((prev) =>
      prev.filter((item) => item.slug.toLowerCase() !== normalized),
    );
  }, []);

  const clearCompare = useCallback(() => {
    setSelectedItems([]);
    setNotice(null);
  }, []);

  const value = useMemo(
    () => ({
      selectedItems,
      selectedSlugs,
      isSelected,
      toggleCompare,
      removeCompare,
      clearCompare,
      notice,
      dismissNotice,
    }),
    [
      selectedItems,
      selectedSlugs,
      isSelected,
      toggleCompare,
      removeCompare,
      clearCompare,
      notice,
      dismissNotice,
    ],
  );

  return (
    <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
  );
}

export function useCompare(): CompareContextValue {
  const ctx = useContext(CompareContext);
  if (!ctx) {
    throw new Error('useCompare must be used inside CompareProvider');
  }
  return ctx;
}

export function useOptionalCompare(): CompareContextValue | null {
  return useContext(CompareContext);
}
