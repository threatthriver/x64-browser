const { app, BrowserWindow, WebContentsView, Menu, dialog, clipboard, shell, session, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

process.on('uncaughtException', (err) => {
  console.error('[OXPID Main] Uncaught exception:', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[OXPID Main] Unhandled rejection:', reason);
});

app.setName('OXPID Browser');

function getWindowStatePath() {
  return path.join(app.getPath('userData'), 'window-state.json');
}

function loadWindowState() {
  try {
    const raw = fs.readFileSync(getWindowStatePath(), 'utf8');
    const data = JSON.parse(raw);
    if (
      typeof data.width === 'number' && data.width >= 720 &&
      typeof data.height === 'number' && data.height >= 480
    ) {
      return data;
    }
  } catch {
    // ignore missing or malformed state
  }
  return { width: 1280, height: 820 };
}

function saveWindowState() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  try {
    const bounds = mainWindow.getBounds();
    fs.writeFileSync(getWindowStatePath(), JSON.stringify(bounds), 'utf8');
  } catch {
    // ignore write failures
  }
}

// Chromium / V8 engine tuning for lower background overhead & smoother Apple Silicon rendering
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('disable-background-timer-throttling', 'false');
app.commandLine.appendSwitch(
  'disable-features',
  'AutofillServerCommunication,TranslateUI,MediaRouter,OptimizationHints,InterestFeedContentSuggestions'
);

const DEV_SERVER_URL = 'http://localhost:5173';
let viewportInsets = { left: 264, top: 10, right: 10, bottom: 10 };
let searchEngine = 'duckduckgo';
let shieldEnabled = true;
let blockedCount = 0;
let focusBlockerEnabled = false;
let focusBlockedDomains = [
  'youtube.com',
  'reddit.com',
  'x.com',
  'twitter.com',
  'instagram.com',
  'tiktok.com',
  'facebook.com',
  'netflix.com',
];

const BLOCKED_HOST_PATTERNS = [
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'google-analytics.com',
  'googletagmanager.com',
  'adnxs.com',
  'adsrvr.org',
  'criteo.com',
  'outbrain.com',
  'taboola.com',
  'scorecardresearch.com',
  'hotjar.com',
  'mixpanel.com',
  'segment.io',
  'amplitude.com',
  'facebook.net',
  'connect.facebook.net',
  'amazon-adsystem.com',
  'pubmatic.com',
  'rubiconproject.com',
  'moatads.com',
];

const SEARCH_URLS = {
  google: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`,
  duckduckgo: (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}`,
  bing: (q) => `https://www.bing.com/search?q=${encodeURIComponent(q)}`,
};

let mainWindow = null;
let activeTabId = null;
let splitTabId = null;
let viewsVisible = true;
let glanceWindow = null;
let commandWindow = null;
let lastCommandPayload = null;
let tabCounter = 0;
let downloadCounter = 0;
const tabs = new Map(); // id -> { view, url, title, favicon, spaceId }
const initializedPartitions = new Set();

function getSpaceSession(spaceId = 'personal') {
  const safeId = ['personal', 'work', 'build'].includes(spaceId) ? spaceId : 'personal';
  const partition = `persist:space-${safeId}`;
  const ses = session.fromPartition(partition);
  if (!initializedPartitions.has(partition)) {
    initializedPartitions.add(partition);
    attachPrivacyShield(ses);
    attachDownloadHandler(ses);
  }
  return ses;
}

function isDev() {
  return !app.isPackaged;
}

function getAppUrl(query = '') {
  if (isDev()) {
    return `${DEV_SERVER_URL}${query}`;
  }
  const filePath = path.join(__dirname, '..', 'dist', 'index.html');
  return `file://${filePath}${query}`;
}

function isInternalNewTabUrl(url) {
  if (!url || url === 'about:blank') return true;
  return (url.startsWith(DEV_SERVER_URL) || url.startsWith('file://')) && url.includes('newtab=true');
}

const trackerDecisionCache = new Map();
let shieldEmitTimer = null;

function isBlockedTracker(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    const cached = trackerDecisionCache.get(host);
    if (cached !== undefined) return cached;
    const blocked = BLOCKED_HOST_PATTERNS.some((domain) => host === domain || host.endsWith(`.${domain}`));
    if (trackerDecisionCache.size > 512) trackerDecisionCache.clear();
    trackerDecisionCache.set(host, blocked);
    return blocked;
  } catch {
    return false;
  }
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildErrorPageUrl(failedUrl, code, description) {
  const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>Cannot load page</title>
<style>
  body { margin:0; font-family:-apple-system,BlinkMacSystemFont,sans-serif; background:#131318; color:#f5f5f7;
         height:100vh; display:flex; align-items:center; justify-content:center; }
  .card { max-width:440px; padding:28px; border-radius:16px; background:rgba(255,255,255,.05);
          border:1px solid rgba(255,255,255,.08); text-align:center; }
  h1 { font-size:18px; margin:0 0 8px; font-weight:600; }
  p { font-size:13px; color:#98989d; margin:0 0 18px; word-break:break-word; }
  code { font-size:11px; color:#ff9f0a; display:block; margin-bottom:18px; }
  a { display:inline-block; padding:8px 18px; border-radius:10px; background:#6366f1; color:#fff;
      text-decoration:none; font-size:13px; font-weight:500; }
</style></head>
<body><div class="card">
  <h1>This page didn't load</h1>
  <p>${escapeHtml(failedUrl)}</p>
  <code>${escapeHtml(description)} (${escapeHtml(code)})</code>
  <a href="${escapeHtml(failedUrl)}">Try Again</a>
</div></body></html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

function emitSplitState() {
  sendToChrome('split-changed', {
    primaryTabId: activeTabId,
    splitTabId,
    enabled: Boolean(splitTabId),
  });
}

function layoutActiveView() {
  if (!mainWindow || !activeTabId) return;
  const primary = tabs.get(activeTabId);
  if (!primary) return;
  const [width, height] = mainWindow.getContentSize();
  const x = Math.max(0, Math.min(viewportInsets.left, width));
  const y = Math.max(0, Math.min(viewportInsets.top, height));
  const availWidth = Math.max(0, width - x - Math.max(0, viewportInsets.right));
  const availHeight = Math.max(0, height - y - Math.max(0, viewportInsets.bottom));

  if (splitTabId && splitTabId !== activeTabId && tabs.has(splitTabId)) {
    const gap = 8;
    const leftWidth = Math.max(0, Math.floor((availWidth - gap) / 2));
    const rightWidth = Math.max(0, availWidth - leftWidth - gap);
    const secondary = tabs.get(splitTabId);

    primary.view.setBounds({ x, y, width: leftWidth, height: availHeight });
    secondary.view.setBounds({ x: x + leftWidth + gap, y, width: rightWidth, height: availHeight });
    if (typeof primary.view.setBorderRadius === 'function') primary.view.setBorderRadius(10);
    if (typeof secondary.view.setBorderRadius === 'function') secondary.view.setBorderRadius(10);
  } else {
    primary.view.setBounds({ x, y, width: availWidth, height: availHeight });
    if (typeof primary.view.setBorderRadius === 'function') primary.view.setBorderRadius(10);
  }
}

function normalizeUrl(input, spaceId = 'personal') {
  const trimmed = (input || '').trim();
  if (!trimmed || trimmed === 'about:blank') {
    return getAppUrl(`?newtab=true&engine=${encodeURIComponent(searchEngine)}&space=${encodeURIComponent(spaceId)}`);
  }
  if (/^https?:\/\//i.test(trimmed) || /^file:\/\//i.test(trimmed) || /^data:/i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.includes('.') && !trimmed.includes(' ')) {
    return `https://${trimmed}`;
  }
  const builder = SEARCH_URLS[searchEngine] || SEARCH_URLS.duckduckgo;
  return builder(trimmed);
}

function sendToChrome(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function refreshOpenNewTabs() {
  for (const data of tabs.values()) {
    const wc = data.view.webContents;
    if (!wc.isDestroyed() && isInternalNewTabUrl(wc.getURL())) {
      wc.loadURL(getAppUrl(`?newtab=true&engine=${encodeURIComponent(searchEngine)}&space=${encodeURIComponent(data.spaceId)}`));
    }
  }
}

function setActiveSearchEngine(engine) {
  if (!engine || !SEARCH_URLS[engine]) return;
  searchEngine = engine;
  sendToChrome('search-engine-changed', { engine });
  refreshOpenNewTabs();
  buildAppMenu();
}

function emitShieldState(immediate = false) {
  if (immediate) {
    if (shieldEmitTimer) {
      clearTimeout(shieldEmitTimer);
      shieldEmitTimer = null;
    }
    sendToChrome('shield-updated', { enabled: shieldEnabled, blockedCount });
    buildAppMenu();
    return;
  }
  if (!shieldEmitTimer) {
    shieldEmitTimer = setTimeout(() => {
      shieldEmitTimer = null;
      sendToChrome('shield-updated', { enabled: shieldEnabled, blockedCount });
    }, 300);
  }
}

function pushNavState(tabId) {
  const tab = tabs.get(tabId);
  if (!tab || tab.view.webContents.isDestroyed()) return;
  const wc = tab.view.webContents;
  const rawUrl = wc.getURL();
  if (rawUrl.startsWith('data:text/html')) return;
  const displayUrl = isInternalNewTabUrl(rawUrl) ? '' : rawUrl;
  tab.url = displayUrl;
  sendToChrome('tab-navigate', {
    tabId,
    url: displayUrl,
    title: tab.title,
    favicon: tab.favicon || undefined,
    canGoBack: wc.navigationHistory.canGoBack(),
    canGoForward: wc.navigationHistory.canGoForward(),
  });
}

function detachAllViews() {
  if (!mainWindow) return;
  for (const data of tabs.values()) {
    try {
      mainWindow.contentView.removeChildView(data.view);
    } catch {
      // not attached
    }
  }
}

function attachActiveViews() {
  if (!mainWindow) return;
  detachAllViews();
  if (!viewsVisible) return;
  if (activeTabId && tabs.has(activeTabId)) {
    mainWindow.contentView.addChildView(tabs.get(activeTabId).view);
  }
  if (splitTabId && splitTabId !== activeTabId && tabs.has(splitTabId)) {
    mainWindow.contentView.addChildView(tabs.get(splitTabId).view);
  }
  layoutActiveView();
}

function positionCommandWindow() {
  if (!mainWindow || !commandWindow || commandWindow.isDestroyed()) return;
  const bounds = mainWindow.getBounds();
  const width = 640;
  const height = 430;
  const x = Math.round(bounds.x + (bounds.width - width) / 2);
  const y = Math.round(bounds.y + Math.max(72, Math.round(bounds.height * 0.16)));
  commandWindow.setBounds({ x, y, width, height });
}

function openCommandPalette(payload = {}) {
  if (!mainWindow) return;
  lastCommandPayload = payload;
  if (!commandWindow || commandWindow.isDestroyed()) {
    commandWindow = new BrowserWindow({
      width: 640,
      height: 430,
      parent: mainWindow,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      skipTaskbar: true,
      hasShadow: true,
      alwaysOnTop: true,
      show: false,
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
      },
    });

    commandWindow.loadURL(getAppUrl('?command=true'));
    commandWindow.once('ready-to-show', () => {
      positionCommandWindow();
      commandWindow?.show();
      commandWindow?.focus();
      commandWindow?.webContents.send('command-palette-data', lastCommandPayload || {});
    });
    commandWindow.on('blur', () => {
      if (commandWindow && !commandWindow.isDestroyed() && commandWindow.isVisible()) {
        commandWindow.hide();
      }
    });
    commandWindow.on('closed', () => {
      commandWindow = null;
    });
    return;
  }

  positionCommandWindow();
  commandWindow.webContents.send('command-palette-data', payload);
  commandWindow.show();
  commandWindow.focus();
}

function closeCommandPalette() {
  if (commandWindow && !commandWindow.isDestroyed()) {
    commandWindow.hide();
  }
}

function openGlancePreview(url, spaceId = 'personal') {
  if (!mainWindow || !url) return;
  if (glanceWindow && !glanceWindow.isDestroyed()) {
    glanceWindow.close();
  }
  const ses = getSpaceSession(spaceId);
  const targetUrl = normalizeUrl(url, spaceId);
  glanceWindow = new BrowserWindow({
    width: 860,
    height: 620,
    parent: mainWindow,
    modal: false,
    title: 'Glance Preview — ⌘O Expand to Tab · Esc Close',
    backgroundColor: '#f5f4fb',
    autoHideMenuBar: true,
    webPreferences: {
      session: ses,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });
  glanceWindow.loadURL(targetUrl);
  glanceWindow.webContents.on('before-input-event', (_e, input) => {
    if (input.key === 'Escape') {
      glanceWindow?.close();
    } else if ((input.meta || input.control) && input.key.toLowerCase() === 'o') {
      const current = glanceWindow?.webContents.getURL() || targetUrl;
      glanceWindow?.close();
      createTab(current, spaceId);
    }
  });
  glanceWindow.on('closed', () => {
    glanceWindow = null;
  });
}

function switchTab(tabId) {
  if (!mainWindow || !tabs.has(tabId)) return;
  if (splitTabId === tabId) {
    // Swap roles so split stays intact
    splitTabId = activeTabId;
  }
  activeTabId = tabId;
  attachActiveViews();
  sendToChrome('tab-switched', { tabId });
  pushNavState(tabId);
  emitSplitState();
}

function createTab(initialUrl = 'about:blank', spaceId = 'personal', attachImmediately = true) {
  if (!mainWindow) return null;
  const tabId = `tab-${++tabCounter}`;
  const spaceSession = getSpaceSession(spaceId);
  const view = new WebContentsView({
    webPreferences: {
      session: spaceSession,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: true,
      spellcheck: false,
      v8CacheOptions: 'bypassHeatCheck',
    },
  });

  const targetUrl = normalizeUrl(initialUrl, spaceId);
  const isNewTab = !initialUrl || initialUrl === 'about:blank';

  const tabData = {
    view,
    url: isNewTab ? '' : targetUrl,
    title: isNewTab ? 'New Tab' : 'Loading...',
    favicon: null,
    spaceId,
  };
  tabs.set(tabId, tabData);

  const wc = view.webContents;

  wc.setWindowOpenHandler(({ url, disposition }) => {
    if (!url || !/^https?:\/\//i.test(url)) return { action: 'deny' };
    // Preserve native popup opener relationship for standard OAuth sign-in windows (Google, GitHub, Microsoft, Apple)
    const isAuthPopup =
      disposition === 'new-window' ||
      /accounts\.google\.com|github\.com\/login\/oauth|login\.microsoftonline\.com|appleid\.apple\.com/i.test(url);
    if (isAuthPopup) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 500,
          height: 660,
          parent: mainWindow,
          autoHideMenuBar: true,
          webPreferences: {
            session: spaceSession,
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
          },
        },
      };
    }
    createTab(url, tabData.spaceId);
    return { action: 'deny' };
  });

  // Zen-style Glance: Alt/Option+Click opens a floating preview card
  wc.on('before-input-event', (_e, input) => {
    if (input.key === 'Escape' && glanceWindow && !glanceWindow.isDestroyed()) {
      glanceWindow.close();
    }
  });

  // Full Chrome/Arc-style native right-click context menu
  wc.on('context-menu', (_event, params) => {
    const items = [];

    if (params.linkURL) {
      items.push(
        { label: 'Glance Preview (Peek)', click: () => openGlancePreview(params.linkURL, tabData.spaceId) },
        { label: 'Open Link in New Tab', click: () => createTab(params.linkURL, tabData.spaceId) },
        {
          label: 'Open Link in Split View',
          click: () => {
            const newId = createTab(params.linkURL, tabData.spaceId, false);
            if (newId) {
              splitTabId = newId;
              attachActiveViews();
              emitSplitState();
            }
          },
        },
        { label: 'Copy Link Address', click: () => clipboard.writeText(params.linkURL) },
        { type: 'separator' }
      );
    }

    if (params.mediaType === 'image' && params.srcURL) {
      items.push(
        { label: 'Open Image in New Tab', click: () => createTab(params.srcURL, tabData.spaceId) },
        { label: 'Save Image As…', click: () => wc.downloadURL(params.srcURL) },
        { label: 'Copy Image', click: () => wc.copyImageAt(params.x, params.y) },
        { label: 'Copy Image Address', click: () => clipboard.writeText(params.srcURL) },
        { type: 'separator' }
      );
    } else if ((params.mediaType === 'video' || params.mediaType === 'audio') && params.srcURL) {
      const label = params.mediaType === 'video' ? 'Video' : 'Audio';
      items.push(
        { label: `Open ${label} in New Tab`, click: () => createTab(params.srcURL, tabData.spaceId) },
        { label: `Save ${label} As…`, click: () => wc.downloadURL(params.srcURL) },
        { label: `Copy ${label} Address`, click: () => clipboard.writeText(params.srcURL) },
        { type: 'separator' }
      );
    }

    if (params.isEditable) {
      items.push(
        { label: 'Undo', role: 'undo', enabled: params.editFlags.canUndo },
        { label: 'Redo', role: 'redo', enabled: params.editFlags.canRedo },
        { type: 'separator' },
        { label: 'Cut', role: 'cut', enabled: params.editFlags.canCut },
        { label: 'Copy', role: 'copy', enabled: params.editFlags.canCopy },
        { label: 'Paste', role: 'paste', enabled: params.editFlags.canPaste },
        { label: 'Select All', role: 'selectAll', enabled: params.editFlags.canSelectAll },
        { type: 'separator' }
      );
    } else if (params.selectionText) {
      items.push(
        { label: 'Copy', role: 'copy' },
        {
          label: `Search for "${params.selectionText.slice(0, 24)}"`,
          click: () => createTab(params.selectionText, tabData.spaceId),
        },
        { type: 'separator' }
      );
    }

    const pageUrl = wc.getURL();
    items.push(
      { label: 'Back', enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() },
      { label: 'Forward', enabled: wc.navigationHistory.canGoForward(), click: () => wc.navigationHistory.goForward() },
      { label: 'Reload', click: () => wc.reload() },
      { type: 'separator' },
      {
        label: 'Open Page in Default Browser',
        enabled: pageUrl.startsWith('http'),
        click: () => shell.openExternal(pageUrl),
      },
      {
        label: 'Save Page As…',
        enabled: pageUrl.startsWith('http'),
        click: async () => {
          const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
            defaultPath: `${(tabData.title || 'page').replace(/[^a-z0-9-_ ]/gi, '_')}.html`,
            filters: [{ name: 'Webpage (HTML)', extensions: ['html'] }],
          });
          if (!canceled && filePath) {
            await wc.savePage(filePath, 'HTMLComplete');
          }
        },
      },
      { label: 'Print…', enabled: pageUrl.startsWith('http'), click: () => wc.print() },
      {
        label: 'View Page Source',
        enabled: pageUrl.startsWith('http'),
        click: () => createTab(`view-source:${pageUrl}`, tabData.spaceId),
      },
      { type: 'separator' },
      { label: 'Inspect Element', click: () => wc.inspectElement(params.x, params.y) }
    );

    Menu.buildFromTemplate(items).popup({ window: mainWindow });
  });

  wc.on('did-start-loading', () => {
    sendToChrome('tab-loading', { tabId, loading: true });
    sendToChrome('tab-progress', { tabId, progress: 0.2 });
  });

  wc.on('did-start-navigation', (_event, _url, _isInPlace, isMainFrame) => {
    if (isMainFrame) {
      sendToChrome('tab-progress', { tabId, progress: 0.45 });
    }
  });

  wc.on('dom-ready', () => {
    sendToChrome('tab-progress', { tabId, progress: 0.8 });
    pushNavState(tabId);
  });

  wc.on('did-stop-loading', () => {
    sendToChrome('tab-loading', { tabId, loading: false });
    sendToChrome('tab-progress', { tabId, progress: 1 });
    pushNavState(tabId);
  });

  wc.on('page-title-updated', (_event, title) => {
    const rawUrl = wc.getURL();
    if (rawUrl.startsWith('data:text/html')) return;
    tabData.title = isInternalNewTabUrl(rawUrl) ? 'New Tab' : (title || 'Untitled');
    sendToChrome('tab-title', { tabId, title: tabData.title });
  });

  wc.on('page-favicon-updated', (_event, favicons) => {
    const rawUrl = wc.getURL();
    if (!isInternalNewTabUrl(rawUrl) && favicons && favicons.length > 0) {
      tabData.favicon = favicons[0];
      sendToChrome('tab-favicon', { tabId, favicon: favicons[0] });
    }
  });

  wc.on('media-started-playing', () => {
    sendToChrome('tab-audio', { tabId, audible: true, muted: wc.isAudioMuted() });
  });

  wc.on('media-paused', () => {
    sendToChrome('tab-audio', { tabId, audible: false, muted: wc.isAudioMuted() });
  });

  wc.on('found-in-page', (_event, result) => {
    sendToChrome('find-result', {
      tabId,
      activeMatchOrdinal: result.activeMatchOrdinal,
      matches: result.matches,
    });
  });

  wc.on('did-navigate', () => pushNavState(tabId));
  wc.on('did-navigate-in-page', () => pushNavState(tabId));

  wc.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (isMainFrame && errorCode !== -3 && validatedURL && !validatedURL.startsWith('data:')) {
      sendToChrome('tab-error', { tabId, error: `${errorDescription} (${errorCode})` });
      wc.loadURL(buildErrorPageUrl(validatedURL, errorCode, errorDescription));
    }
  });

  // Stability: recover cleanly if a tab's renderer crashes
  wc.on('render-process-gone', (_event, details) => {
    if (details.reason !== 'clean-exit') {
      const lastUrl = tabData.url || 'about:blank';
      sendToChrome('tab-error', { tabId, error: `Tab crashed (${details.reason})` });
      if (lastUrl.startsWith('http')) {
        wc.loadURL(buildErrorPageUrl(lastUrl, details.exitCode || -1, `Tab renderer exited: ${details.reason}`));
      }
    }
  });

  sendToChrome('tab-created', {
    tabId,
    title: tabData.title,
    url: tabData.url,
    spaceId,
  });

  if (attachImmediately) {
    switchTab(tabId);
  }
  wc.loadURL(targetUrl);
  return tabId;
}

