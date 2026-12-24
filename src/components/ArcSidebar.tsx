import { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  RefreshCcw,
  Loader2,
  Plus,
  X,
  PanelLeft,
  Shield,
  ShieldOff,
  Lock,
  Star,
  Globe,
  Search,
  Code2,
  Wrench,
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
  Layers,
  Terminal,
  BookOpen,
  FileText,
  Focus,
  ShieldAlert,
  FolderKanban,
  Eye,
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
  focusBlockerEnabled: boolean;
  onToggleFocusBlocker: () => void;
  onToggleReaderMode: () => void;
  onEnterFocusMode: () => void;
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
  onGoBack: () => void;
  onGoForward: () => void;
  onRefresh: () => void;
  onStop: () => void;
  onNewTab: (url?: string) => void;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onTogglePin: (tabId: string) => void;
  onToggleMute: (tabId: string) => void;
  onOpenCommandPalette: (mode?: 'navigate' | 'new-tab') => void;
  onToggleBookmark: () => void;
  isBookmarked: boolean;
}

const SPACE_ICONS: Record<ArcSpace['id'], typeof Compass> = {
  personal: Compass,
  work: Wrench,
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
  focusBlockerEnabled,
  onToggleFocusBlocker,
  onToggleReaderMode,
  onEnterFocusMode,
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

  const [addingFav, setAddingFav] = useState(false);
  const [favName, setFavName] = useState('');
  const [favUrl, setFavUrl] = useState('');
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [downloadsOpen, setDownloadsOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [quickNote, setQuickNote] = useState(() => {
    try {
      return localStorage.getItem('oxpid-quick-notes') || '';
    } catch {
      return '';
    }
  });
  const [autoGroup, setAutoGroup] = useState(false);
  const findRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem('oxpid-quick-notes', quickNote);
    } catch {
      // ignore storage quota errors
    }
  }, [quickNote]);

  const { settings, updateSettings } = useSettingsStore();
  const { bookmarks } = useBookmarkStore();
  const { history } = useHistoryStore();
  const { favorites, addFavorite, removeFavorite } = useFavoritesStore();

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
      if (!urlString || urlString.startsWith('about:')) return 'Search or enter URL…';
      return new URL(urlString).hostname.replace(/^www\./, '');
    } catch {
      return urlString;
    }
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
  const regularTabs = tabs.filter(
    (t) => !t.pinned && (Boolean(t.url) || (Boolean(t.title) && t.title !== 'New Tab'))
  );
  const SpaceIcon = SPACE_ICONS[space.id];

  const categorizeTab = (tab: Tab): string => {
    const raw = (tab.url || '').toLowerCase();
    if (/github\.com|localhost|stackoverflow\.com|gitlab\.com|vercel\.com|netlify\.app/.test(raw)) return 'Dev';
    if (/docs\.|developer\.mozilla|wikipedia\.org|notion\.so|medium\.com/.test(raw)) return 'Docs';
    if (/youtube\.com|vimeo\.com|twitch\.tv|netflix\.com/.test(raw)) return 'Video';
    if (/reddit\.com|x\.com|twitter\.com|instagram\.com|linkedin\.com/.test(raw)) return 'Social';
    return 'Web';
  };

  const groupedTabs = regularTabs.reduce<Record<string, Tab[]>>((acc, tab) => {
    const key = categorizeTab(tab);
    if (!acc[key]) acc[key] = [];
    acc[key].push(tab);
    return acc;
  }, {});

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
        className={`group flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] cursor-pointer transition-all duration-150 animate-tab-enter ${
          isActive
            ? 'bg-white text-[#1f1e2e] shadow-[0_2px_10px_rgba(31,30,46,0.10)] ring-1 ring-black/[0.05]'
            : isSplitPane
              ? 'bg-white/65 text-[#2d2b3e] ring-1 ring-black/[0.08]'
              : 'text-[#3c3a4f] hover:bg-black/[0.055] hover:text-[#1f1e2e]'
        }`}
      >
        <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
          {tab.loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#5c5973]" strokeWidth={2.2} />
          ) : tab.favicon ? (
            <img
              src={tab.favicon}
              alt=""
              className="w-4 h-4 rounded-[3px] object-contain"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          ) : (
            <Globe className={`w-4 h-4 ${isActive ? 'text-[#2c2a3a]' : 'text-[#7b7892]'}`} strokeWidth={1.9} />
          )}
        </div>

        <span className={`flex-1 truncate text-[12.5px] ${isActive ? 'font-semibold' : 'font-medium'}`}>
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
              tab.muted ? 'text-rose-500 hover:bg-black/10' : 'text-emerald-600 hover:bg-black/10'
            }`}
            title={tab.muted ? 'Unmute tab' : 'Mute tab'}
          >
            {tab.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        )}

        {tab.url && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              window.x64Browser?.openGlance(tab.url, tab.spaceId);
            }}
            className="w-5 h-5 rounded-md flex items-center justify-center opacity-0 group-hover:opacity-100 text-[#6e6b85] hover:text-[#635bff] hover:bg-black/10 transition-all"
            title="Glance Preview (Peek)"
          >
            <Eye className="w-3 h-3" strokeWidth={2.1} />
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
              ? 'opacity-80 text-amber-600 hover:bg-black/10'
              : 'opacity-0 group-hover:opacity-100 text-[#6e6b85] hover:text-[#1f1e2e] hover:bg-black/10'
          }`}
          title={tab.pinned ? 'Unpin tab' : 'Pin tab'}
          aria-label={tab.pinned ? `Unpin ${tab.title || 'tab'}` : `Pin ${tab.title || 'tab'}`}
          aria-pressed={tab.pinned}
        >
          <Pin className="w-3 h-3" strokeWidth={2.2} />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCloseTab(tab.id);
          }}
          className="w-5 h-5 rounded-md flex items-center justify-center opacity-0 group-hover:opacity-100 text-[#6e6b85] hover:text-[#1f1e2e] hover:bg-black/10 transition-all"
          title="Close tab (⌘W)"
          aria-label={`Close ${tab.title || 'tab'}`}
        >
          <X className="w-3 h-3" strokeWidth={2.3} />
        </button>
      </div>
    );
  };

  return (
    <aside aria-label="Browser sidebar" className="relative w-[264px] h-full flex flex-col px-3 pt-2.5 pb-3 select-none text-[#2c2a3a] flex-shrink-0">
      {/* Top Drag Bar: Space for macOS traffic lights + Arc controls */}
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
            className="w-7 h-7 flex items-center justify-center rounded-lg text-[#555269] hover:text-[#1f1e2e] hover:bg-black/[0.07] transition-colors"
            title="Hide Sidebar (⌘S)"
            aria-label="Hide sidebar"
          >
            <PanelLeft className="w-4 h-4" strokeWidth={1.8} />
          </button>
          <button
            type="button"
            onClick={onGoBack}
            disabled={!canGoBack}
            className={`w-7 h-7 flex items-center justify-center rounded-lg transition-colors ${
              canGoBack ? 'text-[#555269] hover:text-[#1f1e2e] hover:bg-black/[0.07]' : 'text-[#555269]/30 cursor-not-allowed'
            }`}
            title="Back"
            aria-label="Go back"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.9} />
          </button>
          <button
            type="button"
            onClick={onGoForward}
            disabled={!canGoForward}
            className={`w-7 h-7 flex items-center justify-center rounded-lg transition-colors ${
              canGoForward ? 'text-[#555269] hover:text-[#1f1e2e] hover:bg-black/[0.07]' : 'text-[#555269]/30 cursor-not-allowed'
            }`}
            title="Forward"
            aria-label="Go forward"
          >
            <ArrowRight className="w-4 h-4" strokeWidth={1.9} />
          </button>
          <button
            type="button"
            onClick={isLoading ? onStop : onRefresh}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-[#555269] hover:text-[#1f1e2e] hover:bg-black/[0.07] transition-colors"
            title={isLoading ? 'Stop (Esc)' : 'Reload (⌘R)'}
            aria-label={isLoading ? 'Stop loading page' : 'Reload page'}
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} />
            ) : (
              <RefreshCcw className="w-3.5 h-3.5" strokeWidth={2} />
            )}
          </button>
          {splitTabId && (
            <button
              type="button"
              onClick={onSwapSplit}
              className="w-7 h-7 flex items-center justify-center rounded-lg text-[#555269] hover:text-[#1f1e2e] hover:bg-black/[0.07] transition-colors"
              title="Swap Split Panes"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" strokeWidth={2} />
            </button>
          )}
        </div>
      </div>

      {/* Arc Frosted URL Pill */}
      <button
        type="button"
        onClick={() => onOpenCommandPalette('navigate')}
        aria-label={url ? `Current address: ${getDomain(url)}. Click to search or navigate` : 'Search or enter URL'}
        className="relative w-full flex items-center gap-2 px-3 py-2 mb-2.5 rounded-[11px] bg-black/[0.055] hover:bg-black/[0.085] transition-colors text-left overflow-hidden"
        title="Search or enter URL (⌘L / ⌘K)"
      >
        {isSecure ? (
          <Lock className="w-3.5 h-3.5 text-[#5c5973] flex-shrink-0" strokeWidth={2.2} />
        ) : (
          <Search className="w-3.5 h-3.5 text-[#6f6c86] flex-shrink-0" strokeWidth={2} />
        )}
        <span className={`flex-1 truncate text-[12.5px] font-medium ${url ? 'text-[#2c2a3a]' : 'text-[#726f89]'}`}>
          {getDomain(url)}
        </span>
        {url && (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onToggleBookmark();
            }}
            className={`p-0.5 rounded transition-colors ${
              isBookmarked ? 'text-amber-500' : 'text-[#7c7992] hover:text-[#2c2a3a]'
            }`}
            title={isBookmarked ? 'Remove bookmark (⌘D)' : 'Bookmark (⌘D)'}
          >
            <Star className="w-3.5 h-3.5" fill={isBookmarked ? 'currentColor' : 'none'} strokeWidth={2} />
          </span>
        )}
        {isLoading && loadProgress > 0 && loadProgress < 1 && (
          <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-black/5">
            <div
              className="h-full transition-all duration-150"
              style={{ width: `${Math.min(100, loadProgress * 100)}%`, backgroundColor: space.accent }}
            />
          </div>
        )}
      </button>

      {/* In-Page Find Bar (⌘F) */}
      {findOpen && (
        <div className="mb-2.5 flex items-center gap-1 px-2.5 py-1.5 rounded-[10px] bg-white shadow-sm ring-1 ring-black/[0.08] animate-slide-down">
          <Search className="w-3 h-3 text-[#6f6c86] flex-shrink-0" />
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
            className="flex-1 min-w-0 bg-transparent text-[11.5px] text-[#1f1e2e] placeholder-[#89869f] outline-none"
          />
          {findResult && findQuery && (
            <span className="text-[10px] text-[#6f6c86] tabular-nums px-1">
              {findResult.matches > 0 ? `${findResult.activeMatchOrdinal}/${findResult.matches}` : '0'}
            </span>
          )}
          <button type="button" onClick={() => onFindNext(false)} aria-label="Previous match" className="w-4 h-4 flex items-center justify-center rounded text-[#555269] hover:bg-black/10">
            <ChevronUp className="w-3 h-3" />
          </button>
          <button type="button" onClick={() => onFindNext(true)} aria-label="Next match" className="w-4 h-4 flex items-center justify-center rounded text-[#555269] hover:bg-black/10">
            <ChevronDown className="w-3 h-3" />
          </button>
          <button type="button" onClick={onFindClose} aria-label="Close find bar" className="w-4 h-4 flex items-center justify-center rounded text-[#555269] hover:bg-black/10">
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Arc Soft Rounded Favorites Row */}
      <div className="grid grid-cols-3 gap-1.5 mb-4">
        {favorites.slice(0, 3).map((fav) => {
          const icon = getFaviconUrl(fav.url);
          return (
            <div key={fav.id} className="relative group">
              <button
                type="button"
                onClick={() => onNewTab(fav.url)}
                title={fav.name}
                className="w-full h-[46px] rounded-[12px] flex items-center justify-center bg-black/[0.05] hover:bg-black/[0.09] transition-all hover:scale-[1.03] active:scale-[0.98]"
              >
                {icon ? (
                  <img
                    src={icon}
                    alt={fav.name}
                    className="w-6 h-6 rounded-md object-contain"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  <span className="text-[12px] font-semibold text-[#3c3a4f]">{getFavoriteInitials(fav.name, fav.url)}</span>
                )}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removeFavorite(fav.id);
                }}
                className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-white shadow border border-black/10 text-[#555269] hover:text-rose-500 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                title={`Remove ${fav.name}`}
              >
                <X className="w-2.5 h-2.5" strokeWidth={2.5} />
              </button>
            </div>
          );
        })}
      </div>

      {/* Space Header */}
      <div className="flex items-center justify-between px-1.5 mb-2">
        <div className="flex items-center gap-1.5">
          <SpaceIcon className="w-3.5 h-3.5 text-[#6c697f]" strokeWidth={2.2} />
          <span className="text-[12px] font-semibold text-[#6c697f]">{space.name}</span>
        </div>
        <button
          type="button"
          onClick={() => setAutoGroup((v) => !v)}
          aria-label={autoGroup ? 'Ungroup tabs' : 'Auto-group tabs by subject'}
          aria-pressed={autoGroup}
          className={`p-1 rounded-md transition-colors ${
            autoGroup ? 'bg-black/[0.09] text-[#1f1e2e]' : 'text-[#7c7992] hover:bg-black/[0.06]'
          }`}
          title={autoGroup ? 'Ungroup tabs' : 'Smart auto-group tabs by subject'}
        >
          <FolderKanban className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Pinned Tabs */}
      {pinnedTabs.length > 0 && (
        <div className="flex flex-col gap-0.5 mb-2 pb-2 border-b border-black/[0.07]">
          {pinnedTabs.map(renderTabRow)}
        </div>
      )}

      {/* Subtle Arc Separator + Zen New Tab Search */}
      <div className="border-t border-black/[0.06] pt-2 mb-1">
        <button
          type="button"
          onClick={() => onOpenCommandPalette('new-tab')}
          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] text-[12.5px] font-medium text-[#6c697f] hover:text-[#1f1e2e] hover:bg-black/[0.05] transition-colors"
        >
          <Plus className="w-4 h-4" strokeWidth={2} />
          <span>New Tab</span>
        </button>
      </div>

      {/* Vertical Tabs List (flat or Smart Auto-Grouped by subject) */}
      <div className="flex-1 overflow-y-auto no-scrollbar flex flex-col gap-1 pr-0.5">
        {autoGroup
          ? Object.entries(groupedTabs).map(([groupName, groupList]) => (
              <div key={groupName} className="mb-1.5">
                <div className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#7c7992]">
                  {groupName} · {groupList.length}
                </div>
                <div className="flex flex-col gap-0.5">
                  {groupList.map(renderTabRow)}
                </div>
              </div>
            ))
          : regularTabs.map(renderTabRow)}
      </div>

      {/* Local-First Quick Notes Drawer */}
      {notesOpen && (
        <div className="mb-2 p-2.5 rounded-2xl bg-white/95 shadow-lg ring-1 ring-black/[0.07] animate-slide-down">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-semibold text-[#2c2a3a] flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#635bff]" /> Quick Notes
            </span>
            <button
              type="button"
              onClick={() => setNotesOpen(false)}
              className="text-[#7c7992] hover:text-[#1f1e2e]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <textarea
            value={quickNote}
            onChange={(e) => setQuickNote(e.target.value)}
            placeholder="Jot down study notes, links, or ideas… (saved locally)"
            className="w-full h-[110px] resize-none rounded-xl bg-black/[0.035] p-2.5 text-[12px] text-[#1f1e2e] placeholder-[#8b88a0] outline-none"
          />
        </div>
      )}

      {/* Inline Add Favorite Form (when opened from + menu) */}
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
          className="mb-2 p-2.5 rounded-2xl bg-white shadow-lg ring-1 ring-black/[0.06] flex flex-col gap-1.5 animate-slide-down"
        >
          <input
            type="text"
            value={favName}
            onChange={(e) => setFavName(e.target.value)}
            placeholder="Favorite name"
            className="w-full px-2.5 py-1.5 rounded-lg bg-black/[0.04] text-[12px] text-[#1f1e2e] placeholder-[#89869f] outline-none"
          />
          <input
            type="text"
            value={favUrl}
            onChange={(e) => setFavUrl(e.target.value)}
            placeholder="URL (e.g. notion.so)"
            className="w-full px-2.5 py-1.5 rounded-lg bg-black/[0.04] text-[12px] text-[#1f1e2e] placeholder-[#89869f] outline-none"
            autoFocus
          />
          <div className="flex justify-end gap-1">
            <button type="button" onClick={() => setAddingFav(false)} className="px-2 py-1 text-[11px] text-[#6c697f] hover:text-[#1f1e2e]">Cancel</button>
            <button type="submit" className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-white" style={{ backgroundColor: space.accent }}>Add</button>
          </div>
        </form>
      )}

      {/* Downloads Panel (toggled by bottom-left Download button) */}
      {(downloadsOpen || downloads.some((d) => d.state === 'progressing')) && (
        <div className="mb-2.5 p-2.5 rounded-[16px] bg-white/95 backdrop-blur-xl shadow-[0_14px_40px_rgba(31,30,46,0.14)] ring-1 ring-black/[0.06] flex flex-col gap-1.5 animate-slide-down">
          <div className="flex items-center justify-between px-1 pb-0.5">
            <span className="text-[11.5px] font-semibold text-[#2c2a3a] flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5 text-[#635bff]" /> Downloads
            </span>
            <button
              type="button"
              onClick={() => setDownloadsOpen(false)}
              className="text-[#7c7992] hover:text-[#1f1e2e]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {downloads.length === 0 ? (
            <div className="py-3 text-center text-[11.5px] text-[#7c7992]">
              No downloads yet
            </div>
          ) : (
            downloads.slice(-4).reverse().map((dl) => {
              const pct = dl.totalBytes > 0 ? Math.min(100, (dl.receivedBytes / dl.totalBytes) * 100) : 0;
              const done = dl.state === 'completed';
              return (
                <div key={dl.id} className="px-2.5 py-2 rounded-xl bg-black/[0.035] text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <span className="flex-1 truncate text-[#1f1e2e] font-medium">{dl.filename}</span>
                    {done && dl.savePath && (
                      <button
                        type="button"
                        onClick={() => window.x64Browser?.revealInFinder(dl.savePath!)}
                        className="text-[#555269] hover:text-[#1f1e2e]"
                        title="Reveal in Finder"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDismissDownload(dl.id)}
                      className="text-[#7c7992] hover:text-[#1f1e2e]"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="mt-1 flex justify-between text-[10px] text-[#6c697f] tabular-nums">
                    <span>{done ? 'Complete' : dl.state}</span>
                    <span>
                      {formatBytes(dl.receivedBytes)}
                      {dl.totalBytes > 0 ? ` / ${formatBytes(dl.totalBytes)}` : ''}
                    </span>
                  </div>
                  {!done && dl.totalBytes > 0 && (
                    <div className="mt-1 h-[2px] rounded-full bg-black/10 overflow-hidden">
                      <div className="h-full" style={{ width: `${pct}%`, backgroundColor: space.accent }} />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Arc-Style Floating White Action Card Menu (inside sidebar — never covered by webpage!) */}
      {plusMenuOpen && (
        <div className="mb-2.5 p-2 rounded-[18px] bg-white/95 backdrop-blur-xl shadow-[0_14px_40px_rgba(31,30,46,0.16)] ring-1 ring-black/[0.06] flex flex-col gap-0.5 animate-slide-down">
          <button
            type="button"
            onClick={() => {
              const idx = ARC_SPACES.findIndex((s) => s.id === space.id);
              onSelectSpace(ARC_SPACES[(idx + 1) % ARC_SPACES.length].id);
              setPlusMenuOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[12px] text-[13px] font-semibold text-[#1f1e2e] hover:bg-[#e8e7ff] transition-colors"
          >
            <Layers className="w-4 h-4 text-[#2c2a3a]" strokeWidth={2} />
            <span className="flex-1 text-left">Switch Space</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setFavName(activeTab?.title && activeTab.title !== 'New Tab' ? activeTab.title.slice(0, 20) : '');
              setFavUrl(url || '');
              setAddingFav(true);
              setPlusMenuOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-[12px] text-[13px] font-medium text-[#2c2a3a] hover:bg-black/[0.05] transition-colors"
          >
            <Star className="w-4 h-4 text-[#555269]" strokeWidth={1.9} />
            <span className="flex-1 text-left">Add Favorite</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleSplit();
              setPlusMenuOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-[12px] text-[13px] font-medium text-[#2c2a3a] hover:bg-black/[0.05] transition-colors"
          >
            <Columns2 className="w-4 h-4 text-[#555269]" strokeWidth={1.9} />
            <span className="flex-1 text-left">{splitTabId ? 'Close Split View' : 'New Split View'}</span>
            <kbd className="text-[11px] font-mono text-[#7c7992]">⌘\</kbd>
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleReaderMode();
              setPlusMenuOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-[12px] text-[13px] font-medium text-[#2c2a3a] hover:bg-black/[0.05] transition-colors"
          >
            <BookOpen className="w-4 h-4 text-[#555269]" strokeWidth={1.9} />
            <span className="flex-1 text-left">Reading Mode</span>
            <kbd className="text-[11px] font-mono text-[#7c7992]">⌥⌘R</kbd>
          </button>
          <button
            type="button"
            onClick={() => {
              onEnterFocusMode();
              setPlusMenuOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-[12px] text-[13px] font-medium text-[#2c2a3a] hover:bg-black/[0.05] transition-colors"
          >
            <Focus className="w-4 h-4 text-[#555269]" strokeWidth={1.9} />
            <span className="flex-1 text-left">Distraction-Free</span>
            <kbd className="text-[11px] font-mono text-[#7c7992]">⇧⌘D</kbd>
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleFocusBlocker();
              setPlusMenuOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-[12px] text-[13px] font-medium text-[#2c2a3a] hover:bg-black/[0.05] transition-colors"
          >
            <ShieldAlert className={`w-4 h-4 ${focusBlockerEnabled ? 'text-rose-500' : 'text-[#555269]'}`} strokeWidth={1.9} />
            <span className="flex-1 text-left">Focus Blocker</span>
            <span className={`text-[10.5px] font-semibold ${focusBlockerEnabled ? 'text-rose-500' : 'text-[#6c697f]'}`}>
              {focusBlockerEnabled ? 'ON' : 'Off'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setNotesOpen((v) => !v);
              setPlusMenuOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-[12px] text-[13px] font-medium text-[#2c2a3a] hover:bg-black/[0.05] transition-colors"
          >
            <FileText className="w-4 h-4 text-[#555269]" strokeWidth={1.9} />
            <span className="flex-1 text-left">Quick Notes</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleShield();
              setPlusMenuOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-[12px] text-[13px] font-medium text-[#2c2a3a] hover:bg-black/[0.05] transition-colors"
          >
            {shieldEnabled ? (
              <Shield className="w-4 h-4 text-emerald-600" strokeWidth={2} />
            ) : (
              <ShieldOff className="w-4 h-4 text-[#7c7992]" strokeWidth={2} />
            )}
            <span className="flex-1 text-left">Privacy Shield</span>
            <span className="text-[10.5px] font-medium text-[#6c697f] tabular-nums">{shieldEnabled ? `${blockedCount}` : 'Off'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenCommandPalette();
              setPlusMenuOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-[12px] text-[13px] font-medium text-[#2c2a3a] hover:bg-black/[0.05] transition-colors"
          >
            <Terminal className="w-4 h-4 text-[#555269]" strokeWidth={1.9} />
            <span className="flex-1 text-left">Command Bar</span>
            <kbd className="text-[11px] font-mono text-[#7c7992]">⌘K</kbd>
          </button>
          <div className="my-1 border-t border-black/[0.07]" />
          <div className="px-3 py-1.5 flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#6c697f]">Space Tint</span>
            <div className="flex items-center gap-1.5">
              {[
                { label: 'Default', grad: null, swatch: space.accent },
                { label: 'Sky', grad: 'linear-gradient(155deg, #d6e9f8 0%, #e7f2fc 50%, #d2e4f5 100%)', swatch: '#38bdf8' },
                { label: 'Rose', grad: 'linear-gradient(155deg, #f6dce6 0%, #fcedf3 50%, #efd5e0 100%)', swatch: '#f472b6' },
                { label: 'Mint', grad: 'linear-gradient(155deg, #d2efe6 0%, #e6f7f1 50%, #cceae0 100%)', swatch: '#10b981' },
                { label: 'Butter', grad: 'linear-gradient(155deg, #f7f0cf 0%, #fcf8e3 50%, #f3e8c0 100%)', swatch: '#f59e0b' },
              ].map((t) => (
                <button
                  key={t.label}
                  type="button"
                  title={`${t.label} tint`}
                  onClick={() =>
                    updateSettings({
                      spaceTints: {
                        ...(settings.spaceTints || { personal: null, work: null, build: null }),
                        [space.id]: t.grad,
                      },
                    })
                  }
                  className={`w-4 h-4 rounded-full border transition-transform hover:scale-125 ${
                    (settings.spaceTints?.[space.id] || null) === t.grad
                      ? 'border-[#1f1e2e] ring-2 ring-black/10'
                      : 'border-black/15'
                  }`}
                  style={{ backgroundColor: t.swatch }}
                />
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPlusMenuOpen(false);
              openMoreMenu();
            }}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-[12px] text-[13px] font-medium text-[#2c2a3a] hover:bg-black/[0.05] transition-colors"
          >
            <FolderOpen className="w-4 h-4 text-[#555269]" strokeWidth={1.9} />
            <span className="flex-1 text-left">More & Settings…</span>
          </button>
          <div className="my-1 border-t border-black/[0.07]" />
          <button
            type="button"
            onClick={() => {
              onNewTab('about:blank');
              setPlusMenuOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-[12px] text-[13px] font-medium text-[#2c2a3a] hover:bg-black/[0.05] transition-colors"
          >
            <Plus className="w-4 h-4 text-[#2c2a3a]" strokeWidth={2.2} />
            <span className="flex-1 text-left">New Tab</span>
            <kbd className="text-[11px] font-mono" style={{ color: space.accent }}>⌘T</kbd>
          </button>
        </div>
      )}

      {/* Bottom Arc Toolbar: Downloads, Spaces, + / × Button */}
      <div className="pt-1 flex items-center justify-between px-0.5">
        <button
          type="button"
          onClick={() => {
            setPlusMenuOpen(false);
            setDownloadsOpen((v) => !v);
          }}
          aria-label="Toggle downloads"
          aria-expanded={downloadsOpen}
          className={`relative w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
            downloadsOpen
              ? 'bg-black/[0.10] text-[#1f1e2e]'
              : 'text-[#555269] hover:text-[#1f1e2e] hover:bg-black/[0.06]'
          }`}
          title="Downloads"
        >
          <Download className="w-4 h-4" strokeWidth={1.9} />
          {downloads.some((d) => d.state === 'progressing') && (
            <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#635bff]" />
          )}
        </button>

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
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                  active
                    ? 'bg-black/[0.08] text-[#1f1e2e]'
                    : 'text-[#848199] hover:text-[#3c3a4f] hover:bg-black/[0.04]'
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={active ? 2.2 : 1.7} />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setPlusMenuOpen((v) => !v)}
          aria-label={plusMenuOpen ? 'Close quick actions menu' : 'Open quick actions menu'}
          aria-expanded={plusMenuOpen}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
            plusMenuOpen
              ? 'bg-black/[0.11] text-[#1f1e2e]'
              : 'text-[#555269] hover:text-[#1f1e2e] hover:bg-black/[0.06]'
          }`}
          title={plusMenuOpen ? 'Close menu' : 'New…'}
        >
          {plusMenuOpen ? (
            <X className="w-4 h-4" strokeWidth={2.2} />
          ) : (
            <Plus className="w-4 h-4" strokeWidth={2.2} />
          )}
        </button>
      </div>
    </aside>
  );
}
