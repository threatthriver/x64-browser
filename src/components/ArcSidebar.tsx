import { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  RefreshCcw,
  Loader2,
  Plus,
  X,
  PanelLeftClose,
  Shield,
  ShieldOff,
  Lock,
  Star,
  MoreHorizontal,
  Globe,
  Search,
  Code2,
  Briefcase,
  Compass,
  Pin,
  Volume2,
  VolumeX,
  ChevronUp,
  ChevronDown,
  Download,
  FolderOpen,
  Columns2,
  ArrowLeftRight,
} from 'lucide-react';
import type { Tab } from '../stores/useTabStore';
import { ARC_SPACES, type ArcSpace, useSettingsStore } from '../stores/useSettingsStore';
import { useBookmarkStore } from '../stores/useBookmarkStore';
import { useHistoryStore } from '../stores/useHistoryStore';
import {
  useFavoritesStore,
  getFaviconUrl,
  getFavoriteInitials,
} from '../stores/useFavoritesStore';

export interface ActiveDownload {
  id: string;
  filename: string;
  receivedBytes: number;
  totalBytes: number;
  state: string;
  savePath?: string;
}

interface ArcSidebarProps {
  tabs: Tab[];
  activeTab: Tab | null;
  activeTabId: string | null;
  splitTabId: string | null;
  onToggleSplit: () => void;
  onSwapSplit: () => void;
  loadProgress: number;
  zoomFactor: number;
  hasClosedTabs: boolean;
  shieldEnabled: boolean;
  blockedCount: number;
  onToggleShield: () => void;
  space: ArcSpace;
  findOpen: boolean;
  findQuery: string;
  findResult: { activeMatchOrdinal: number; matches: number } | null;
  onFindChange: (value: string) => void;
  onFindNext: (forward: boolean) => void;
  onFindClose: () => void;
  downloads: ActiveDownload[];
  onDismissDownload: (id: string) => void;
  onSelectSpace: (id: ArcSpace['id']) => void;
  onCollapse: () => void;
  onNavigate: (url: string) => void;
  onGoBack: () => void;
  onGoForward: () => void;
  onRefresh: () => void;
  onStop: () => void;
  onNewTab: (url?: string) => void;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onTogglePin: (tabId: string) => void;
  onToggleMute: (tabId: string) => void;
  onOpenCommandPalette: () => void;
  onToggleBookmark: () => void;
  isBookmarked: boolean;
}