function closeTab(tabId) {
  const tab = tabs.get(tabId);
  if (!tab) return;
  const closingSpaceId = tab.spaceId;

  if (splitTabId === tabId) {
    splitTabId = null;
  }

  if (mainWindow) {
    try {
      mainWindow.contentView.removeChildView(tab.view);
    } catch {
      // ignore
    }
  }
  if (!tab.view.webContents.isDestroyed()) {
    tab.view.webContents.close();
  }
  tabs.delete(tabId);
  sendToChrome('tab-closed', { tabId });

  if (activeTabId === tabId) {
    activeTabId = null;
    const sameSpace = Array.from(tabs.entries())
      .filter(([, data]) => data.spaceId === closingSpaceId)
      .map(([id]) => id);
    if (sameSpace.length > 0) {
      switchTab(sameSpace[sameSpace.length - 1]);
    } else {
      createTab('about:blank', closingSpaceId);
    }
  } else {
    attachActiveViews();
    emitSplitState();
  }
}

function isFocusBlocked(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return focusBlockedDomains.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

function buildFocusBlockPage(blockedUrl) {
  const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>Stay Focused — OXPID</title>
<style>
  body { margin:0; font-family:-apple-system,BlinkMacSystemFont,sans-serif;
         background:linear-gradient(145deg,#d7d5ee,#e8e6f6,#f6dce6);
         color:#1f1e2e; height:100vh; display:flex; align-items:center; justify-content:center; }
  .card { max-width:440px; padding:36px; border-radius:26px; background:rgba(255,255,255,.88);
          box-shadow:0 20px 60px rgba(31,30,46,.14); text-align:center; }
  h1 { font-size:26px; margin:0 0 8px; letter-spacing:-.02em; }
  p { font-size:13.5px; color:#5b5870; margin:0 0 18px; word-break:break-word; }
  .pill { display:inline-block; padding:6px 14px; border-radius:999px; background:#ecebff; color:#4f46e5;
          font-size:12px; font-weight:600; }
</style></head>
<body><div class="card">
  <h1>Stay Focused</h1>
  <p>OXPID Focus Blocker paused access to:<br><strong>${escapeHtml(blockedUrl)}</strong></p>
  <span class="pill">Disable Focus Blocker in the sidebar + menu</span>
</div></body></html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

function attachPrivacyShield(ses) {
  ses.webRequest.onBeforeRequest((details, callback) => {
    if (focusBlockerEnabled && details.resourceType === 'mainFrame' && details.url && isFocusBlocked(details.url)) {
      callback({ redirectURL: buildFocusBlockPage(details.url) });
      return;
    }
    if (shieldEnabled && details.url && isBlockedTracker(details.url)) {
      blockedCount += 1;
      emitShieldState();
      callback({ cancel: true });
      return;
    }
    callback({ cancel: false });
  });
}

function attachDownloadHandler(ses) {
  ses.on('will-download', (_event, item) => {
    const id = `dl-${++downloadCounter}`;
    const filename = item.getFilename();

    const emit = (state) => {
      sendToChrome('download-updated', {
        id,
        filename,
        receivedBytes: item.getReceivedBytes(),
        totalBytes: item.getTotalBytes(),
        state,
        savePath: item.getSavePath(),
      });
    };

    emit('progressing');
    item.on('updated', (_e, state) => emit(state));
    item.once('done', (_e, state) => emit(state));
  });
}

function registerPrivacyShield() {
  attachPrivacyShield(session.defaultSession);
}

function registerDownloadHandler() {
  attachDownloadHandler(session.defaultSession);
}

function createWindow() {
  const saved = loadWindowState();
  mainWindow = new BrowserWindow({
    width: saved.width,
    height: saved.height,
    ...(typeof saved.x === 'number' && typeof saved.y === 'number' ? { x: saved.x, y: saved.y } : {}),
    minWidth: 720,
    minHeight: 480,
    title: 'OXPID Browser',
    frame: false,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 16, y: 16 },
    backgroundColor: '#e2e0f0',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  mainWindow.loadURL(getAppUrl());

  mainWindow.webContents.on('did-finish-load', () => {
    emitShieldState(true);
    if (tabs.size === 0) {
      createTab('about:blank', 'personal');
    }
  });

  mainWindow.on('resize', layoutActiveView);
  mainWindow.on('close', saveWindowState);
  mainWindow.on('maximize', () => sendToChrome('window-maximized'));
  mainWindow.on('unmaximize', () => sendToChrome('window-unmaximized'));
  mainWindow.on('closed', () => {
    tabs.clear();
    activeTabId = null;
    mainWindow = null;
  });
}

// IPC handlers
ipcMain.on('create-tab', (_e, url, spaceId) => createTab(url, spaceId || 'personal'));
ipcMain.on('close-tab', (_e, tabId) => closeTab(tabId));
ipcMain.on('switch-tab', (_e, tabId) => switchTab(tabId));

ipcMain.on('navigate', (_e, tabId, url) => {
  const tab = tabs.get(tabId);
  if (!tab) return;
  tab.view.webContents.loadURL(normalizeUrl(url, tab.spaceId));
});

ipcMain.on('go-back', (_e, tabId) => {
  const tab = tabs.get(tabId);
  if (tab && tab.view.webContents.navigationHistory.canGoBack()) {
    tab.view.webContents.navigationHistory.goBack();
  }
});

ipcMain.on('go-forward', (_e, tabId) => {
  const tab = tabs.get(tabId);
  if (tab && tab.view.webContents.navigationHistory.canGoForward()) {
    tab.view.webContents.navigationHistory.goForward();
  }
});

ipcMain.on('refresh', (_e, tabId) => {
  const tab = tabs.get(tabId);
  if (tab) tab.view.webContents.reload();
});

ipcMain.on('stop', (_e, tabId) => {
  const tab = tabs.get(tabId);
  if (tab) tab.view.webContents.stop();
});

ipcMain.on('set-muted', (_e, tabId, muted) => {
  const tab = tabs.get(tabId);
  if (!tab) return;
  tab.view.webContents.setAudioMuted(Boolean(muted));
  sendToChrome('tab-audio', {
    tabId,
    audible: tab.view.webContents.isCurrentlyAudible(),
    muted: Boolean(muted),
  });
});

ipcMain.on('set-shield-enabled', (_e, enabled) => {
  shieldEnabled = Boolean(enabled);
  emitShieldState(true);
});

ipcMain.on('set-focus-blocker', (_e, enabled, customDomains) => {
  focusBlockerEnabled = Boolean(enabled);
  if (Array.isArray(customDomains) && customDomains.length > 0) {
    focusBlockedDomains = customDomains.map((d) => String(d).toLowerCase().trim()).filter(Boolean);
  }
  sendToChrome('focus-blocker-updated', { enabled: focusBlockerEnabled, domains: focusBlockedDomains });
});

ipcMain.on('toggle-reader-mode', async (_e, tabId) => {
  const tab = tabs.get(tabId);
  if (!tab) return;
  const wc = tab.view.webContents;
  if (wc.getURL().startsWith('data:text/html')) {
    if (wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack();
    return;
  }
  try {
    const article = await wc.executeJavaScript(`(() => {
      const title = document.title || '';
      const root = document.querySelector('article, main, [role="main"]') || document.body;
      const blocks = Array.from(root.querySelectorAll('h1,h2,h3,p,blockquote,li'))
        .map(el => ({ tag: el.tagName.toLowerCase(), text: (el.innerText || '').trim() }))
        .filter(b => b.text.length > 20)
        .slice(0, 120);
      return { title, blocks, url: location.href };
    })()`);
    const bodyHtml = (article.blocks || [])
      .map((b) => `<${b.tag}>${escapeHtml(b.text)}</${b.tag}>`)
      .join('\n');
    const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>${escapeHtml(article.title)} — Reader</title>
<style>
  body { margin:0; padding:56px 24px 96px; background:#faf7f2; color:#23201b;
         font-family:Georgia,'Iowan Old Style',serif; line-height:1.75; }
  main { max-width:680px; margin:0 auto; }
  .meta { font-family:-apple-system,sans-serif; font-size:12px; color:#80796c; margin-bottom:28px; }
  h1 { font-size:32px; line-height:1.25; margin:0 0 18px; letter-spacing:-.02em; }
  h2 { font-size:22px; margin:32px 0 10px; }
  h3 { font-size:18px; margin:24px 0 8px; }
  p, li { font-size:18px; margin:0 0 16px; }
  blockquote { border-left:3px solid #635bff; padding-left:16px; color:#544f46; margin:20px 0; font-style:italic; }
  a { color:#635bff; font-family:-apple-system,sans-serif; font-size:12px; text-decoration:none; }
</style></head>
<body><main>
  <div class="meta">OXPID Reader Mode · <a href="${escapeHtml(article.url)}">View Original</a></div>
  <h1>${escapeHtml(article.title)}</h1>
  ${bodyHtml || '<p>No readable article text found on this page.</p>'}
</main></body></html>`;
    wc.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  } catch (err) {
    console.error('[ReaderMode]', err);
  }
});

ipcMain.on('toggle-split-view', (_e, secondTabId) => {
  if (!activeTabId) return;
  if (splitTabId && !secondTabId) {
    splitTabId = null;
    attachActiveViews();
    emitSplitState();
    return;
  }
  if (secondTabId && tabs.has(secondTabId) && secondTabId !== activeTabId) {
    splitTabId = secondTabId;
  } else {
    const currentSpace = tabs.get(activeTabId)?.spaceId || 'personal';
    const other = Array.from(tabs.entries()).find(
      ([id, data]) => id !== activeTabId && data.spaceId === currentSpace
    );
    if (other) {
      splitTabId = other[0];
    } else {
      splitTabId = createTab('about:blank', currentSpace, false);
    }
  }
  attachActiveViews();
  emitSplitState();
});

ipcMain.on('close-split-view', () => {
  splitTabId = null;
  attachActiveViews();
  emitSplitState();
});

ipcMain.on('swap-split-view', () => {
  if (!splitTabId || !activeTabId) return;
  const prevPrimary = activeTabId;
  activeTabId = splitTabId;
  splitTabId = prevPrimary;
  attachActiveViews();
  sendToChrome('tab-switched', { tabId: activeTabId });
  pushNavState(activeTabId);
  emitSplitState();
});

ipcMain.on('open-glance', (_e, url, spaceId) => {
  openGlancePreview(url, spaceId || tabs.get(activeTabId)?.spaceId || 'personal');
});

ipcMain.on('open-command-palette', (_e, payload) => {
  const tabList = Array.from(tabs.entries()).map(([id, data]) => ({
    id,
    title: data.title || 'New Tab',
    url: data.url || '',
    spaceId: data.spaceId || 'personal',
  }));
  openCommandPalette({
    ...(payload || {}),
    currentUrl: tabs.get(activeTabId)?.url || '',
    tabs: tabList,
  });
});

ipcMain.on('close-command-palette', () => closeCommandPalette());

ipcMain.on('set-views-visible', (_e, visible) => {
  viewsVisible = Boolean(visible);
  attachActiveViews();
});

ipcMain.handle('get-suggestions', async (_e, query) => {
  const q = String(query || '').trim();
  if (q.length < 2) return [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1800);
  try {
    const endpoint =
      searchEngine === 'duckduckgo'
        ? `https://duckduckgo.com/ac/?q=${encodeURIComponent(q)}&type=list`
        : `https://suggestqueries.google.com/complete/search?client=firefox&q=${encodeURIComponent(q)}`;
    const res = await fetch(endpoint, { signal: controller.signal });
    if (!res.ok) return [];
    const data = await res.json();
    if (Array.isArray(data) && Array.isArray(data[1])) {
      return data[1].filter((s) => typeof s === 'string').slice(0, 6);
    }
    return [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
});

ipcMain.on('command-execute', (_e, cmd = {}) => {
  closeCommandPalette();
  switch (cmd.type) {
    case 'navigate':
      if (activeTabId && cmd.value) {
        const tab = tabs.get(activeTabId);
        if (tab) tab.view.webContents.loadURL(normalizeUrl(cmd.value));
      }
      break;
    case 'new-tab':
      createTab(cmd.value || 'about:blank', cmd.spaceId || tabs.get(activeTabId)?.spaceId || 'personal');
      break;
    case 'switch-tab':
      if (cmd.tabId && tabs.has(cmd.tabId)) {
        switchTab(cmd.tabId);
      }
      break;
    case 'forward-action':
      sendToChrome('command-palette-execute', cmd);
      break;
    default:
      break;
  }
});

ipcMain.on('find-in-page', (_e, tabId, text, options = {}) => {
  const tab = tabs.get(tabId);
  if (!tab) return;
  if (!text) {
    tab.view.webContents.stopFindInPage('clearSelection');
    return;
  }
  tab.view.webContents.findInPage(text, {
    forward: options.forward !== false,
    findNext: Boolean(options.findNext),
    matchCase: Boolean(options.matchCase),
  });
});

ipcMain.on('stop-find-in-page', (_e, tabId) => {
  const tab = tabs.get(tabId);
  if (tab) tab.view.webContents.stopFindInPage('clearSelection');
});

ipcMain.on('reveal-in-finder', (_e, filePath) => {
  if (typeof filePath === 'string' && filePath.length > 0) {
    shell.showItemInFolder(filePath);
  }
});

ipcMain.on('copy-text', (_e, text) => {
  if (typeof text === 'string') {
    clipboard.writeText(text);
  }
});

ipcMain.on('toggle-devtools', (_e, tabId) => {
  const tab = tabs.get(tabId);
  if (!tab) return;
  const wc = tab.view.webContents;
  if (wc.isDevToolsOpened()) wc.closeDevTools();
  else wc.openDevTools({ mode: 'detach' });
});

ipcMain.on('set-zoom', (_e, tabId, factor) => {
  const tab = tabs.get(tabId);
  if (!tab || typeof factor !== 'number') return;
  tab.view.webContents.setZoomFactor(Math.max(0.5, Math.min(2.5, factor)));
});

ipcMain.on('set-viewport-insets', (_e, insets) => {
  if (insets && typeof insets === 'object') {
    viewportInsets = {
      left: typeof insets.left === 'number' ? Math.round(insets.left) : viewportInsets.left,
      top: typeof insets.top === 'number' ? Math.round(insets.top) : viewportInsets.top,
      right: typeof insets.right === 'number' ? Math.round(insets.right) : viewportInsets.right,
      bottom: typeof insets.bottom === 'number' ? Math.round(insets.bottom) : viewportInsets.bottom,
    };
    layoutActiveView();
  }
});

ipcMain.on('set-search-engine', (_e, engine) => {
  setActiveSearchEngine(engine);
});

ipcMain.on('show-more-menu', (_e, payload = {}) => {
  if (!mainWindow) return;
  const bookmarks = Array.isArray(payload.bookmarks) ? payload.bookmarks : [];
  const history = Array.isArray(payload.history) ? payload.history : [];
  const currentEngine = payload.searchEngine || searchEngine;
  const currentZoom = typeof payload.zoomFactor === 'number' ? payload.zoomFactor : 1;
  const activeUrl = typeof payload.activeUrl === 'string' ? payload.activeUrl : '';
  const hasClosedTabs = Boolean(payload.hasClosedTabs);
  const currentSpace = tabs.get(activeTabId)?.spaceId || 'personal';

  const navigateActive = (url) => {
    if (!activeTabId) return;
    const tab = tabs.get(activeTabId);
    if (tab) tab.view.webContents.loadURL(normalizeUrl(url, tab.spaceId));
  };

  const setZoomActive = (factor) => {
    if (!activeTabId) return;
    const tab = tabs.get(activeTabId);
    if (!tab) return;
    const clamped = Math.max(0.5, Math.min(2.5, Number(factor.toFixed(1))));
    tab.view.webContents.setZoomFactor(clamped);
  };

  const template = [
    { label: 'New Tab', accelerator: 'CmdOrCtrl+T', click: () => createTab('about:blank', currentSpace) },
    { label: 'Duplicate Tab', enabled: Boolean(activeUrl), click: () => sendToChrome('trigger-duplicate-tab', {}) },
    { label: 'Reopen Closed Tab', accelerator: 'Shift+CmdOrCtrl+T', enabled: hasClosedTabs, click: () => sendToChrome('trigger-reopen-tab', {}) },
    { label: 'Copy Current URL', enabled: Boolean(activeUrl), click: () => clipboard.writeText(activeUrl) },
    { type: 'separator' },
    {
      label: `Privacy Shield (${shieldEnabled ? `On · ${blockedCount} blocked` : 'Off'})`,
      type: 'checkbox',
      checked: shieldEnabled,
      click: () => {
        shieldEnabled = !shieldEnabled;
        emitShieldState();
      },
    },
    { label: 'Find in Page…', accelerator: 'CmdOrCtrl+F', click: () => sendToChrome('trigger-find', {}) },
    {
      label: `Zoom (${Math.round(currentZoom * 100)}%)`,
      submenu: [
        { label: 'Zoom In', accelerator: 'CmdOrCtrl+=', click: () => setZoomActive(currentZoom + 0.1) },
        { label: 'Zoom Out', accelerator: 'CmdOrCtrl+-', click: () => setZoomActive(currentZoom - 0.1) },
        { label: 'Actual Size (100%)', accelerator: 'CmdOrCtrl+0', click: () => setZoomActive(1) },
      ],
    },
    {
      label: 'Search Engine',
      submenu: [
        { label: 'DuckDuckGo', type: 'radio', checked: currentEngine === 'duckduckgo', click: () => setActiveSearchEngine('duckduckgo') },
        { label: 'Google', type: 'radio', checked: currentEngine === 'google', click: () => setActiveSearchEngine('google') },
        { label: 'Bing', type: 'radio', checked: currentEngine === 'bing', click: () => setActiveSearchEngine('bing') },
      ],
    },
    { type: 'separator' },
    {
      label: `Bookmarks (${bookmarks.length})`,
      submenu: bookmarks.length > 0
        ? bookmarks.slice(0, 20).map((b) => ({
            label: (b.title || b.url).slice(0, 50),
            click: () => navigateActive(b.url),
          }))
        : [{ label: 'No bookmarks yet', enabled: false }],
    },
    {
      label: `History (${history.length})`,
      submenu: history.length > 0
        ? history.slice(0, 20).map((h) => ({
            label: (h.title || h.url).slice(0, 50),
            click: () => navigateActive(h.url),
          }))
        : [{ label: 'History is empty', enabled: false }],
    },
    { type: 'separator' },
    {
      label: 'Welcome Tour…',
      click: () => sendToChrome('trigger-onboarding', {}),
    },
    {
      label: 'Keyboard Shortcuts…',
      click: () => {
        dialog.showMessageBox(mainWindow, {
          type: 'info',
          title: 'OXPID Browser Shortcuts',
          message: 'Keyboard Shortcuts',
          detail: [
            '⌘T — New Tab',
            '⇧⌘T — Reopen Closed Tab',
            '⌘W — Close Tab',
            '⌘L / ⌘K — Focus URL Bar',
            '⌘S — Toggle Sidebar',
            '⌘\\ — Toggle Split View',
            '⌘F — Find in Page',
            'Right-click Link — Glance Preview / Split View',
            '⌘D — Bookmark Current Page',
            '⌘R — Reload · Esc — Stop',
            '⌘1–9 — Jump to Tab in Space',
            '⌃Tab / ⇧⌃Tab — Cycle Tabs',
            '⌘+ / ⌘- / ⌘0 — Zoom',
            '⌥⌘I / F12 — DevTools',
          ].join('\n'),
        });
      },
    },
    {
      label: 'Clear Space Data…',
      click: async () => {
        const res = await dialog.showMessageBox(mainWindow, {
          type: 'warning',
          buttons: ['Cancel', 'Clear Data'],
          defaultId: 0,
          title: 'Clear Space Data',
          message: `Clear cache & cookies for "${currentSpace}" Space?`,
          detail: 'Other Spaces will stay completely untouched.',
        });
        if (res.response === 1) {
          const ses = getSpaceSession(currentSpace);
          await ses.clearStorageData();
          await ses.clearCache();
          const active = tabs.get(activeTabId);
          if (active && !active.view.webContents.isDestroyed()) {
            active.view.webContents.reload();
          }
        }
      },
    },
    {
      label: 'Engine && Memory Info…',
      click: () => {
        const metrics = app.getAppMetrics();
        const totalMB = metrics.reduce((sum, m) => sum + (m.memory?.workingSetSize || 0), 0) / 1024;
        const lines = [
          `Open Tabs: ${tabs.size}`,
          `Isolated Space Partitions: ${initializedPartitions.size}`,
          `Active Processes: ${metrics.length}`,
          `Total Memory (Working Set): ${totalMB.toFixed(1)} MB`,
          `Trackers Blocked: ${blockedCount}`,
          `GPU Rasterization & Zero-Copy: Enabled`,
          `Background Tab Throttling: Enabled`,
          `V8 Bytecode Caching: bypassHeatCheck`,
        ];
        dialog.showMessageBox(mainWindow, {
          type: 'info',
          title: 'OXPID Engine Status',
          message: 'Engine & Memory Status',
          detail: lines.join('\n'),
        });
      },
    },
    {
      label: 'Toggle DevTools',
      accelerator: 'Alt+CmdOrCtrl+I',
      click: () => {
        if (!activeTabId) return;
        const tab = tabs.get(activeTabId);
        if (!tab) return;
        const wc = tab.view.webContents;
        if (wc.isDevToolsOpened()) wc.closeDevTools();
        else wc.openDevTools({ mode: 'detach' });
      },
    },
  ];

  Menu.buildFromTemplate(template).popup({ window: mainWindow });
});

ipcMain.on('minimize-window', () => mainWindow?.minimize());
ipcMain.on('maximize-window', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.on('close-window', () => mainWindow?.close());
ipcMain.handle('is-maximized', () => mainWindow?.isMaximized() ?? false);

function showShortcutsDialog() {
  if (!mainWindow) return;
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'OXPID Browser Shortcuts',
    message: 'Keyboard Shortcuts',
    detail: [
      '⌘T — New Tab Search',
      '⇧⌘T — Reopen Closed Tab',
      '⌘W — Close Tab',
      '⌘L / ⌘K — Command Bar',
      '⌘S — Toggle Sidebar',
      '⇧⌘D — Compact / Distraction-Free Mode',
      '⌘\\ — Toggle Split View',
      '⌥⌘R — Reading Mode',
      '⌘F — Find in Page',
      '⌘D — Bookmark Current Page',
      '⌘R — Reload · Esc — Stop',
      '⌘1–9 — Jump to Tab in Space',
      '⌃Tab / ⇧⌃Tab — Cycle Tabs',
      '⌥⌘I / F12 — DevTools',
    ].join('\n'),
  });
}

function showEngineInfoDialog() {
  if (!mainWindow) return;
  const metrics = app.getAppMetrics();
  const totalMB = metrics.reduce((sum, m) => sum + (m.memory?.workingSetSize || 0), 0) / 1024;
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'OXPID Engine Status',
    message: 'Engine & Memory Status',
    detail: [
      `Open Tabs: ${tabs.size}`,
      `Isolated Space Partitions: ${initializedPartitions.size}`,
      `Active Processes: ${metrics.length}`,
      `Total Memory (Working Set): ${totalMB.toFixed(1)} MB`,
      `Trackers Blocked: ${blockedCount}`,
      `GPU Rasterization & Zero-Copy: Enabled`,
      `Background Tab Throttling: Enabled`,
      `V8 Bytecode Caching: bypassHeatCheck`,
    ].join('\n'),
  });
}

function buildAppMenu() {
  const isMac = process.platform === 'darwin';
  const getActiveWc = () => {
    const t = tabs.get(activeTabId);
    return t && !t.view.webContents.isDestroyed() ? t.view.webContents : null;
  };
  const currentSpace = () => tabs.get(activeTabId)?.spaceId || 'personal';

  const template = [
    ...(isMac
      ? [
          {
            label: 'OXPID Browser',
            submenu: [
              { role: 'about', label: 'About OXPID Browser' },
              { type: 'separator' },
              { label: 'Welcome Tour…', click: () => sendToChrome('trigger-onboarding', {}) },
              { label: 'Keyboard Shortcuts…', click: showShortcutsDialog },
              { label: 'Engine && Memory Info…', click: showEngineInfoDialog },
              { type: 'separator' },
              { role: 'hide', label: 'Hide OXPID Browser' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit', label: 'Quit OXPID Browser' },
            ],
          },
        ]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'New Tab',
          accelerator: 'CmdOrCtrl+T',
          click: () => sendToChrome('command-palette-execute', { value: 'open-new-tab' }),
        },
        {
          label: 'Open Command Bar',
          accelerator: 'CmdOrCtrl+K',
          click: () => openCommandPalette({ mode: 'navigate', currentUrl: tabs.get(activeTabId)?.url || '', tabs: Array.from(tabs.entries()).map(([id, d]) => ({ id, title: d.title, url: d.url, spaceId: d.spaceId })) }),
        },
        { label: 'Reopen Closed Tab', accelerator: 'Shift+CmdOrCtrl+T', click: () => sendToChrome('trigger-reopen-tab', {}) },
        { type: 'separator' },
        {
          label: 'Open Page in Default Browser',
          click: () => {
            const url = getActiveWc()?.getURL() || '';
            if (url.startsWith('http')) shell.openExternal(url);
          },
        },
        {
          label: 'Print…',
          accelerator: 'CmdOrCtrl+P',
          click: () => getActiveWc()?.print(),
        },
        { type: 'separator' },
        { label: 'Close Tab', accelerator: 'CmdOrCtrl+W', click: () => { if (activeTabId) closeTab(activeTabId); } },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
        { type: 'separator' },
        { label: 'Find in Page…', accelerator: 'CmdOrCtrl+F', click: () => sendToChrome('trigger-find', {}) },
      ],
    },
    {
      label: 'View',
      submenu: [
        { label: 'Toggle Sidebar', accelerator: 'CmdOrCtrl+S', click: () => sendToChrome('command-palette-execute', { value: 'toggle-sidebar' }) },
        { label: 'Compact / Distraction-Free Mode', accelerator: 'Shift+CmdOrCtrl+D', click: () => sendToChrome('command-palette-execute', { value: 'toggle-focus' }) },
        { label: 'Toggle Split View', accelerator: 'CmdOrCtrl+\\', click: () => sendToChrome('command-palette-execute', { value: 'toggle-split' }) },
        { label: 'Swap Split Panes', click: () => { if (splitTabId && activeTabId) { const prev = activeTabId; activeTabId = splitTabId; splitTabId = prev; attachActiveViews(); sendToChrome('tab-switched', { tabId: activeTabId }); emitSplitState(); } } },
        { type: 'separator' },
        { label: 'Reading Mode', accelerator: 'Alt+CmdOrCtrl+R', click: () => sendToChrome('command-palette-execute', { value: 'reader-mode' }) },
        { label: 'Reload Page', accelerator: 'CmdOrCtrl+R', click: () => getActiveWc()?.reload() },
        { type: 'separator' },
        { label: 'Toggle DevTools', accelerator: 'Alt+CmdOrCtrl+I', click: () => { const wc = getActiveWc(); if (wc) { wc.isDevToolsOpened() ? wc.closeDevTools() : wc.openDevTools({ mode: 'detach' }); } } },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Spaces',
      submenu: [
        { label: 'Personal', click: () => sendToChrome('command-palette-execute', { value: 'space', spaceId: 'personal' }) },
        { label: 'Work', click: () => sendToChrome('command-palette-execute', { value: 'space', spaceId: 'work' }) },
        { label: 'Build', click: () => sendToChrome('command-palette-execute', { value: 'space', spaceId: 'build' }) },
        { type: 'separator' },
        {
          label: 'Clear Active Space Data…',
          click: async () => {
            const sp = currentSpace();
            const res = await dialog.showMessageBox(mainWindow, {
              type: 'warning',
              buttons: ['Cancel', 'Clear Data'],
              defaultId: 0,
              title: 'Clear Space Data',
              message: `Clear cache & cookies for "${sp}" Space?`,
              detail: 'Other Spaces stay untouched.',
            });
            if (res.response === 1) {
              const ses = getSpaceSession(sp);
              await ses.clearStorageData();
              await ses.clearCache();
              getActiveWc()?.reload();
            }
          },
        },
      ],
    },
    {
      label: 'Tabs',
      submenu: [
        { label: 'Duplicate Tab', click: () => sendToChrome('trigger-duplicate-tab', {}) },
        { label: 'Glance Preview (Peek)', click: () => { const url = getActiveWc()?.getURL(); if (url && url.startsWith('http')) openGlancePreview(url, currentSpace()); } },
        { label: 'Reopen Closed Tab', accelerator: 'Shift+CmdOrCtrl+T', click: () => sendToChrome('trigger-reopen-tab', {}) },
        { type: 'separator' },
        { label: 'Close Tab', accelerator: 'CmdOrCtrl+W', click: () => { if (activeTabId) closeTab(activeTabId); } },
      ],
    },
    {
      label: 'Privacy',
      submenu: [
        {
          label: `Privacy Shield (${shieldEnabled ? `${blockedCount} blocked` : 'Off'})`,
          type: 'checkbox',
          checked: shieldEnabled,
          click: () => {
            shieldEnabled = !shieldEnabled;
            emitShieldState(true);
          },
        },
        {
          label: 'Focus Blocker',
          type: 'checkbox',
          checked: focusBlockerEnabled,
          click: () => {
            focusBlockerEnabled = !focusBlockerEnabled;
            sendToChrome('focus-blocker-updated', { enabled: focusBlockerEnabled, domains: focusBlockedDomains });
            buildAppMenu();
          },
        },
        { type: 'separator' },
        {
          label: 'Search Engine',
          submenu: [
            { label: 'DuckDuckGo', type: 'radio', checked: searchEngine === 'duckduckgo', click: () => setActiveSearchEngine('duckduckgo') },
            { label: 'Google', type: 'radio', checked: searchEngine === 'google', click: () => setActiveSearchEngine('google') },
            { label: 'Bing', type: 'radio', checked: searchEngine === 'bing', click: () => setActiveSearchEngine('bing') },
          ],
        },
      ],
    },
    {
      label: 'Window',
      submenu: [{ role: 'minimize' }, { role: 'zoom' }, { type: 'separator' }, { role: 'front' }],
    },
    {
      label: 'Help',
      submenu: [
        { label: 'Keyboard Shortcuts…', click: showShortcutsDialog },
        { label: 'Welcome Tour…', click: () => sendToChrome('trigger-onboarding', {}) },
        { type: 'separator' },
        { label: 'GitHub Repository', click: () => shell.openExternal('https://github.com/threatthriver/x64-browser') },
        { label: 'Report an Issue', click: () => shell.openExternal('https://github.com/threatthriver/x64-browser/issues') },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  registerPrivacyShield();
  registerDownloadHandler();
  buildAppMenu();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
