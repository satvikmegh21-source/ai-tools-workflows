import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { sanitizeHttpUrl } from '@shared/security';
import type { SortOption } from '@shared/types';

export interface ProfileData {
  fullName: string;
  email: string;
  timezone: string;
  workingHours: string;
  title: string;
  avatarUrl: string;
  lastUpdated: string;
}

export interface SiteSettings {
  defaultSort: SortOption;
  showSpotlight: boolean;
  compactCards: boolean;
}

const PROFILE_STORAGE_KEY = 'indexai_user_profile';
const SETTINGS_STORAGE_KEY = 'indexai_site_settings';

const DEFAULT_PROFILE: ProfileData = {
  fullName: '',
  email: '',
  timezone: 'UTC+5:30',
  workingHours: '',
  title: '',
  avatarUrl: '',
  lastUpdated: 'Not saved yet',
};

const DEFAULT_SETTINGS: SiteSettings = {
  defaultSort: 'popular',
  showSpotlight: true,
  compactCards: false,
};

interface WorkspaceContextValue {
  profile: ProfileData;
  updateProfile: (next: ProfileData) => void;
  settings: SiteSettings;
  updateSettings: (patch: Partial<SiteSettings>) => void;
  profileModalOpen: boolean;
  setProfileModalOpen: (open: boolean) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  // Deterministic initial state prevents SSR/client hydration mismatches.
  const [profile, setProfile] = useState<ProfileData>(DEFAULT_PROFILE);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  useEffect(() => {
    try {
      const rawProfile = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (rawProfile) {
        const parsed = JSON.parse(rawProfile) as Partial<ProfileData>;
        setProfile({
          ...DEFAULT_PROFILE,
          ...parsed,
          avatarUrl: sanitizeHttpUrl(parsed.avatarUrl) ?? '',
        });
      }
      const rawSettings = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (rawSettings) {
        setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(rawSettings) });
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const updateProfile = useCallback((next: ProfileData) => {
    const stamped: ProfileData = {
      ...next,
      lastUpdated: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    };
    setProfile(stamped);
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(stamped));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const updateSettings = useCallback((patch: Partial<SiteSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({
      profile,
      updateProfile,
      settings,
      updateSettings,
      profileModalOpen,
      setProfileModalOpen,
    }),
    [profile, updateProfile, settings, updateSettings, profileModalOpen],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider.');
  }
  return context;
}
