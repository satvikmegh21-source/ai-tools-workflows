import { useEffect, useState } from 'react';

let currentReducedMotion = false;
let initialized = false;
const listeners = new Set<(matches: boolean) => void>();

function ensureSubscribed(): void {
  if (initialized || typeof window === 'undefined' || !window.matchMedia) {
    return;
  }
  initialized = true;
  const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  currentReducedMotion = mediaQuery.matches;
  mediaQuery.addEventListener('change', (event) => {
    currentReducedMotion = event.matches;
    for (const cb of listeners) {
      cb(currentReducedMotion);
    }
  });
}

/**
 * Shared singleton subscription for prefers-reduced-motion so grids with 12–100 cards
 * attach one MediaQueryList listener total instead of one per card.
 */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    ensureSubscribed();
    return currentReducedMotion;
  });

  useEffect(() => {
    ensureSubscribed();
    setReduced(currentReducedMotion);
    listeners.add(setReduced);
    return () => {
      listeners.delete(setReduced);
    };
  }, []);

  return reduced;
}
