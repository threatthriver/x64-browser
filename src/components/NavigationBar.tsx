import { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Lock,
  Star,
  MoreHorizontal,
  RefreshCcw,
  Loader2,
  Shield,
  Terminal,
  ZoomIn,
  ZoomOut,
  Bookmark,
  History,
  Trash2,
} from 'lucide-react';
import { useBookmarkStore } from '../stores/useBookmarkStore';
import { useHistoryStore } from '../stores/useHistoryStore';
import { useSettingsStore } from '../stores/useSettingsStore';

interface NavigationBarProps {
  url: string;
  title?: string;
  isLoading: boolean;
  loadProgress?: number;
  canGoBack: boolean;
  canGoForward: boolean;
  zoomFactor?: number;
  onNavigate: (url: string) => void;
  onGoBack: () => void;
  onGoForward: () => void;
  onRefresh: () => void;
  onStop: () => void;
  onToggleBookmark?: () => void;
  isBookmarked?: boolean;
  onToggleDevTools?: () => void;
  onZoomChange?: (factor: number) => void;
}

export function NavigationBar({
  url,
  isLoading,
  loadProgress = 0,
  canGoBack,
  canGoForward,
  zoomFactor = 1,
  onNavigate,
  onGoBack,
  onGoForward,
  onRefresh,
  onStop,
  onToggleBookmark,
  isBookmarked = false,
  onToggleDevTools,
  onZoomChange,
}: NavigationBarProps) {
  const [inputValue, setInputValue] = useState(url);
  const [isFocused, setIsFocused] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuTab, setMenuTab] = useState<'menu' | 'bookmarks' | 'history'>('menu');
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const { bookmarks, removeBookmark } = useBookmarkStore();
  const { history, clearHistory } = useHistoryStore();
  const { settings, updateSettings } = useSettingsStore();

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
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const buildSearchUrl = (query: string) => {
    const encoded = encodeURIComponent(query);
    if (settings.searchEngine === 'duckduckgo') return `https://duckduckgo.com/?q=${encoded}`;
    if (settings.searchEngine === 'bing') return `https://www.bing.com/search?q=${encoded}`;
    return `https://www.google.com/search?q=${encoded}`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let target = inputValue.trim();
    if (!target) return;

    if (!target.startsWith('http://') && !target.startsWith('https://') && !target.startsWith('about:')) {
      if (target.includes('.') && !target.includes(' ')) {
        target = 'https://' + target;
      } else {
        target = buildSearchUrl(target);
      }
    }

    onNavigate(target);
    inputRef.current?.blur();
  };

  const getDomain = (urlString: string) => {
    try {
      if (!urlString) return '';
      if (urlString.startsWith('about:')) return urlString;
      const urlObj = new URL(urlString);
      return urlObj.hostname + (urlObj.pathname !== '/' ? urlObj.pathname : '');
    } catch {
      return urlString;
    }
  };

  const isSecure = url.startsWith('https://');
  const isSearchEngine =
    url.includes('google.com/search') ||
    url.includes('duckduckgo.com/?q=') ||
    url.includes('bing.com/search');

  const navigateFromMenu = (targetUrl: string) => {
    setMenuOpen(false);
    onNavigate(targetUrl);
  };

  return (
    <div className="relative flex items-center gap-1.5 px-2.5 py-1.5 bg-[var(--color-browser-bg)] border-b border-[var(--color-browser-border)]">
      <div className="flex items-center gap-1">
        <button
          onClick={onGoBack}
          disabled={!canGoBack}
          className={`
            w-[32px] h-[32px] flex items-center justify-center rounded-[var(--radius-md)]
            transition-all duration-[var(--transition-fast)] group
            ${canGoBack
              ? 'hover:bg-[var(--color-browser-surface)] text-[var(--color-browser-text-secondary)] hover:text-[var(--color-browser-text)]'
              : 'opacity-30 cursor-not-allowed text-[var(--color-browser-text-tertiary)]'
            }
          `}
          aria-label="Go back"
        >
          <ArrowLeft className="w-[17px] h-[17px] transition-transform group-hover:scale-105 group-active:scale-95" strokeWidth={2} />
        </button>
        <button
          onClick={onGoForward}
          disabled={!canGoForward}
          className={`
            w-[32px] h-[32px] flex items-center justify-center rounded-[var(--radius-md)]
            transition-all duration-[var(--transition-fast)] group
            ${canGoForward
              ? 'hover:bg-[var(--color-browser-surface)] text-[var(--color-browser-text-secondary)] hover:text-[var(--color-browser-text)]'
              : 'opacity-30 cursor-not-allowed text-[var(--color-browser-text-tertiary)]'
            }
          `}
          aria-label="Go forward"
        >
          <ArrowRight className="w-[17px] h-[17px] transition-transform group-hover:scale-105 group-active:scale-95" strokeWidth={2} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex-1 flex items-center max-w-[720px] mx-auto">
        <div
          className={`
            flex-1 flex items-center gap-2.5 px-3.5 py-2 rounded-[var(--radius-xl)]
            bg-[var(--color-browser-surface)]
            transition-all duration-[var(--transition-normal)]
            border border-transparent
            ${isFocused
              ? 'bg-[var(--color-browser-bg)] border-[var(--color-browser-accent)] shadow-[var(--shadow-browser-glow)]'
              : 'hover:bg-[var(--color-browser-surface-hover)]'
            }
          `}
        >
          {isLoading ? (
            <button
              type="button"
              onClick={onStop}
              className="flex items-center justify-center w-5 h-5 text-[var(--color-browser-text-secondary)] hover:text-[var(--color-browser-warning)] transition-colors"
              aria-label="Stop loading"
            >
              <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2.5} />
            </button>
          ) : (
            <button
              type="button"
              onClick={onRefresh}
              className="flex items-center justify-center w-5 h-5 text-[var(--color-browser-text-secondary)] hover:text-[var(--color-browser-text)] transition-colors"
              aria-label="Refresh page"
            >
              <RefreshCcw className="w-4 h-4" strokeWidth={2} />
            </button>
          )}

          <div className="flex-1 flex items-center gap-2 min-w-0">
            {isSecure && !isSearchEngine && !isFocused && (
              <div className="flex items-center gap-1 text-[var(--color-browser-success)] flex-shrink-0" title="Secure HTTPS connection">
                <Shield className="w-3.5 h-3.5" strokeWidth={2.5} />
              </div>
            )}
            {!isSecure && url && !url.startsWith('about:') && !isFocused && (
              <Lock className="w-3.5 h-3.5 text-[var(--color-browser-text-tertiary)] flex-shrink-0" strokeWidth={2.5} />
            )}

            <input
              ref={inputRef}
              type="text"
              value={isFocused ? inputValue : (isSearchEngine ? inputValue : getDomain(inputValue))}
              onChange={(e) => setInputValue(e.target.value)}
              onFocus={(e) => {
                setIsFocused(true);
                setInputValue(url);
                requestAnimationFrame(() => e.target.select());
              }}
              onBlur={() => setIsFocused(false)}
              placeholder={`Search with ${settings.searchEngine === 'duckduckgo' ? 'DuckDuckGo' : settings.searchEngine === 'bing' ? 'Bing' : 'Google'} or enter URL`}
              className="flex-1 text-[13px] text-[var(--color-browser-text)] bg-transparent outline-none placeholder-[var(--color-browser-text-tertiary)] min-w-0"
              spellCheck={false}
            />
          </div>

          <div className="flex items-center gap-0.5 flex-shrink-0">
            {url && !isFocused && (
              <button
                type="button"
                onClick={onToggleBookmark}
                className={`w-7 h-7 flex items-center justify-center rounded-[var(--radius-sm)] transition-all duration-[var(--transition-fast)] hover:bg-[var(--color-browser-surface)] ${
                  isBookmarked
                    ? 'text-amber-400 hover:text-amber-300'
                    : 'text-[var(--color-browser-text-tertiary)] hover:text-[var(--color-browser-text-secondary)]'
                }`}
                aria-label={isBookmarked ? 'Remove bookmark' : 'Add bookmark'}
                title={isBookmarked ? 'Remove bookmark (⌘D)' : 'Bookmark this page (⌘D)'}
              >
                <Star className="w-4 h-4" strokeWidth={2} fill={isBookmarked ? 'currentColor' : 'none'} />
              </button>
            )}
          </div>
        </div>
      </form>

      <div className="relative flex items-center gap-1" ref={menuRef}>
        <button
          type="button"
          onClick={() => {
            if (window.x64Browser?.showMoreMenu) {
              window.x64Browser.showMoreMenu({
                bookmarks: bookmarks.map((b) => ({ title: b.title, url: b.url })),
                history: history.slice(0, 20).map((h) => ({ title: h.title, url: h.url })),
                searchEngine: settings.searchEngine,
                zoomFactor,
              });
            } else {
              setMenuOpen((o) => !o);
              setMenuTab('menu');
            }
          }}
          className="w-[32px] h-[32px] flex items-center justify-center rounded-[var(--radius-md)] text-[var(--color-browser-text-secondary)] hover:bg-[var(--color-browser-surface)] hover:text-[var(--color-browser-text)] transition-all duration-[var(--transition-fast)] outline-none focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-browser-accent)]"
          aria-label="More options"
        >
          <MoreHorizontal className="w-4 h-4" strokeWidth={2} />
        </button>

        {menuOpen && (
          <div className="fixed right-3 top-[124px] z-50 w-[300px] rounded-[var(--radius-lg)] bg-[var(--color-browser-bg)] border border-[var(--color-browser-border)] shadow-2xl overflow-hidden text-[13px] text-[var(--color-browser-text)]">
            <div className="flex border-b border-[var(--color-browser-border)] bg-[var(--color-browser-surface)]">
              <button
                type="button"
                onClick={() => setMenuTab('menu')}
                className={`flex-1 py-2 text-[12px] font-medium transition-colors ${menuTab === 'menu' ? 'text-[var(--color-browser-text)] bg-[var(--color-browser-bg)]' : 'text-[var(--color-browser-text-tertiary)]'}`}
              >
                Controls
              </button>
              <button
                type="button"
                onClick={() => setMenuTab('bookmarks')}
                className={`flex-1 py-2 text-[12px] font-medium flex items-center justify-center gap-1 transition-colors ${menuTab === 'bookmarks' ? 'text-[var(--color-browser-text)] bg-[var(--color-browser-bg)]' : 'text-[var(--color-browser-text-tertiary)]'}`}
              >
                <Bookmark className="w-3 h-3" /> {bookmarks.length}
              </button>
              <button
                type="button"
                onClick={() => setMenuTab('history')}
                className={`flex-1 py-2 text-[12px] font-medium flex items-center justify-center gap-1 transition-colors ${menuTab === 'history' ? 'text-[var(--color-browser-text)] bg-[var(--color-browser-bg)]' : 'text-[var(--color-browser-text-tertiary)]'}`}
              >
                <History className="w-3 h-3" /> {history.length}
              </button>
            </div>

            {menuTab === 'menu' && (
              <div className="p-2 flex flex-col gap-1">
                <div className="flex items-center justify-between px-2.5 py-2 rounded-[var(--radius-md)] bg-[var(--color-browser-surface)]">
                  <span className="text-[12px] text-[var(--color-browser-text-secondary)]">Zoom</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onZoomChange?.(Math.max(0.5, Number((zoomFactor - 0.1).toFixed(1))))}
                      className="p-1 rounded hover:bg-[var(--color-browser-bg)]"
                      aria-label="Zoom out"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onZoomChange?.(1)}
                      className="text-[11px] font-mono w-10 text-center hover:underline"
                    >
                      {Math.round(zoomFactor * 100)}%
                    </button>
                    <button
                      type="button"
                      onClick={() => onZoomChange?.(Math.min(2.5, Number((zoomFactor + 0.1).toFixed(1))))}
                      className="p-1 rounded hover:bg-[var(--color-browser-bg)]"
                      aria-label="Zoom in"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between px-2.5 py-2 rounded-[var(--radius-md)] bg-[var(--color-browser-surface)]">
                  <span className="text-[12px] text-[var(--color-browser-text-secondary)]">Search</span>
                  <div className="flex items-center gap-1">
                    {(['duckduckgo', 'google', 'bing'] as const).map((engine) => (
                      <button
                        key={engine}
                        type="button"
                        onClick={() => {
                          updateSettings({ searchEngine: engine });
                          window.x64Browser?.setSearchEngine(engine);
                        }}
                        className={`px-2 py-0.5 rounded text-[11px] capitalize transition-colors ${
                          settings.searchEngine === engine
                            ? 'bg-[var(--color-browser-accent)] text-white'
                            : 'hover:bg-[var(--color-browser-bg)] text-[var(--color-browser-text-tertiary)]'
                        }`}
                      >
                        {engine === 'duckduckgo' ? 'DDG' : engine}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onToggleDevTools?.();
                    setMenuOpen(false);
                  }}
                  className="flex items-center justify-between px-2.5 py-2 rounded-[var(--radius-md)] hover:bg-[var(--color-browser-surface)] transition-colors text-left"
                >
                  <span className="flex items-center gap-2 text-[12px]">
                    <Terminal className="w-3.5 h-3.5" /> Toggle DevTools
                  </span>
                  <kbd className="text-[10px] font-mono text-[var(--color-browser-text-tertiary)]">⌥⌘I</kbd>
                </button>
              </div>
            )}

            {menuTab === 'bookmarks' && (
              <div className="p-2 max-h-[260px] overflow-y-auto">
                {bookmarks.length === 0 ? (
                  <div className="text-center py-6 text-[12px] text-[var(--color-browser-text-tertiary)]">
                    No bookmarks yet. Press ⌘D to save a page.
                  </div>
                ) : (
                  bookmarks.map((bm) => (
                    <div
                      key={bm.id}
                      className="flex items-center justify-between gap-2 px-2 py-1.5 rounded hover:bg-[var(--color-browser-surface)] group"
                    >
                      <button
                        type="button"
                        onClick={() => navigateFromMenu(bm.url)}
                        className="flex-1 text-left truncate text-[12px]"
                        title={bm.url}
                      >
                        {bm.title || bm.url}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeBookmark(bm.id)}
                        className="opacity-0 group-hover:opacity-100 text-[var(--color-browser-text-tertiary)] hover:text-red-400 p-1"
                        aria-label="Delete bookmark"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {menuTab === 'history' && (
              <div className="p-2 max-h-[260px] overflow-y-auto">
                {history.length === 0 ? (
                  <div className="text-center py-6 text-[12px] text-[var(--color-browser-text-tertiary)]">
                    Your browsing history is empty.
                  </div>
                ) : (
                  <>
                    <div className="flex justify-end mb-1">
                      <button
                        type="button"
                        onClick={clearHistory}
                        className="text-[11px] text-red-400 hover:underline px-2"
                      >
                        Clear all
                      </button>
                    </div>
                    {history.slice(0, 30).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateFromMenu(item.url)}
                        className="w-full text-left px-2 py-1.5 rounded hover:bg-[var(--color-browser-surface)] truncate text-[12px] block"
                        title={item.url}
                      >
                        {item.title || item.url}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {isLoading && loadProgress > 0 && loadProgress < 1 && (
        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[var(--color-browser-border)]">
          <div
            className="h-full bg-[var(--color-browser-accent)] transition-all duration-150"
            style={{ width: `${Math.min(100, loadProgress * 100)}%` }}
          />
        </div>
      )}
    </div>
  );
}
