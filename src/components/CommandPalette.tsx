import { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  Globe,
  Bookmark,
  History,
  Plus,
  Columns2,
  PanelLeft,
  Shield,
  Terminal,
  RefreshCcw,
} from 'lucide-react';
import { getFaviconUrl } from '../stores/useFavoritesStore';

interface PaletteTab {
  id: string;
  title: string;
  url: string;
  spaceId: string;
}

interface PaletteLink {
  title?: string;
  name?: string;
  url: string;
}

interface PalettePayload {
  mode?: 'navigate' | 'new-tab';
  currentUrl?: string;
  tabs?: PaletteTab[];
  bookmarks?: PaletteLink[];
  favorites?: PaletteLink[];
  history?: PaletteLink[];
  searchEngine?: 'google' | 'duckduckgo' | 'bing';
}

interface CommandItem {
  id: string;
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  run: () => void;
}

function cleanDomain(url: string): string {
  try {
    const u = new URL(url);
    return (u.hostname + (u.pathname !== '/' ? u.pathname : '')).replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function CommandPalette() {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [data, setData] = useState<PalettePayload>({});
  const [webSuggestions, setWebSuggestions] = useState<string[]>([]);
  const [bookmarksOnly, setBookmarksOnly] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.documentElement.classList.add('dark');
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    const root = document.getElementById('root');
    if (root) root.style.background = 'transparent';

    const api = window.x64Browser;
    if (!api) return;

    const off = api.on('command-palette-data', (payload: PalettePayload) => {
      setData(payload || {});
      setQuery('');
      setBookmarksOnly(false);
      setSelectedIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    });

    requestAnimationFrame(() => inputRef.current?.focus());
    return () => off();
  }, []);

  // Debounced live autocomplete suggestions
  useEffect(() => {
    const q = query.trim();
    if (bookmarksOnly || q.length < 2 || (q.includes('.') && !q.includes(' '))) {
      setWebSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const api = window.x64Browser;
      if (!api?.getSuggestions) return;
      const list = await api.getSuggestions(q);
      if (!cancelled) setWebSuggestions(Array.isArray(list) ? list : []);
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, bookmarksOnly]);

  const searchEngine = data.searchEngine || 'duckduckgo';
  const engineLabel =
    searchEngine === 'duckduckgo' ? 'DuckDuckGo' : searchEngine === 'bing' ? 'Bing' : 'Google';
  const openInNewTab = data.mode === 'new-tab';

  const openUrl = (target: string) => {
    const api = window.x64Browser;
    if (openInNewTab) {
      api?.executeCommand({ type: 'new-tab', value: target });
    } else {
      api?.executeCommand({ type: 'navigate', value: target });
    }
  };

  const items = useMemo<CommandItem[]>(() => {
    const api = window.x64Browser;
    const q = query.trim();
    const ql = q.toLowerCase();
    const result: CommandItem[] = [];

    if (bookmarksOnly) {
      const bms = (data.bookmarks || []).filter(
        (b) => !ql || (b.title || '').toLowerCase().includes(ql) || b.url.toLowerCase().includes(ql)
      );
      for (const bm of bms.slice(0, 8)) {
        const fav = getFaviconUrl(bm.url);
        result.push({
          id: `bm-${bm.url}`,
          title: bm.title || cleanDomain(bm.url),
          subtitle: cleanDomain(bm.url),
          icon: fav ? (
            <img src={fav} alt="" className="w-4 h-4 rounded-sm object-contain" />
          ) : (
            <Bookmark className="w-4 h-4 text-amber-300" />
          ),
          run: () => openUrl(bm.url),
        });
      }
      return result;
    }

    // 1. Direct URL or Search action when typing
    if (q) {
      const looksLikeUrl =
        /^https?:\/\//i.test(q) || (q.includes('.') && !q.includes(' '));
      const targetUrl = looksLikeUrl
        ? /^https?:\/\//i.test(q)
          ? q
          : `https://${q}`
        : q;

      result.push({
        id: 'primary-go',
        title: looksLikeUrl ? cleanDomain(targetUrl) : q,
        subtitle: looksLikeUrl
          ? openInNewTab ? `Open in new tab · ${targetUrl}` : targetUrl
          : openInNewTab ? `Search ${engineLabel} in new tab` : `Search with ${engineLabel}`,
        icon: looksLikeUrl ? (
          <Globe className="w-4 h-4 text-white/80" />
        ) : (
          <Search className="w-4 h-4 text-white/80" />
        ),
        run: () => openUrl(targetUrl),
      });

      if (!looksLikeUrl) {
        for (const s of webSuggestions.slice(0, 4)) {
          if (s.toLowerCase() === ql) continue;
          result.push({
            id: `sug-${s}`,
            title: s,
            subtitle: `Search with ${engineLabel}`,
            icon: <Search className="w-4 h-4 text-white/45" />,
            run: () => openUrl(s),
          });
        }
      }
    }

    // 2. Favorites, Bookmarks & History (Zen-style clean flat list)
    const mergedLinks = [
      ...(data.favorites || []).map((f) => ({ title: f.name || cleanDomain(f.url), url: f.url, kind: 'fav' as const })),
      ...(data.bookmarks || []).map((b) => ({ title: b.title || cleanDomain(b.url), url: b.url, kind: 'bm' as const })),
      ...(data.history || []).map((h) => ({ title: h.title || cleanDomain(h.url), url: h.url, kind: 'hist' as const })),
    ]
      .filter((item) => item.url && item.url.startsWith('http'))
      .filter((item, idx, arr) => arr.findIndex((x) => x.url === item.url) === idx)
      .filter((item) => !ql || item.title.toLowerCase().includes(ql) || item.url.toLowerCase().includes(ql));

    for (const link of mergedLinks.slice(0, q ? 4 : 6)) {
      const fav = getFaviconUrl(link.url);
      result.push({
        id: `link-${link.url}`,
        title: link.title,
        subtitle: cleanDomain(link.url),
        icon: fav ? (
          <img src={fav} alt="" className="w-4 h-4 rounded-sm object-contain" />
        ) : link.kind === 'hist' ? (
          <History className="w-4 h-4 text-white/50" />
        ) : (
          <Globe className="w-4 h-4 text-white/60" />
        ),
        run: () => openUrl(link.url),
      });
    }

    // 3. Quick Commands when typing matching action name
    if (q) {
      const commands: CommandItem[] = [
        { id: 'cmd-blank', title: 'Blank New Tab', subtitle: 'Open dashboard', icon: <Plus className="w-4 h-4 text-white/75" />, run: () => api?.executeCommand({ type: 'new-tab', value: 'about:blank' }) },
        { id: 'cmd-split', title: 'Toggle Split View', subtitle: '⌘\\', icon: <Columns2 className="w-4 h-4 text-white/75" />, run: () => api?.executeCommand({ type: 'forward-action', value: 'toggle-split' }) },
        { id: 'cmd-sidebar', title: 'Toggle Sidebar', subtitle: '⌘S', icon: <PanelLeft className="w-4 h-4 text-white/75" />, run: () => api?.executeCommand({ type: 'forward-action', value: 'toggle-sidebar' }) },
        { id: 'cmd-reload', title: 'Reload Tab', subtitle: '⌘R', icon: <RefreshCcw className="w-4 h-4 text-white/75" />, run: () => api?.executeCommand({ type: 'forward-action', value: 'reload' }) },
        { id: 'cmd-shield', title: 'Toggle Privacy Shield', subtitle: 'Block ads & trackers', icon: <Shield className="w-4 h-4 text-emerald-400" />, run: () => api?.executeCommand({ type: 'forward-action', value: 'toggle-shield' }) },
        { id: 'cmd-devtools', title: 'Toggle DevTools', subtitle: '⌥⌘I', icon: <Terminal className="w-4 h-4 text-white/75" />, run: () => api?.executeCommand({ type: 'forward-action', value: 'devtools' }) },
      ];
      for (const c of commands) {
        if (c.title.toLowerCase().includes(ql)) result.push(c);
      }
    }

    return result.slice(0, 7);
  }, [query, data, engineLabel, webSuggestions, bookmarksOnly, openInNewTab]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, bookmarksOnly]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      window.x64Browser?.closeCommandPalette();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(Math.max(0, items.length - 1), i + 1));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(0, i - 1));
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      items[selectedIndex]?.run();
    }
  };

  return (
    <div
      className="w-screen h-screen p-2 flex items-start justify-center select-none"
      style={{ background: 'transparent' }}
    >
      {/* Zen-style clean obsidian floating search card */}
      <div
        role="dialog"
        aria-label="Command and search bar"
        className="w-full max-h-full flex flex-col rounded-[16px] bg-[#141414]/[0.96] backdrop-blur-2xl border border-white/[0.12] shadow-[0_28px_72px_rgba(0,0,0,0.72)] overflow-hidden animate-slide-down"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08]">
          <Search className="w-[18px] h-[18px] text-white/45 flex-shrink-0" strokeWidth={2} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              bookmarksOnly
                ? 'Search bookmarks…'
                : openInNewTab
                  ? `Search with ${engineLabel} or enter address (New Tab)`
                  : `Search with ${engineLabel} or enter address`
            }
            aria-label="Search or enter web address"
            className="flex-1 bg-transparent text-[15px] font-normal text-white placeholder-white/40 outline-none"
            spellCheck={false}
            autoFocus
          />
          <button
            type="button"
            onClick={() => setBookmarksOnly((v) => !v)}
            aria-label={bookmarksOnly ? 'Show all search results' : 'Filter to bookmarks only'}
            aria-pressed={bookmarksOnly}
            className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
              bookmarksOnly
                ? 'bg-white/15 text-amber-300'
                : 'text-white/50 hover:text-white hover:bg-white/10'
            }`}
            title={bookmarksOnly ? 'Show all results' : 'Filter bookmarks'}
          >
            <Bookmark className="w-4 h-4" strokeWidth={1.9} />
          </button>
        </div>

        <div role="listbox" aria-label="Search suggestions" className="flex-1 overflow-y-auto no-scrollbar p-2 flex flex-col gap-0.5">
          {items.length === 0 ? (
            <div className="py-8 text-center text-[12.5px] text-white/40">
              {bookmarksOnly ? 'No bookmarks saved yet. Press ⌘D on any page.' : 'Type to search or enter an address…'}
            </div>
          ) : (
            items.map((item, idx) => {
              const active = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => item.run()}
                  className={`w-full flex items-center gap-3.5 px-3 py-2.5 rounded-[10px] text-left transition-colors ${
                    active ? 'bg-white/[0.11] text-white' : 'text-white/85 hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                    {item.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13.5px] font-medium truncate leading-snug">{item.title}</div>
                    {item.subtitle && (
                      <div className="text-[11.5px] text-white/40 truncate leading-snug">{item.subtitle}</div>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
