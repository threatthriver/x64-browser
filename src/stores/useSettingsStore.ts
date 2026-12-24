import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface ArcSpace {
  id: 'personal' | 'work' | 'build';
  name: string;
  accent: string;
  bgGradient: string;
  dotColor: string;
}

export const ARC_SPACES: ArcSpace[] = [
  {
    id: 'personal',
    name: 'Personal',
    accent: '#6366f1',
    bgGradient:
      'radial-gradient(ellipse at 10% 10%, rgba(99, 102, 241, 0.28) 0%, transparent 55%), radial-gradient(ellipse at 90% 90%, rgba(56, 189, 248, 0.16) 0%, transparent 55%), linear-gradient(160deg, #16161d 0%, #111116 100%)',
    dotColor: '#818cf8',
  },
  {
    id: 'work',
    name: 'Work',
    accent: '#f59e0b',
    bgGradient:
      'radial-gradient(ellipse at 10% 15%, rgba(245, 158, 11, 0.25) 0%, transparent 55%), radial-gradient(ellipse at 85% 85%, rgba(244, 63, 94, 0.16) 0%, transparent 55%), linear-gradient(160deg, #1b1615 0%, #121011 100%)',
    dotColor: '#fbbf24',
  },
  {
    id: 'build',
    name: 'Build',
    accent: '#10b981',
    bgGradient:
      'radial-gradient(ellipse at 10% 15%, rgba(16, 185, 129, 0.24) 0%, transparent 55%), radial-gradient(ellipse at 85% 85%, rgba(6, 182, 212, 0.18) 0%, transparent 55%), linear-gradient(160deg, #121a18 0%, #0f1312 100%)',
    dotColor: '#34d399',
  },
];

interface Settings {
  theme: 'light' | 'dark' | 'system';
  searchEngine: 'google' | 'duckduckgo' | 'bing';
  homepage: string;
  showBookmarksBar: boolean;
  activeSpaceId: ArcSpace['id'];
}

interface SettingsState {
  settings: Settings;
  updateSettings: (updates: Partial<Settings>) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      settings: {
        theme: 'dark',
        searchEngine: 'duckduckgo',
        homepage: 'about:blank',
        showBookmarksBar: true,
        activeSpaceId: 'personal',
      },
      updateSettings: (updates) => {
        set((state) => ({
          settings: { ...state.settings, ...updates },
        }));
      },
    }),
    {
      name: 'x64-browser-settings',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
