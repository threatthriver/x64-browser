const { contextBridge, ipcRenderer } = require('electron');

const VALID_CHANNELS = new Set([
  'tab-created',
  'tab-closed',
  'tab-switched',
  'tab-loading',
  'tab-title',
  'tab-navigate',
  'tab-progress',
  'tab-error',
  'tab-favicon',
  'tab-audio',
  'find-result',
  'download-updated',
  'shield-updated',
  'focus-blocker-updated',
  'split-changed',
  'search-engine-changed',
  'trigger-find',
  'trigger-reopen-tab',
  'trigger-duplicate-tab',
  'command-palette-data',
  'command-palette-execute',
  'trigger-onboarding',
  'window-maximized',
  'window-unmaximized',
]);

contextBridge.exposeInMainWorld('x64Browser', {
  platform: process.platform,
  createTab: (url = 'about:blank', spaceId = 'personal') => ipcRenderer.send('create-tab', url, spaceId),
  closeTab: (tabId) => ipcRenderer.send('close-tab', tabId),
  switchTab: (tabId) => ipcRenderer.send('switch-tab', tabId),
  navigate: (tabId, url) => ipcRenderer.send('navigate', tabId, url),
  goBack: (tabId) => ipcRenderer.send('go-back', tabId),
  goForward: (tabId) => ipcRenderer.send('go-forward', tabId),
  refresh: (tabId) => ipcRenderer.send('refresh', tabId),
  stop: (tabId) => ipcRenderer.send('stop', tabId),
  setMuted: (tabId, muted) => ipcRenderer.send('set-muted', tabId, muted),
  toggleDevTools: (tabId) => ipcRenderer.send('toggle-devtools', tabId),
  setZoom: (tabId, factor) => ipcRenderer.send('set-zoom', tabId, factor),
  setViewportInsets: (insets) => ipcRenderer.send('set-viewport-insets', insets),
  setSearchEngine: (engine) => ipcRenderer.send('set-search-engine', engine),
  setShieldEnabled: (enabled) => ipcRenderer.send('set-shield-enabled', enabled),
  setFocusBlocker: (enabled, customDomains) => ipcRenderer.send('set-focus-blocker', enabled, customDomains),
  toggleReaderMode: (tabId) => ipcRenderer.send('toggle-reader-mode', tabId),
  toggleSplitView: (secondTabId) => ipcRenderer.send('toggle-split-view', secondTabId),
  closeSplitView: () => ipcRenderer.send('close-split-view'),
  swapSplitView: () => ipcRenderer.send('swap-split-view'),
  openGlance: (url, spaceId) => ipcRenderer.send('open-glance', url, spaceId),
  openCommandPalette: (payload) => ipcRenderer.send('open-command-palette', payload),
  closeCommandPalette: () => ipcRenderer.send('close-command-palette'),
  executeCommand: (cmd) => ipcRenderer.send('command-execute', cmd),
  setViewsVisible: (visible) => ipcRenderer.send('set-views-visible', visible),
  getSuggestions: (query) => ipcRenderer.invoke('get-suggestions', query),
  findInPage: (tabId, text, options) => ipcRenderer.send('find-in-page', tabId, text, options),
  stopFindInPage: (tabId) => ipcRenderer.send('stop-find-in-page', tabId),
  revealInFinder: (filePath) => ipcRenderer.send('reveal-in-finder', filePath),
  copyText: (text) => ipcRenderer.send('copy-text', text),
  showMoreMenu: (payload) => ipcRenderer.send('show-more-menu', payload),

  minimizeWindow: () => ipcRenderer.send('minimize-window'),
  maximizeWindow: () => ipcRenderer.send('maximize-window'),
  closeWindow: () => ipcRenderer.send('close-window'),
  isMaximized: () => ipcRenderer.invoke('is-maximized'),

  on: (channel, listener) => {
    if (!VALID_CHANNELS.has(channel)) return () => {};
    const wrapped = (_event, payload) => listener(payload);
    ipcRenderer.on(channel, wrapped);
    return () => ipcRenderer.removeListener(channel, wrapped);
  },
});
