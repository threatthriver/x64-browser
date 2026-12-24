import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface ArcSpace {
  id: 'personal' | 'work' | 'build';
  name: string;
  accent: string;
  bgGradient: string;
  dotColor: string;
  pillHover: string;
}

export const ARC_SPACES: ArcSpace[] = [
  {
    id: 'personal',
    name: 'Personal',
    accent: '#635bff',
    bgGradient: 'linear-gradient(155deg, #d7d5ee 0%, #e4e2f2 45%, #d6d9ef 100%)',
    dotColor: '#635bff',
    pillHover: 'rgba(99, 91, 255, 0.14)',
  },
  {
    id: 'work',
    name: 'Work',
    accent: '#d97706',
    bgGradient: 'linear-gradient(155deg, #efe1d4 0%, #f5ebe1 45%, #eadfd3 100%)',
    dotColor: '#d97706',
    pillHover: 'rgba(217, 119, 6, 0.14)',
  },
  {
    id: 'build',
    name: 'Build',
    accent: '#059669',
    bgGradient: 'linear-gradient(155deg, #d3e7df 0%, #e2f0ea 45%, #cfe4dc 100%)',
    dotColor: '#059669',
    pillHover: 'rgba(5, 150, 105, 0.14)',
  },
];

interface Settings {
  theme: 'light' | 'dark' | 'system';
  searchEngine: 'google' | 'duckduckgo' | 'bing';
  homepage: string;
  showBookmarksBar: boolean;
  activeSpaceId: ArcSpace['id'];
  hasCompletedOnboarding: boolean;
  spaceTints: Record<ArcSpace['id'], string | null>;
}

interface SettingsState {
  settings: Settings;
  updateSettings: (updates: Partial<Settings>) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      settings: {
        theme: 'light',
        searchEngine: 'duckduckgo',
        homepage: 'about:blank',
        showBookmarksBar: true,
        activeSpaceId: 'personal',
        hasCompletedOnboarding: false,
        spaceTints: { personal: null, work: null, build: null },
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
