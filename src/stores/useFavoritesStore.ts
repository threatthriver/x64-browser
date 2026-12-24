import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface FavoriteSite {
  id: string;
  name: string;
  url: string;
  color?: string;
}

const DEFAULT_FAVORITES: FavoriteSite[] = [
  { id: 'fav-github', name: 'GitHub', url: 'https://github.com', color: '#24292f' },
  { id: 'fav-youtube', name: 'YouTube', url: 'https://youtube.com', color: '#ef4444' },
  { id: 'fav-wikipedia', name: 'Wikipedia', url: 'https://wikipedia.org', color: '#6b7280' },
  { id: 'fav-gmail', name: 'Gmail', url: 'https://mail.google.com', color: '#ea4335' },
  { id: 'fav-reddit', name: 'Reddit', url: 'https://reddit.com', color: '#f97316' },
  { id: 'fav-x', name: 'X', url: 'https://x.com', color: '#1f2937' },
];

export function normalizeFavoriteUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function getFavoriteInitials(name: string, url: string): string {
  const clean = name.trim();
  if (clean) {
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  }
  try {
    return new URL(url).hostname.replace(/^www\./, '').slice(0, 2).toUpperCase();
  } catch {
    return '★';
  }
}

export function getFaviconUrl(url: string): string | null {
  try {
    const host = new URL(url).hostname;
    if (!host) return null;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
  } catch {
    return null;
  }
}

const ACCENT_PALETTE = ['#6366f1', '#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#ef4444'];

interface FavoritesState {
  favorites: FavoriteSite[];
  addFavorite: (name: string, rawUrl: string) => void;
  removeFavorite: (id: string) => void;
  hasUrl: (rawUrl: string) => boolean;
}

export const useFavoritesStore = create<FavoritesState>()(
  persist(
    (set, get) => ({
      favorites: DEFAULT_FAVORITES,
      addFavorite: (name, rawUrl) => {
        const url = normalizeFavoriteUrl(rawUrl);
        if (!url) return;
        const alreadyExists = get().favorites.some((f) => f.url.replace(/\/$/, '') === url.replace(/\/$/, ''));
        if (alreadyExists) return;
        const label =
          name.trim() ||
          (() => {
            try {
              return new URL(url).hostname.replace(/^www\./, '');
            } catch {
              return url;
            }
          })();
        const color = ACCENT_PALETTE[get().favorites.length % ACCENT_PALETTE.length];
        set((state) => ({
          favorites: [
            ...state.favorites,
            { id: `fav-${Date.now()}`, name: label, url, color },
          ],
        }));
      },
      removeFavorite: (id) => {
        set((state) => ({
          favorites: state.favorites.filter((f) => f.id !== id),
        }));
      },
      hasUrl: (rawUrl) => {
        const normalized = normalizeFavoriteUrl(rawUrl).replace(/\/$/, '');
        return get().favorites.some((f) => f.url.replace(/\/$/, '') === normalized);
      },
    }),
    {
      name: 'x64-browser-favorites',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
