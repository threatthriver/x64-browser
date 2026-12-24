import { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  Globe,
  Star,
  History,
  CornerDownLeft,
  Plus,
  Columns2,
  PanelLeft,
  Shield,
  Terminal,
  Compass,
  Briefcase,
  Code2,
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
  currentUrl?: string;
  tabs?: PaletteTab[];
  bookmarks?: PaletteLink[];
  favorites?: PaletteLink[];
  history?: PaletteLink[];
  searchEngine?: 'google' | 'duckduckgo' | 'bing';
}

interface CommandItem {
  id: string;
  group: string;
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  badge?: string;
  run: () => void;
}

export function CommandPalette() {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [data, setData] = useState<PalettePayload>({});
  const [webSuggestions, setWebSuggestions] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.documentElement.classList.add('dark');
    // Override solid html/body background so the frameless transparent popup shows crisp rounded glass!
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    const root = document.getElementById('root');
    if (root) root.style.background = 'transparent';

    const api = window.x64Browser;
    if (!api) return;

    const off = api.on('command-palette-data', (payload: PalettePayload) => {
      setData(payload || {});
      setQuery('');
      setSelectedIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    });

    requestAnimationFrame(() => inputRef.current?.focus());
    return () => off();
  }, []);

  // Fetch live web search suggestions (debounced)
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2 || (q.includes('.') && !q.includes(' '))) {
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
  }, [query]);

  const searchEngine = data.searchEngine || 'duckduckgo';
  const engineLabel =
    searchEngine === 'duckduckgo' ? 'DuckDuckGo' : searchEngine === 'bing' ? 'Bing' : 'Google';

  const items = useMemo<CommandItem[]>(() => {
    const api = window.x64Browser;
    const q = query.trim();
    const ql = q.toLowerCase();
    const result: CommandItem[] = [];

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
        group: looksLikeUrl ? 'Open URL' : 'Search Web',
        title: looksLikeUrl ? targetUrl : `Search ${engineLabel} for "${q}"`,
        subtitle: looksLikeUrl ? 'Navigate in active tab' : 'Press Enter to search',
        icon: looksLikeUrl ? <Globe className="w-4 h-4 text-indigo-300" /> : <Search className="w-4 h-4 text-indigo-300" />,
        badge: '↵',
        run: () => api?.executeCommand({ type: 'navigate', value: targetUrl }),
      });

      result.push({
        id: 'primary-new-tab',
        group: looksLikeUrl ? 'Open URL' : 'Search Web',
        title: looksLikeUrl ? `Open ${targetUrl} in New Tab` : `Search "${q}" in New Tab`,
        icon: <Plus className="w-4 h-4 text-emerald-300" />,
        run: () => api?.executeCommand({ type: 'new-tab', value: targetUrl }),
      });

      if (!looksLikeUrl && webSuggestions.length > 0) {
        for (const s of webSuggestions) {
          if (s.toLowerCase() === ql) continue;
          result.push({
            id: `sug-${s}`,
            group: 'Suggestions',
            title: s,
            icon: <Search className="w-3.5 h-3.5 text-white/50" />,
            run: () => api?.executeCommand({ type: 'navigate', value: s }),
          });
        }
      }
    }

    // 2. Open Tabs
    const openTabs = (data.tabs || []).filter(
      (t) =>
        !ql ||
        t.title.toLowerCase().includes(ql) ||
        t.url.toLowerCase().includes(ql)
    );
    for (const tab of openTabs.slice(0, q ? 4 : 5)) {
      const fav = tab.url ? getFaviconUrl(tab.url) : null;
      result.push({
        id: `tab-${tab.id}`,
        group: 'Open Tabs',
        title: tab.title || 'New Tab',
        subtitle: tab.url || 'New Tab',
        icon: fav ? (
          <img src={fav} alt="" className="w-4 h-4 rounded-sm object-contain" />
        ) : (
          <Globe className="w-4 h-4 text-white/60" />
        ),
        badge: tab.spaceId,
        run: () => api?.executeCommand({ type: 'switch-tab', tabId: tab.id }),
      });
    }

    // 3. Favorites & Bookmarks
    const favLinks = [
      ...(data.favorites || []).map((f) => ({ title: f.name || f.url, url: f.url })),
      ...(data.bookmarks || []).map((b) => ({ title: b.title || b.url, url: b.url })),
    ].filter(
      (item, idx, arr) =>
        item.url &&
        arr.findIndex((x) => x.url === item.url) === idx &&
        (!ql || item.title.toLowerCase().includes(ql) || item.url.toLowerCase().includes(ql))
    );
    for (const link of favLinks.slice(0, 4)) {
      const fav = getFaviconUrl(link.url);
      result.push({
        id: `fav-${link.url}`,
        group: 'Favorites & Bookmarks',
        title: link.title,
        subtitle: link.url,
        icon: fav ? (
          <img src={fav} alt="" className="w-4 h-4 rounded-sm object-contain" />
        ) : (
          <Star className="w-4 h-4 text-amber-300" />
        ),
        run: () => api?.executeCommand({ type: 'navigate', value: link.url }),
      });
    }

    // 4. Recent History
    if (q) {
      const hist = (data.history || [])
        .filter(
          (h) =>
            h.url &&
            ((h.title || '').toLowerCase().includes(ql) || h.url.toLowerCase().includes(ql))
        )
        .filter((h, idx, arr) => arr.findIndex((x) => x.url === h.url) === idx)
        .slice(0, 3);
      for (const h of hist) {
        result.push({
          id: `hist-${h.url}`,
          group: 'History',
          title: h.title || h.url,
          subtitle: h.url,
          icon: <History className="w-4 h-4 text-white/50" />,
          run: () => api?.executeCommand({ type: 'navigate', value: h.url }),
        });
      }
    }

    // 5. Quick Actions
    const actions: CommandItem[] = [
      {
        id: 'act-new-tab',
        group: 'Actions',
        title: 'New Tab',
        badge: '⌘T',
        icon: <Plus className="w-4 h-4 text-white/75" />,
        run: () => api?.executeCommand({ type: 'new-tab', value: 'about:blank' }),
      },
      {
        id: 'act-split',
        group: 'Actions',
        title: 'Toggle Split View',
        badge: '⌘\\',
        icon: <Columns2 className="w-4 h-4 text-white/75" />,
        run: () => api?.executeCommand({ type: 'forward-action', value: 'toggle-split' }),
      },
      {
        id: 'act-sidebar',
        group: 'Actions',
        title: 'Toggle Sidebar',
        badge: '⌘S',
        icon: <PanelLeft className="w-4 h-4 text-white/75" />,
        run: () => api?.executeCommand({ type: 'forward-action', value: 'toggle-sidebar' }),
      },
      {
        id: 'act-reload',
        group: 'Actions',
        title: 'Reload Active Tab',
        badge: '⌘R',
        icon: <RefreshCcw className="w-4 h-4 text-white/75" />,
        run: () => api?.executeCommand({ type: 'forward-action', value: 'reload' }),
      },
      {
        id: 'act-shield',
        group: 'Actions',
        title: 'Toggle Privacy Shield',
        icon: <Shield className="w-4 h-4 text-emerald-300" />,
        run: () => api?.executeCommand({ type: 'forward-action', value: 'toggle-shield' }),
      },
      {
        id: 'act-space-personal',
        group: 'Actions',
        title: 'Switch to Personal Space',
        icon: <Compass className="w-4 h-4 text-indigo-300" />,
        run: () => api?.executeCommand({ type: 'forward-action', value: 'space', spaceId: 'personal' }),
      },
      {
        id: 'act-space-work',
        group: 'Actions',
        title: 'Switch to Work Space',
        icon: <Briefcase className="w-4 h-4 text-amber-300" />,
        run: () => api?.executeCommand({ type: 'forward-action', value: 'space', spaceId: 'work' }),
      },
      {
        id: 'act-space-build',
        group: 'Actions',
        title: 'Switch to Build Space',
        icon: <Code2 className="w-4 h-4 text-emerald-300" />,
        run: () => api?.executeCommand({ type: 'forward-action', value: 'space', spaceId: 'build' }),
      },
      {
        id: 'act-devtools',
        group: 'Actions',
        title: 'Toggle DevTools',
        badge: '⌥⌘I',
        icon: <Terminal className="w-4 h-4 text-white/75" />,
        run: () => api?.executeCommand({ type: 'forward-action', value: 'devtools' }),
      },
    ];

    const matchingActions = q
      ? actions.filter((a) => a.title.toLowerCase().includes(ql))
      : actions.slice(0, 4);

    return [...result, ...matchingActions];
  }, [query, data, engineLabel, webSuggestions]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      window.x64Browser?.closeCommandPalette();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(items.length - 1, i + 1));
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
      <div className="w-full max-h-full flex flex-col rounded-2xl bg-[#181820]/95 backdrop-blur-2xl border border-white/[0.16] shadow-[0_24px_64px_rgba(0,0,0,0.65)] overflow-hidden animate-slide-down">
        {/* Zen-style Search Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08]">
          <Search className="w-5 h-5 text-white/60 flex-shrink-0" strokeWidth={2.2} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Search with ${engineLabel}, type a URL, or run a command…`}
            className="flex-1 bg-transparent text-[15.5px] font-medium text-white placeholder-white/40 outline-none"
            spellCheck={false}
            autoFocus
          />
          <kbd className="px-2 py-0.5 rounded-md bg-white/[0.08] border border-white/[0.10] text-[10.5px] font-mono text-white/50">
            ESC
          </kbd>
        </div>

        {/* Suggestions List */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-2 flex flex-col gap-0.5">
          {items.map((item, idx) => {
            const active = idx === selectedIndex;
            const prevGroup = idx > 0 ? items[idx - 1].group : null;
            return (
              <div key={item.id}>
                {item.group !== prevGroup && (
                  <div className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-white/35">
                    {item.group}
                  </div>
                )}
                <button
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => item.run()}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left transition-colors ${
                    active
                      ? 'bg-white/[0.14] text-white'
                      : 'text-white/75 hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="w-6 h-6 rounded-lg bg-white/[0.07] flex items-center justify-center flex-shrink-0">
                    {item.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-medium truncate">{item.title}</div>
                    {item.subtitle && (
                      <div className="text-[11px] text-white/40 truncate">{item.subtitle}</div>
                    )}
                  </div>
                  {item.badge && (
                    <span className="px-1.5 py-0.5 rounded-md bg-white/[0.08] text-[10px] font-mono text-white/55 capitalize flex-shrink-0">
                      {item.badge}
                    </span>
                  )}
                  {active && !item.badge && (
                    <CornerDownLeft className="w-3.5 h-3.5 text-white/45 flex-shrink-0" />
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Subtle Footer */}
        <div className="px-4 py-2 border-t border-white/[0.07] bg-white/[0.02] flex items-center justify-between text-[10.5px] text-white/35">
          <span>↑↓ Navigate · ↵ Open · Esc Close</span>
          <span>OXPID Command Bar</span>
        </div>
      </div>
    </div>
  );
}
