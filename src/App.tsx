import { useEffect, useCallback, useState, useRef, useMemo } from 'react';
import { PanelLeftOpen } from 'lucide-react';
import { ArcSidebar, type ActiveDownload } from './components/ArcSidebar';
import { NewTab } from './components/NewTab';
import { CommandPalette } from './components/CommandPalette';
import { Onboarding } from './components/Onboarding';
import { useTabStore, type Tab } from './stores/useTabStore';
import { ARC_SPACES, type ArcSpace, useSettingsStore } from './stores/useSettingsStore';
import { useBookmarkStore } from './stores/useBookmarkStore';
import { useHistoryStore } from './stores/useHistoryStore';
import { useFavoritesStore } from './stores/useFavoritesStore';
import './index.css';

const SIDEBAR_WIDTH = 264;
const FRAME_INSET = 10;

function BrowserShell() {
  const { tabs, closedTabs, activeTabId, addTab, removeTab, popClosedTab, updateTab, togglePin, switchTab } =
    useTabStore();
  const { settings, updateSettings } = useSettingsStore();
  const { bookmarks, addBookmark, removeBookmark } = useBookmarkStore();
  const { history, addEntry } = useHistoryStore();
  const { favorites } = useFavoritesStore();

  const [activeTab, setActiveTab] = useState<Tab | null>(null);
  const [loadProgress, setLoadProgress] = useState(0);
  const [zoomFactor, setZoomFactor] = useState(1);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findResult, setFindResult] = useState<{ activeMatchOrdinal: number; matches: number } | null>(null);
  const [downloads, setDownloads] = useState<ActiveDownload[]>([]);
  const [shieldEnabled, setShieldEnabled] = useState(true);
  const [blockedCount, setBlockedCount] = useState(0);
  const [focusBlockerEnabled, setFocusBlockerEnabled] = useState(false);
  const [distractionFree, setDistractionFree] = useState(false);
  const [splitTabId, setSplitTabId] = useState<string | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(!settings.hasCompletedOnboarding);

  const activeSpaceIdRef = useRef(settings.activeSpaceId);
  activeSpaceIdRef.current = settings.activeSpaceId;

  const activeSpace: ArcSpace =
    ARC_SPACES.find((s) => s.id === settings.activeSpaceId) || ARC_SPACES[0];
  const activeGradient = settings.spaceTints?.[activeSpace.id] || activeSpace.bgGradient;

  const spaceTabs = useMemo(
    () => tabs.filter((t) => t.spaceId === settings.activeSpaceId),
    [tabs, settings.activeSpaceId]
  );

  // Hide native WebContentsViews whenever full-screen Onboarding is open
  useEffect(() => {
    window.x64Browser?.setViewsVisible(!showOnboarding);
  }, [showOnboarding]);

  // Sync Arc framed viewport insets to Electron WebContentsView
  useEffect(() => {
    window.x64Browser?.setViewportInsets({
      left: !distractionFree && sidebarOpen ? SIDEBAR_WIDTH : distractionFree ? 6 : 0,
      top: distractionFree ? 0 : sidebarOpen ? FRAME_INSET : 38,
      right: !distractionFree && sidebarOpen ? FRAME_INSET : 0,
      bottom: !distractionFree && sidebarOpen ? FRAME_INSET : 0,
    });
  }, [sidebarOpen, distractionFree]);

  useEffect(() => {
    window.x64Browser?.setSearchEngine(settings.searchEngine);
  }, [settings.searchEngine]);

  useEffect(() => {
    if (activeTabId) {
      const tab = tabs.find((t) => t.id === activeTabId) || null;
      setActiveTab(tab);
      setLoadProgress(tab?.loadProgress || 0);
    } else {
      setActiveTab(null);
      setLoadProgress(0);
    }
  }, [activeTabId, tabs]);

  const handleSelectSpace = useCallback((spaceId: ArcSpace['id']) => {
    updateSettings({ activeSpaceId: spaceId });
    const existing = useTabStore.getState().tabs.filter((t) => t.spaceId === spaceId);
    if (existing.length > 0) {
      const target = existing[existing.length - 1];
      switchTab(target.id);
      window.x64Browser?.switchTab(target.id);
    } else {
      window.x64Browser?.createTab('about:blank', spaceId);
    }
  }, [updateSettings, switchTab]);

  const handleCreateTab = useCallback((url = 'about:blank') => {
    window.x64Browser?.createTab(url, activeSpaceIdRef.current);
  }, []);

  const handleReopenClosedTab = useCallback(() => {
    const last = popClosedTab();
    if (!last) return;
    updateSettings({ activeSpaceId: last.spaceId });
    window.x64Browser?.createTab(last.url, last.spaceId);
  }, [popClosedTab, updateSettings]);

  const handleDuplicateTab = useCallback(() => {
    const current = useTabStore.getState().tabs.find((t) => t.id === useTabStore.getState().activeTabId);
    if (current?.url) {
      window.x64Browser?.createTab(current.url, current.spaceId);
    }
  }, []);

  const handleToggleShield = useCallback(() => {
    const next = !shieldEnabled;
    setShieldEnabled(next);
    window.x64Browser?.setShieldEnabled(next);
  }, [shieldEnabled]);

  const handleToggleFocusBlocker = useCallback(() => {
    const next = !focusBlockerEnabled;
    setFocusBlockerEnabled(next);
    window.x64Browser?.setFocusBlocker(next);
  }, [focusBlockerEnabled]);

  const handleToggleReaderMode = useCallback(() => {
    const id = useTabStore.getState().activeTabId;
    if (id) window.x64Browser?.toggleReaderMode(id);
  }, []);

  const handleToggleDistractionFree = useCallback(() => {
    setDistractionFree((v) => !v);
  }, []);

  const handleToggleSplit = useCallback(() => {
    window.x64Browser?.toggleSplitView();
  }, []);

  const handleSwapSplit = useCallback(() => {
    window.x64Browser?.swapSplitView();
  }, []);

  const handleOpenCommandPalette = useCallback((mode: 'navigate' | 'new-tab' = 'navigate') => {
    window.x64Browser?.openCommandPalette({
      mode,
      currentUrl: useTabStore.getState().tabs.find((t) => t.id === useTabStore.getState().activeTabId)?.url || '',
      bookmarks: bookmarks.map((b) => ({ title: b.title, url: b.url })),
      favorites: favorites.map((f) => ({ name: f.name, url: f.url })),
      history: history.slice(0, 30).map((h) => ({ title: h.title, url: h.url })),
      searchEngine: settings.searchEngine,
    });
  }, [bookmarks, favorites, history, settings.searchEngine]);

  const handleOpenFind = useCallback(() => {
    setSidebarOpen(true);
    setFindOpen(true);
  }, []);

  const handleFindChange = useCallback((value: string) => {
    setFindQuery(value);
    const id = useTabStore.getState().activeTabId;
    if (!id) return;
    if (!value) {
      setFindResult(null);
      window.x64Browser?.stopFindInPage(id);
    } else {
      window.x64Browser?.findInPage(id, value, { forward: true, findNext: false });
    }
  }, []);

  const handleFindNext = useCallback((forward: boolean) => {
    const id = useTabStore.getState().activeTabId;
    if (!id || !findQuery) return;
    window.x64Browser?.findInPage(id, findQuery, { forward, findNext: true });
  }, [findQuery]);

  const handleFindClose = useCallback(() => {
    setFindOpen(false);
    setFindResult(null);
    const id = useTabStore.getState().activeTabId;
    if (id) window.x64Browser?.stopFindInPage(id);
  }, []);

  useEffect(() => {
    const api = window.x64Browser;
    if (!api) return;

    const offCreated = api.on('tab-created', ({ tabId, title, url, spaceId }) => {
      addTab({ id: tabId, title, url, loading: false, spaceId: spaceId || activeSpaceIdRef.current });
    });

    const offShield = api.on('shield-updated', ({ enabled, blockedCount: count }) => {
      setShieldEnabled(Boolean(enabled));
      if (typeof count === 'number') setBlockedCount(count);
    });

    const offSplit = api.on('split-changed', ({ splitTabId: nextSplit }) => {
      setSplitTabId(nextSplit || null);
    });

    const offFocusBlocker = api.on('focus-blocker-updated', ({ enabled }) => {
      setFocusBlockerEnabled(Boolean(enabled));
    });

    const offClosed = api.on('tab-closed', ({ tabId }) => {
      removeTab(tabId);
    });

    const offSwitched = api.on('tab-switched', ({ tabId }) => {
      switchTab(tabId);
    });

    const offLoading = api.on('tab-loading', ({ tabId, loading }) => {
      updateTab(tabId, { loading });
    });

    const offTitle = api.on('tab-title', ({ tabId, title }) => {
      updateTab(tabId, { title });
    });

    const offFavicon = api.on('tab-favicon', ({ tabId, favicon }) => {
      updateTab(tabId, { favicon });
    });

    const offAudio = api.on('tab-audio', ({ tabId, audible, muted }) => {
      updateTab(tabId, { audible, muted });
    });

    const offFindResult = api.on('find-result', ({ tabId, activeMatchOrdinal, matches }) => {
      if (tabId === useTabStore.getState().activeTabId) {
        setFindResult({ activeMatchOrdinal, matches });
      }
    });

    const offDownload = api.on('download-updated', (dl: ActiveDownload) => {
      setDownloads((prev) => {
        const idx = prev.findIndex((item) => item.id === dl.id);
        if (idx === -1) return [...prev, dl];
        const next = [...prev];
        next[idx] = dl;
        return next;
      });
    });

    const offNavigate = api.on('tab-navigate', ({ tabId, url, title, favicon, canGoBack, canGoForward }) => {
      updateTab(tabId, {
        url,
        ...(title !== undefined ? { title } : {}),
        ...(favicon !== undefined ? { favicon } : {}),
        ...(canGoBack !== undefined ? { canGoBack } : {}),
        ...(canGoForward !== undefined ? { canGoForward } : {}),
      });
      if (url && url.startsWith('http')) {
        addEntry(url, title || url);
      }
    });

    const offProgress = api.on('tab-progress', ({ tabId, progress }) => {
      updateTab(tabId, { loadProgress: progress });
      setLoadProgress((prev) => (tabId === useTabStore.getState().activeTabId ? progress : prev));
    });

    const offError = api.on('tab-error', ({ tabId, error }) => {
      updateTab(tabId, { error: { code: -1, description: error }, loading: false });
    });

    const offEngine = api.on('search-engine-changed', ({ engine }) => {
      if (engine === 'duckduckgo' || engine === 'google' || engine === 'bing') {
        updateSettings({ searchEngine: engine });
      }
    });

    const offTriggerFind = api.on('trigger-find', () => handleOpenFind());
    const offTriggerReopen = api.on('trigger-reopen-tab', () => handleReopenClosedTab());
    const offTriggerDup = api.on('trigger-duplicate-tab', () => handleDuplicateTab());
    const offOnboarding = api.on('trigger-onboarding', () => setShowOnboarding(true));

    const offCommandExec = api.on('command-palette-execute', (cmd) => {
      if (!cmd) return;
      if (cmd.value === 'toggle-split') handleToggleSplit();
      else if (cmd.value === 'toggle-sidebar') setSidebarOpen((v) => !v);
      else if (cmd.value === 'toggle-focus') handleToggleDistractionFree();
      else if (cmd.value === 'reader-mode') handleToggleReaderMode();
      else if (cmd.value === 'open-new-tab') handleOpenCommandPalette('new-tab');
      else if (cmd.value === 'reload') {
        const id = useTabStore.getState().activeTabId;
        if (id) window.x64Browser?.refresh(id);
      } else if (cmd.value === 'toggle-shield') {
        setShieldEnabled((prev) => {
          const next = !prev;
          window.x64Browser?.setShieldEnabled(next);
          return next;
        });
      } else if (cmd.value === 'devtools') {
        const id = useTabStore.getState().activeTabId;
        if (id) window.x64Browser?.toggleDevTools(id);
      } else if (cmd.value === 'space' && cmd.spaceId) {
        handleSelectSpace(cmd.spaceId as ArcSpace['id']);
      }
    });

    return () => {
      offCreated();
      offClosed();
      offSwitched();
      offLoading();
      offTitle();
      offFavicon();
      offAudio();
      offFindResult();
      offDownload();
      offNavigate();
      offProgress();
      offError();
      offEngine();
      offTriggerFind();
      offTriggerReopen();
      offTriggerDup();
      offOnboarding();
      offCommandExec();
      offShield();
      offSplit();
      offFocusBlocker();
    };
  }, [
    addTab,
    removeTab,
    updateTab,
    switchTab,
    addEntry,
    updateSettings,
    handleOpenFind,
    handleReopenClosedTab,
    handleDuplicateTab,
    handleToggleSplit,
    handleSelectSpace,
  ]);

  const handleGoBack = useCallback(() => {
    if (activeTabId) window.x64Browser?.goBack(activeTabId);
  }, [activeTabId]);

  const handleGoForward = useCallback(() => {
    if (activeTabId) window.x64Browser?.goForward(activeTabId);
  }, [activeTabId]);

  const handleRefresh = useCallback(() => {
    if (activeTabId) window.x64Browser?.refresh(activeTabId);
  }, [activeTabId]);

  const handleStop = useCallback(() => {
    if (activeTabId) {
      window.x64Browser?.stop(activeTabId);
      updateTab(activeTabId, { loading: false, loadProgress: 0 });
    }
  }, [activeTabId, updateTab]);

  const handleCloseTab = useCallback((tabId: string) => {
    window.x64Browser?.closeTab(tabId);
  }, []);

  const handleTabClick = useCallback((tabId: string) => {
    switchTab(tabId);
    window.x64Browser?.switchTab(tabId);
  }, [switchTab]);

  const handleToggleMute = useCallback((tabId: string) => {
    const tab = useTabStore.getState().tabs.find((t) => t.id === tabId);
    if (!tab) return;
    window.x64Browser?.setMuted(tabId, !tab.muted);
  }, []);

  const handleToggleDevTools = useCallback(() => {
    if (activeTabId) window.x64Browser?.toggleDevTools(activeTabId);
  }, [activeTabId]);

  const handleZoomChange = useCallback((factor: number) => {
    setZoomFactor(factor);
    if (activeTabId) window.x64Browser?.setZoom(activeTabId, factor);
  }, [activeTabId]);

  const activeUrl = activeTab?.url || '';
  const existingBookmark = activeUrl ? bookmarks.find((b) => b.url === activeUrl) : undefined;

  const handleToggleBookmark = useCallback(() => {
    if (!activeUrl) return;
    if (existingBookmark) {
      removeBookmark(existingBookmark.id);
    } else {
      addBookmark({ url: activeUrl, title: activeTab?.title || activeUrl });
    }
  }, [activeUrl, activeTab?.title, existingBookmark, addBookmark, removeBookmark]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F12') {
        e.preventDefault();
        handleToggleDevTools();
        return;
      }

      // Ctrl+Tab / Ctrl+Shift+Tab quick cycling
      if (e.ctrlKey && e.key === 'Tab') {
        e.preventDefault();
        const list = useTabStore.getState().tabs.filter((t) => t.spaceId === activeSpaceIdRef.current);
        if (list.length < 2) return;
        const idx = list.findIndex((t) => t.id === useTabStore.getState().activeTabId);
        const nextIdx = (idx + (e.shiftKey ? -1 : 1) + list.length) % list.length;
        handleTabClick(list[nextIdx].id);
        return;
      }

      if (e.metaKey || e.ctrlKey) {
        if (e.altKey && e.key.toLowerCase() === 'r') {
          e.preventDefault();
          handleToggleReaderMode();
          return;
        }
        if (e.altKey && e.key.toLowerCase() === 'i') {
          e.preventDefault();
          handleToggleDevTools();
          return;
        }
        // Cmd+1..9 jump directly to tab in current space
        if (/^[1-9]$/.test(e.key)) {
          e.preventDefault();
          const list = useTabStore.getState().tabs.filter((t) => t.spaceId === activeSpaceIdRef.current);
          const idx = e.key === '9' ? list.length - 1 : parseInt(e.key, 10) - 1;
          if (list[idx]) handleTabClick(list[idx].id);
          return;
        }
        switch (e.key.toLowerCase()) {
          case '\\':
            e.preventDefault();
            handleToggleSplit();
            break;
          case 's':
            e.preventDefault();
            setSidebarOpen((v) => !v);
            break;
          case 't':
            e.preventDefault();
            if (e.shiftKey) handleReopenClosedTab();
            else handleOpenCommandPalette('new-tab');
            break;
          case 'w':
            e.preventDefault();
            if (activeTabId) handleCloseTab(activeTabId);
            break;
          case 'r':
            e.preventDefault();
            handleRefresh();
            break;
          case 'f':
            e.preventDefault();
            handleOpenFind();
            break;
          case 'l':
          case 'k':
            e.preventDefault();
            handleOpenCommandPalette();
            break;
          case 'd':
            e.preventDefault();
            if (e.shiftKey) handleToggleDistractionFree();
            else handleToggleBookmark();
            break;
          case '=':
          case '+':
            e.preventDefault();
            handleZoomChange(Math.min(2.5, Number((zoomFactor + 0.1).toFixed(1))));
            break;
          case '-':
            e.preventDefault();
            handleZoomChange(Math.max(0.5, Number((zoomFactor - 0.1).toFixed(1))));
            break;
          case '0':
            e.preventDefault();
            handleZoomChange(1);
            break;
        }
      }

      if (e.key === 'Escape') {
        if (findOpen) handleFindClose();
        else handleStop();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    handleCreateTab,
    handleReopenClosedTab,
    handleCloseTab,
    handleRefresh,
    handleStop,
    handleToggleBookmark,
    handleToggleReaderMode,
    handleToggleDistractionFree,
    handleToggleDevTools,
    handleZoomChange,
    handleTabClick,
    handleOpenFind,
    handleFindClose,
    handleToggleSplit,
    handleOpenCommandPalette,
    findOpen,
    activeTabId,
    zoomFactor,
  ]);

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  return (
    <div
      className="relative flex h-screen w-screen overflow-hidden transition-all duration-300"
      style={{ background: activeGradient }}
    >
      {!distractionFree && sidebarOpen ? (
        <ArcSidebar
          tabs={spaceTabs}
          activeTab={activeTab}
          activeTabId={activeTabId}
          splitTabId={splitTabId}
          onToggleSplit={handleToggleSplit}
          onSwapSplit={handleSwapSplit}
          loadProgress={loadProgress}
          zoomFactor={zoomFactor}
          hasClosedTabs={closedTabs.length > 0}
          shieldEnabled={shieldEnabled}
          blockedCount={blockedCount}
          onToggleShield={handleToggleShield}
          focusBlockerEnabled={focusBlockerEnabled}
          onToggleFocusBlocker={handleToggleFocusBlocker}
          onToggleReaderMode={handleToggleReaderMode}
          onEnterFocusMode={handleToggleDistractionFree}
          space={activeSpace}
          findOpen={findOpen}
          findQuery={findQuery}
          findResult={findResult}
          onFindChange={handleFindChange}
          onFindNext={handleFindNext}
          onFindClose={handleFindClose}
          downloads={downloads}
          onDismissDownload={(id) => setDownloads((prev) => prev.filter((d) => d.id !== id))}
          onSelectSpace={handleSelectSpace}
          onCollapse={() => setSidebarOpen(false)}
          onGoBack={handleGoBack}
          onGoForward={handleGoForward}
          onRefresh={handleRefresh}
          onStop={handleStop}
          onNewTab={handleCreateTab}
          onSelectTab={handleTabClick}
          onCloseTab={handleCloseTab}
          onTogglePin={togglePin}
          onToggleMute={handleToggleMute}
          onOpenCommandPalette={handleOpenCommandPalette}
          onToggleBookmark={handleToggleBookmark}
          isBookmarked={Boolean(existingBookmark)}
        />
      ) : (
        <div
          className="absolute top-0 left-0 right-0 h-[38px] flex items-center pl-[82px] pr-3 select-none"
          style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
        >
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="w-7 h-7 flex items-center justify-center rounded-md text-[#555269] hover:text-[#1f1e2e] hover:bg-black/[0.07] transition-colors"
            style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
            title="Show Sidebar (⌘S)"
            aria-label="Show sidebar"
          >
            <PanelLeftOpen className="w-4 h-4" strokeWidth={1.8} />
          </button>
          <span className="ml-2 text-[11.5px] font-medium text-[#555269] truncate">
            {activeTab?.title || 'OXPID Browser'}
          </span>
        </div>
      )}

      {/* Subtle rounded backdrop frame where the WebContentsView sits */}
      <div className={`flex-1 ${sidebarOpen ? 'p-[10px] pl-0' : 'pt-[38px]'}`}>
        <div className={`w-full h-full bg-white ${sidebarOpen ? 'rounded-[10px] ring-1 ring-black/[0.08] shadow-[0_6px_28px_rgba(31,30,46,0.12)]' : ''}`} />
      </div>

      {/* Compact Mode hover edge strip: hover left edge to reveal sidebar */}
      {distractionFree && (
        <div
          className="fixed left-0 top-0 bottom-0 w-[6px] z-40 cursor-e-resize bg-transparent hover:bg-[#635bff]/35 transition-colors"
          onMouseEnter={() => setDistractionFree(false)}
          title="Move cursor here or press ⇧⌘D to exit Compact Mode"
        />
      )}

      {showOnboarding && (
        <Onboarding
          shieldEnabled={shieldEnabled}
          onToggleShield={handleToggleShield}
          onComplete={() => {
            updateSettings({ hasCompletedOnboarding: true });
            setShowOnboarding(false);
          }}
        />
      )}
    </div>
  );
}

function App() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('command') === 'true') return <CommandPalette />;
  if (params.get('newtab') === 'true') return <NewTab />;
  return <BrowserShell />;
}

export default App;
