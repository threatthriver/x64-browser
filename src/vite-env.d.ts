/// <reference types="vite/client" />

interface X64BrowserBridge {
  platform: string;
  createTab: (url?: string, spaceId?: string) => void;
  closeTab: (tabId: string) => void;
  switchTab: (tabId: string) => void;
  navigate: (tabId: string, url: string) => void;
  goBack: (tabId: string) => void;
  goForward: (tabId: string) => void;
  refresh: (tabId: string) => void;
  stop: (tabId: string) => void;
  setMuted: (tabId: string, muted: boolean) => void;
  toggleDevTools: (tabId: string) => void;
  setZoom: (tabId: string, factor: number) => void;
  setViewportInsets: (insets: { left: number; top: number; right: number; bottom: number }) => void;
  setSearchEngine: (engine: 'google' | 'duckduckgo' | 'bing') => void;
  setShieldEnabled: (enabled: boolean) => void;
  setFocusBlocker: (enabled: boolean, customDomains?: string[]) => void;
  toggleReaderMode: (tabId: string) => void;
  toggleSplitView: (secondTabId?: string | null) => void;
  closeSplitView: () => void;
  swapSplitView: () => void;
  openGlance: (url: string, spaceId?: string) => void;
  openCommandPalette: (payload?: {
    mode?: 'navigate' | 'new-tab';
    currentUrl?: string;
    tabs?: { id: string; title: string; url: string; spaceId: string }[];
    bookmarks?: { title: string; url: string }[];
    favorites?: { name: string; url: string }[];
    history?: { title: string; url: string }[];
    searchEngine?: 'google' | 'duckduckgo' | 'bing';
  }) => void;
  closeCommandPalette: () => void;
  executeCommand: (cmd: { type: string; value?: string; tabId?: string; spaceId?: string }) => void;
  setViewsVisible: (visible: boolean) => void;
  getSuggestions: (query: string) => Promise<string[]>;
  findInPage: (tabId: string, text: string, options?: { forward?: boolean; findNext?: boolean; matchCase?: boolean }) => void;
  stopFindInPage: (tabId: string) => void;
  revealInFinder: (filePath: string) => void;
  copyText: (text: string) => void;
  showMoreMenu: (payload: {
    bookmarks: { title: string; url: string }[];
    history: { title: string; url: string }[];
    searchEngine: 'google' | 'duckduckgo' | 'bing';
    zoomFactor: number;
    activeUrl?: string;
    hasClosedTabs?: boolean;
  }) => void;
  minimizeWindow: () => void;
  maximizeWindow: () => void;
  closeWindow: () => void;
  isMaximized: () => Promise<boolean>;
  on: (channel: string, listener: (payload: any) => void) => () => void;
}

declare global {
  interface Window {
    x64Browser?: X64BrowserBridge;
  }
}

export {};