const SPACE_ICONS: Record<ArcSpace['id'], typeof Compass> = {
  personal: Compass,
  work: Briefcase,
  build: Code2,
};

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ArcSidebar({
  tabs,
  activeTab,
  activeTabId,
  splitTabId,
  onToggleSplit,
  onSwapSplit,
  loadProgress,
  zoomFactor,
  hasClosedTabs,
  shieldEnabled,
  blockedCount,
  onToggleShield,
  space,
  findOpen,
  findQuery,
  findResult,
  onFindChange,
  onFindNext,
  onFindClose,
  downloads,
  onDismissDownload,
  onSelectSpace,
  onCollapse,
  onNavigate,
  onGoBack,
  onGoForward,
  onRefresh,
  onStop,
  onNewTab,
  onSelectTab,
  onCloseTab,
  onTogglePin,
  onToggleMute,
  onOpenCommandPalette,
  onToggleBookmark,
  isBookmarked,
}: ArcSidebarProps) {
  const url = activeTab?.url || '';
  const isLoading = activeTab?.loading || false;
  const canGoBack = activeTab?.canGoBack || false;
  const canGoForward = activeTab?.canGoForward || false;

  const [inputValue, setInputValue] = useState(url);
  const [isFocused, setIsFocused] = useState(false);
  const [addingFav, setAddingFav] = useState(false);
  const [favName, setFavName] = useState('');
  const [favUrl, setFavUrl] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const findRef = useRef<HTMLInputElement>(null);

  const { settings } = useSettingsStore();
  const { bookmarks } = useBookmarkStore();
  const { history } = useHistoryStore();
  const { favorites, addFavorite, removeFavorite } = useFavoritesStore();

  useEffect(() => {
    if (!isFocused) {
      setInputValue(url);
    }
  }, [url, isFocused]);

  useEffect(() => {
    const handleFocusUrl = () => {
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    window.addEventListener('focus-url', handleFocusUrl);
    return () => window.removeEventListener('focus-url', handleFocusUrl);
  }, []);

  useEffect(() => {
    if (findOpen) {
      requestAnimationFrame(() => {
        findRef.current?.focus();
        findRef.current?.select();
      });
    }
  }, [findOpen]);

  const getDomain = (urlString: string) => {
    try {
      if (!urlString) return '';
      if (urlString.startsWith('about:')) return '';
      const u = new URL(urlString);
      return u.hostname.replace(/^www\./, '');
    } catch {
      return urlString;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = inputValue.trim();
    if (!raw) return;
    let target = raw;
    if (!/^https?:\/\//i.test(target) && !target.startsWith('about:')) {
      if (target.includes('.') && !target.includes(' ')) {
        target = `https://${target}`;
      } else {
        const q = encodeURIComponent(target);
        target =
          settings.searchEngine === 'duckduckgo'
            ? `https://duckduckgo.com/?q=${q}`
            : settings.searchEngine === 'bing'
              ? `https://www.bing.com/search?q=${q}`
              : `https://www.google.com/search?q=${q}`;
      }
    }
    onNavigate(target);
    inputRef.current?.blur();
  };

  const isSecure = url.startsWith('https://');

  const openMoreMenu = () => {
    window.x64Browser?.showMoreMenu({
      bookmarks: bookmarks.map((b) => ({ title: b.title, url: b.url })),
      history: history.slice(0, 20).map((h) => ({ title: h.title, url: h.url })),
      searchEngine: settings.searchEngine,
      zoomFactor,
      activeUrl: url,
      hasClosedTabs,
    });
  };

  const pinnedTabs = tabs.filter((t) => t.pinned);
  const regularTabs = tabs.filter((t) => !t.pinned);

  const renderTabRow = (tab: Tab) => {
    const isActive = tab.id === activeTabId;
    const isSplitPane = tab.id === splitTabId && !isActive;
    return (
      <div
        key={tab.id}
        role="button"
        tabIndex={0}
        onClick={() => onSelectTab(tab.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onSelectTab(tab.id);
        }}
        className={`relative group flex items-center gap-2 px-2.5 py-1.5 rounded-xl cursor-pointer transition-all duration-150 animate-tab-enter ${
          isActive
            ? 'bg-white/[0.15] text-white shadow-sm ring-1 ring-white/[0.10]'
            : isSplitPane
              ? 'bg-white/[0.10] text-white/90 ring-1 ring-white/[0.16]'
              : 'text-white/65 hover:text-white/95 hover:bg-white/[0.07]'
        }`}
      >
        {isActive && (
          <span
            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full transition-all"
            style={{ backgroundColor: space.dotColor, boxShadow: `0 0 8px ${space.accent}` }}
          />
        )}
        {isSplitPane && (
          <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-white/45" />
        )}
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          {tab.loading ? (
            <Loader2 className="w-4 h-4 animate-spin text-white/90" strokeWidth={2.2} />
          ) : tab.favicon ? (
            <img
              src={tab.favicon}
              alt=""
              className="w-4 h-4 rounded-[4px] object-contain brightness-110 contrast-105"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          ) : (
            <Globe className={`w-4 h-4 ${isActive ? 'text-white' : 'text-white/65'}`} strokeWidth={2} />
          )}
        </div>

        <span className="flex-1 truncate text-[12.5px] font-medium">
          {tab.title || 'New Tab'}
        </span>

        {(tab.audible || tab.muted) && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleMute(tab.id);
            }}
            className={`w-5 h-5 rounded-md flex items-center justify-center transition-colors ${
              tab.muted ? 'text-rose-400 hover:bg-white/15' : 'text-emerald-400 hover:bg-white/15'
            }`}
            title={tab.muted ? 'Unmute tab' : 'Mute tab'}
            aria-label={tab.muted ? 'Unmute tab' : 'Mute tab'}
          >
            {tab.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
          </button>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onTogglePin(tab.id);
          }}
          className={`w-5 h-5 rounded-md flex items-center justify-center transition-all ${
            tab.pinned
              ? 'opacity-70 hover:opacity-100 text-amber-300 hover:bg-white/15'
              : 'opacity-0 group-hover:opacity-100 text-white/45 hover:text-white hover:bg-white/15'
          }`}
          title={tab.pinned ? 'Unpin tab' : 'Pin tab'}
          aria-label={tab.pinned ? 'Unpin tab' : 'Pin tab'}
        >
          <Pin className="w-2.5 h-2.5" strokeWidth={2.2} />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCloseTab(tab.id);
          }}
          className="w-5 h-5 rounded-md flex items-center justify-center opacity-0 group-hover:opacity-100 text-white/50 hover:text-white hover:bg-white/15 transition-all"
          title="Close tab (⌘W)"
          aria-label="Close tab"
        >
          <X className="w-3 h-3" strokeWidth={2.3} />
        </button>
      </div>
    );
  };

  return (
    <aside className="w-[264px] h-full flex flex-col px-3 pt-2.5 pb-3 select-none text-[var(--color-browser-text)] flex-shrink-0">
      {/* Top Drag Bar: Space for macOS traffic lights + nav buttons */}
      <div
        className="h-[34px] flex items-center justify-end gap-0.5 mb-2"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        <div
          className="flex items-center gap-0.5"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <button
            type="button"
            onClick={onCollapse}
            className="w-7 h-7 flex items-center justify-center rounded-md text-white/75 hover:text-white hover:bg-white/15 transition-colors"
            title="Hide Sidebar (⌘S)"
            aria-label="Hide sidebar"
          >
            <PanelLeftClose className="w-4 h-4" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={onGoBack}
            disabled={!canGoBack}
            className={`w-7 h-7 flex items-center justify-center rounded-md transition-colors ${
              canGoBack ? 'text-white/85 hover:text-white hover:bg-white/15' : 'text-white/25 cursor-not-allowed'
            }`}
            title="Back"
            aria-label="Go back"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={2.2} />
          </button>
          <button
            type="button"
            onClick={onGoForward}
            disabled={!canGoForward}
            className={`w-7 h-7 flex items-center justify-center rounded-md transition-colors ${
              canGoForward ? 'text-white/85 hover:text-white hover:bg-white/15' : 'text-white/25 cursor-not-allowed'
            }`}
            title="Forward"
            aria-label="Go forward"
          >
            <ArrowRight className="w-4 h-4" strokeWidth={2.2} />
          </button>
          <button
            type="button"
            onClick={isLoading ? onStop : onRefresh}
            className="w-7 h-7 flex items-center justify-center rounded-md text-white/85 hover:text-white hover:bg-white/15 transition-colors"
            title={isLoading ? 'Stop (Esc)' : 'Reload (⌘R)'}
            aria-label={isLoading ? 'Stop loading' : 'Reload page'}
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2.2} />
            ) : (
              <RefreshCcw className="w-4 h-4" strokeWidth={2.1} />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleSplit}
            className={`w-7 h-7 flex items-center justify-center rounded-md transition-colors ${
              splitTabId
                ? 'text-white bg-white/20 ring-1 ring-white/20'
                : 'text-white/75 hover:text-white hover:bg-white/15'
            }`}
            title={splitTabId ? 'Close Split View (⌘\\)' : 'Split View (⌘\\)'}
            aria-label="Toggle split view"
          >
            <Columns2 className="w-4 h-4" strokeWidth={2} />
          </button>
          {splitTabId && (
            <button
              type="button"
              onClick={onSwapSplit}
              className="w-7 h-7 flex items-center justify-center rounded-md text-white/75 hover:text-white hover:bg-white/15 transition-colors"
              title="Swap Split Panes"
              aria-label="Swap split panes"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" strokeWidth={2.2} />
            </button>
          )}
          <button
            type="button"
            onClick={openMoreMenu}
            className="w-7 h-7 flex items-center justify-center rounded-md text-white/85 hover:text-white hover:bg-white/15 transition-colors outline-none"
            title="More options"
            aria-label="More options"
          >
            <MoreHorizontal className="w-[18px] h-[18px]" strokeWidth={2.2} />
          </button>
        </div>
      </div>

      {/* Arc URL Pill */}
      <form onSubmit={handleSubmit} className="mb-2.5">
        <div
          className={`relative flex items-center gap-2 px-3 py-2 rounded-xl transition-all duration-150 overflow-hidden ${
            isFocused
              ? 'bg-white/14 ring-1 ring-white/30 shadow-lg'
              : 'bg-white/[0.07] hover:bg-white/[0.11] border border-white/[0.07]'
          }`}
        >
          {isFocused ? (
            <Search className="w-3.5 h-3.5 text-white/55 flex-shrink-0" strokeWidth={2} />
          ) : isSecure ? (
            <Shield className="w-3.5 h-3.5 text-emerald-400/90 flex-shrink-0" strokeWidth={2.2} />
          ) : url ? (
            <Lock className="w-3.5 h-3.5 text-white/40 flex-shrink-0" strokeWidth={2} />
          ) : (
            <Search className="w-3.5 h-3.5 text-white/40 flex-shrink-0" strokeWidth={2} />
          )}

          <input
            ref={inputRef}
            type="text"
            value={isFocused ? inputValue : getDomain(inputValue)}
            onChange={(e) => setInputValue(e.target.value)}
            onFocus={(e) => {
              if (window.x64Browser?.openCommandPalette) {
                e.currentTarget.blur();
                onOpenCommandPalette();
                return;
              }
              setIsFocused(true);
              setInputValue(url);
              requestAnimationFrame(() => e.target.select());
            }}
            onBlur={() => setIsFocused(false)}
            placeholder="Search or enter URL..."
            className="flex-1 min-w-0 bg-transparent text-[12.5px] font-medium text-white/90 placeholder-white/40 outline-none"
            spellCheck={false}
          />

          {url && !isFocused && (
            <button
              type="button"
              onClick={onToggleBookmark}
              className={`p-0.5 rounded transition-colors ${
                isBookmarked ? 'text-amber-400' : 'text-white/35 hover:text-white/75'
              }`}
              title={isBookmarked ? 'Remove bookmark (⌘D)' : 'Bookmark (⌘D)'}
              aria-label="Toggle bookmark"
            >
              <Star className="w-3.5 h-3.5" fill={isBookmarked ? 'currentColor' : 'none'} strokeWidth={2} />
            </button>
          )}

          {isLoading && loadProgress > 0 && loadProgress < 1 && (
            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/10">
              <div
                className="h-full transition-all duration-150"
                style={{ width: `${Math.min(100, loadProgress * 100)}%`, backgroundColor: space.accent }}
              />
            </div>
          )}
        </div>
      </form>

      {/* In-Page Find Bar (⌘F) — never occluded by WebContentsView */}
      {findOpen && (
        <div className="mb-2.5 flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.10] border border-white/[0.14] animate-slide-down">
          <Search className="w-3 h-3 text-white/50 flex-shrink-0" />
          <input
            ref={findRef}
            type="text"
            value={findQuery}
            onChange={(e) => onFindChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onFindNext(!e.shiftKey);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                onFindClose();
              }
            }}
            placeholder="Find in page…"
            className="flex-1 min-w-0 bg-transparent text-[11.5px] text-white placeholder-white/40 outline-none"
          />
          {findResult && findQuery && (
            <span className="text-[10px] text-white/50 tabular-nums px-1">
              {findResult.matches > 0 ? `${findResult.activeMatchOrdinal}/${findResult.matches}` : '0'}
            </span>
          )}
          <button
            type="button"
            onClick={() => onFindNext(false)}
            className="w-4 h-4 flex items-center justify-center rounded text-white/55 hover:text-white hover:bg-white/10"
            aria-label="Previous match"
          >
            <ChevronUp className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => onFindNext(true)}
            className="w-4 h-4 flex items-center justify-center rounded text-white/55 hover:text-white hover:bg-white/10"
            aria-label="Next match"
          >
            <ChevronDown className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onFindClose}
            className="w-4 h-4 flex items-center justify-center rounded text-white/55 hover:text-white hover:bg-white/10"
            aria-label="Close find bar"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Dynamic Favorites Tile Grid */}
      <div className="grid grid-cols-4 gap-1.5 mb-2">
        {favorites.slice(0, 7).map((fav) => {
          const icon = getFaviconUrl(fav.url);
          return (
            <div key={fav.id} className="relative group">
              <button
                type="button"
                onClick={() => onNewTab(fav.url)}
                title={fav.name}
                className="w-full h-12 rounded-xl flex items-center justify-center text-[13px] font-semibold text-white bg-white/[0.12] border border-white/[0.10] hover:border-white/30 hover:bg-white/[0.18] hover:scale-[1.04] active:scale-[0.98] shadow-md transition-all"
              >
                {icon ? (
                  <img
                    src={icon}
                    alt={fav.name}
                    className="w-6 h-6 rounded-md object-contain brightness-110 saturate-125 drop-shadow"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  <span>{getFavoriteInitials(fav.name, fav.url)}</span>
                )}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removeFavorite(fav.id);
                }}
                className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#1f1f26] border border-white/15 text-white/70 hover:text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                title={`Remove ${fav.name}`}
                aria-label={`Remove ${fav.name}`}
              >
                <X className="w-2.5 h-2.5" strokeWidth={2.5} />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => {
            setFavName(activeTab?.title && activeTab.title !== 'New Tab' ? activeTab.title.slice(0, 20) : '');
            setFavUrl(url || '');
            setAddingFav((v) => !v);
          }}
          title="Add favorite"
          aria-label="Add favorite"
          className="h-12 rounded-xl flex items-center justify-center text-white/60 hover:text-white bg-white/[0.06] hover:bg-white/[0.14] border border-dashed border-white/[0.18] hover:border-white/35 transition-all"
        >
          <Plus className="w-5 h-5" strokeWidth={2.2} />
        </button>
      </div>

      {addingFav && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!favUrl.trim()) return;
            addFavorite(favName, favUrl);
            setFavName('');
            setFavUrl('');
            setAddingFav(false);
          }}
          className="mb-3 p-2 rounded-xl bg-white/[0.07] border border-white/[0.12] flex flex-col gap-1.5 animate-slide-down"
        >
          <input
            type="text"
            value={favName}
            onChange={(e) => setFavName(e.target.value)}
            placeholder="Name (e.g. Linear)"
            className="w-full px-2.5 py-1.5 rounded-lg bg-white/[0.07] text-[11.5px] text-white placeholder-white/40 outline-none focus:ring-1 focus:ring-white/30"
          />
          <input
            type="text"
            value={favUrl}
            onChange={(e) => setFavUrl(e.target.value)}
            placeholder="URL (e.g. linear.app)"
            className="w-full px-2.5 py-1.5 rounded-lg bg-white/[0.07] text-[11.5px] text-white placeholder-white/40 outline-none focus:ring-1 focus:ring-white/30"
            autoFocus
          />
          <div className="flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => setAddingFav(false)}
              className="px-2 py-1 rounded-md text-[10.5px] text-white/55 hover:text-white hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-2.5 py-1 rounded-md text-[10.5px] font-medium text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: space.accent }}
            >
              Add
            </button>
          </div>
        </form>
      )}

      {/* Space Header */}
      <div className="flex items-center justify-between px-1.5 mb-2">
        <div className="flex items-center gap-1.5">
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: space.dotColor, boxShadow: `0 0 8px ${space.accent}` }}
          />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-white/60">
            {space.name}
          </span>
        </div>
        <span className="text-[10.5px] text-white/30 tabular-nums">{tabs.length}</span>
      </div>

      {/* Pinned Tabs */}
      {pinnedTabs.length > 0 && (
        <div className="flex flex-col gap-0.5 mb-2 pb-2 border-b border-white/[0.08]">
          {pinnedTabs.map(renderTabRow)}
        </div>
      )}

      {/* New Tab Button */}
      <button
        type="button"
        onClick={() => onNewTab('about:blank')}
        className="w-full flex items-center gap-2.5 px-2.5 py-2 mb-1.5 rounded-xl text-[12.5px] font-medium text-white/65 hover:text-white hover:bg-white/[0.08] transition-colors"
      >
        <Plus className="w-4 h-4 text-white/55" strokeWidth={2} />
        <span>New Tab</span>
        <kbd className="ml-auto text-[10px] font-mono text-white/30">⌘T</kbd>
      </button>

      {/* Vertical Tabs List */}
      <div className="flex-1 overflow-y-auto no-scrollbar flex flex-col gap-0.5 pr-0.5">
        {regularTabs.map(renderTabRow)}
      </div>

      {/* Active Downloads Toast */}
      {downloads.length > 0 && (
        <div className="mt-2 flex flex-col gap-1.5">
          {downloads.slice(-2).map((dl) => {
            const pct = dl.totalBytes > 0 ? Math.min(100, (dl.receivedBytes / dl.totalBytes) * 100) : 0;
            const done = dl.state === 'completed';
            return (
              <div
                key={dl.id}
                className="px-2.5 py-2 rounded-xl bg-white/[0.08] border border-white/[0.09] text-[11px]"
              >
                <div className="flex items-center gap-1.5">
                  <Download className="w-3 h-3 text-white/60 flex-shrink-0" />
                  <span className="flex-1 truncate text-white/85 font-medium">{dl.filename}</span>
                  {done && dl.savePath && (
                    <button
                      type="button"
                      onClick={() => window.x64Browser?.revealInFinder(dl.savePath!)}
                      className="text-white/55 hover:text-white"
                      title="Reveal in Finder"
                    >
                      <FolderOpen className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDismissDownload(dl.id)}
                    className="text-white/40 hover:text-white"
                    aria-label="Dismiss"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] text-white/45 tabular-nums">
                  <span>{done ? 'Complete' : dl.state === 'progressing' ? 'Downloading…' : dl.state}</span>
                  <span>
                    {formatBytes(dl.receivedBytes)}
                    {dl.totalBytes > 0 ? ` / ${formatBytes(dl.totalBytes)}` : ''}
                  </span>
                </div>
                {!done && dl.totalBytes > 0 && (
                  <div className="mt-1 h-[2px] rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full transition-all duration-150"
                      style={{ width: `${pct}%`, backgroundColor: space.accent }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom Spaces Switcher */}
      <div className="mt-2 pt-2.5 border-t border-white/[0.07] flex items-center justify-between px-1">
        <div className="flex items-center gap-1">
          {ARC_SPACES.map((s) => {
            const Icon = SPACE_ICONS[s.id];
            const active = s.id === space.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectSpace(s.id)}
                title={`${s.name} Space`}
                className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
                  active
                    ? 'bg-white/18 text-white ring-1 ring-white/25 shadow-md'
                    : 'text-white/55 hover:text-white hover:bg-white/[0.10]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.3 : 1.9} style={active ? { color: s.dotColor } : undefined} />
              </button>
            );
          })}
        </div>

        <button
          key={`${shieldEnabled}-${blockedCount}`}
          type="button"
          onClick={onToggleShield}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10.5px] font-medium transition-colors ${
            shieldEnabled
              ? `bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 ${blockedCount > 0 ? 'animate-shield-pop' : ''}`
              : 'bg-white/[0.06] text-white/40 hover:text-white/70'
          }`}
          title={shieldEnabled ? `Privacy Shield On (${blockedCount} trackers blocked)` : 'Privacy Shield Off'}
        >
          {shieldEnabled ? <Shield className="w-3 h-3" /> : <ShieldOff className="w-3 h-3" />}
          <span className="tabular-nums">{shieldEnabled ? blockedCount : 'Off'}</span>
        </button>
      </div>
    </aside>
  );
}
