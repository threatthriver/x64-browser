import { create } from 'zustand';
import type { ArcSpace } from './useSettingsStore';

export interface Tab {
  id: string;
  url: string;
  title: string;
  favicon?: string | null;
  loading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  loadProgress: number;
  spaceId: ArcSpace['id'];
  pinned: boolean;
  audible: boolean;
  muted: boolean;
  error?: { code: number; description: string } | null;
}

export interface ClosedTabRecord {
  url: string;
  title: string;
  spaceId: ArcSpace['id'];
}

interface TabState {
  tabs: Tab[];
  closedTabs: ClosedTabRecord[];
  activeTabId: string | null;
  addTab: (tab: Partial<Tab>) => void;
  removeTab: (id: string) => void;
  popClosedTab: () => ClosedTabRecord | null;
  updateTab: (id: string, updates: Partial<Tab>) => void;
  togglePin: (id: string) => void;
  switchTab: (id: string) => void;
}

export const useTabStore = create<TabState>((set, get) => ({
  tabs: [],
  closedTabs: [],
  activeTabId: null,

  addTab: (tabData) => {
    const newTab: Tab = {
      id: tabData.id || `tab-${Date.now()}`,
      url: tabData.url || '',
      title: tabData.title || 'New Tab',
      favicon: tabData.favicon || null,
      loading: tabData.loading || false,
      canGoBack: false,
      canGoForward: false,
      loadProgress: 0,
      spaceId: tabData.spaceId || 'personal',
      pinned: tabData.pinned || false,
      audible: false,
      muted: false,
      error: null,
      ...tabData,
    };

    set((state) => ({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id,
    }));
  },

  removeTab: (id) => {
    set((state) => {
      const target = state.tabs.find((tab) => tab.id === id);
      const closedTabs =
        target && target.url && target.url.startsWith('http')
          ? [{ url: target.url, title: target.title, spaceId: target.spaceId }, ...state.closedTabs].slice(0, 20)
          : state.closedTabs;

      const newTabs = state.tabs.filter((tab) => tab.id !== id);
      let newActiveTabId = state.activeTabId;

      if (state.activeTabId === id) {
        const removedIndex = state.tabs.findIndex((tab) => tab.id === id);
        if (newTabs.length > 0) {
          const newIndex = Math.min(removedIndex, newTabs.length - 1);
          newActiveTabId = newTabs[newIndex].id;
        } else {
          newActiveTabId = null;
        }
      }

      return {
        tabs: newTabs,
        closedTabs,
        activeTabId: newActiveTabId,
      };
    });
  },

  popClosedTab: () => {
    const [latest, ...rest] = get().closedTabs;
    if (!latest) return null;
    set({ closedTabs: rest });
    return latest;
  },

  updateTab: (id, updates) => {
    set((state) => ({
      tabs: state.tabs.map((tab) => (tab.id === id ? { ...tab, ...updates } : tab)),
    }));
  },

  togglePin: (id) => {
    set((state) => ({
      tabs: state.tabs.map((tab) => (tab.id === id ? { ...tab, pinned: !tab.pinned } : tab)),
    }));
  },

  switchTab: (id) => {
    set({ activeTabId: id });
  },
}));
