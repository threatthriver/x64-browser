import { useState, useEffect } from 'react';
import { Search, Sparkles, Plus, X, Play, Pause, RotateCcw } from 'lucide-react';
import { ARC_SPACES, useSettingsStore } from '../stores/useSettingsStore';
import {
  useFavoritesStore,
  getFaviconUrl,
  getFavoriteInitials,
} from '../stores/useFavoritesStore';
import { useHistoryStore } from '../stores/useHistoryStore';

export function NewTab() {
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoaded, setIsLoaded] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [focusRunning, setFocusRunning] = useState(false);
  const [focusSeconds, setFocusSeconds] = useState(25 * 60);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(-1);
  const [showSuggest, setShowSuggest] = useState(false);

  const { settings } = useSettingsStore();
  const { favorites, addFavorite, removeFavorite } = useFavoritesStore();
  const { history } = useHistoryStore();

  const urlParams = new URLSearchParams(window.location.search);
  const engineParam = urlParams.get('engine');
  const activeEngine: 'google' | 'duckduckgo' | 'bing' =
    engineParam === 'google' || engineParam === 'duckduckgo' || engineParam === 'bing'
      ? engineParam
      : settings.searchEngine;
  const spaceParam = urlParams.get('space');
  const activeSpaceId =
    spaceParam === 'personal' || spaceParam === 'work' || spaceParam === 'build'
      ? spaceParam
      : settings.activeSpaceId;

  const activeSpace =
    ARC_SPACES.find((s) => s.id === activeSpaceId) || ARC_SPACES[0];

  useEffect(() => {
    setIsLoaded(true);
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!focusRunning) return;
    const id = window.setInterval(() => {
      setFocusSeconds((s) => {
        if (s <= 1) {
          setFocusRunning(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusRunning]);

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const navigateQuery = (raw: string) => {
    let url = raw.trim();
    if (!url) return;
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      if (url.includes('.') && !url.includes(' ')) {
        url = `https://${url}`;
      } else {
        const encoded = encodeURIComponent(url);
        url =
          activeEngine === 'duckduckgo'
            ? `https://duckduckgo.com/?q=${encoded}`
            : activeEngine === 'bing'
              ? `https://www.bing.com/search?q=${encoded}`
              : `https://www.google.com/search?q=${encoded}`;
      }
    }
    window.location.href = url;
  };

  // Live autocomplete suggestions via JSONP (works inside sandboxed WebContentsView with zero CORS!)
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2 || (q.includes('.') && !q.includes(' '))) {
      setSuggestions([]);
      setSelectedIdx(-1);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const cbName = `__x64sug_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const script = document.createElement('script');
      const cleanup = () => {
        delete (window as unknown as Record<string, unknown>)[cbName];
        script.remove();
      };
      (window as unknown as Record<string, unknown>)[cbName] = (payload: unknown) => {
        if (!cancelled && Array.isArray(payload) && Array.isArray(payload[1])) {
          setSuggestions(payload[1].filter((x): x is string => typeof x === 'string').slice(0, 6));
          setSelectedIdx(-1);
        }
        cleanup();
      };
      script.onerror = cleanup;
      script.src = `https://suggestqueries.google.com/complete/search?client=firefox&q=${encodeURIComponent(q)}&callback=${cbName}`;
      document.head.appendChild(script);
    }, 140);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIdx >= 0 && suggestions[selectedIdx]) {
      navigateQuery(suggestions[selectedIdx]);
    } else {
      navigateQuery(searchQuery);
    }
  };

  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateString = now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });

  // Deduplicated recent sites (up to 4)
  const recentSites = history
    .filter((h) => h.url.startsWith('http'))
    .filter((item, idx, arr) => arr.findIndex((x) => x.url === item.url) === idx)
    .slice(0, 4);

  return (
    <div
      className="flex flex-col items-center justify-start min-h-screen pt-[13vh] px-4 transition-all duration-700 animate-aurora"
      style={{ background: activeSpace.bgGradient }}
    >
      <div
        className={`flex flex-col items-center gap-7 transition-all duration-700 ease-out w-full max-w-[680px] ${
          isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
      >
        <div className="text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 mb-4 rounded-full bg-white/[0.06] border border-white/[0.08] text-[11.5px] text-white/65">
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: activeSpace.dotColor, boxShadow: `0 0 8px ${activeSpace.accent}` }}
            />
            <span>{greeting} · {activeSpace.name}</span>
          </div>
          <div className="text-[64px] font-extralight tracking-[-0.02em] text-white leading-none mb-1.5 tabular-nums">
            {timeString}
          </div>
          <div className="text-[14px] text-white/50 font-normal">
            {dateString}
          </div>
          {/* Built-in 25m Focus Timer pill */}
          <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.06] border border-white/[0.09] text-[12px] text-white/75 tabular-nums">
            <span className="font-mono font-medium">{formatTimer(focusSeconds)}</span>
            <button
              type="button"
              onClick={() => setFocusRunning((r) => !r)}
              className="p-1 rounded-full hover:bg-white/15 text-white/80 hover:text-white transition-colors"
              title={focusRunning ? 'Pause focus timer' : 'Start 25m focus timer'}
            >
              {focusRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            </button>
            {focusSeconds !== 25 * 60 && (
              <button
                type="button"
                onClick={() => {
                  setFocusRunning(false);
                  setFocusSeconds(25 * 60);
                }}
                className="p-1 rounded-full hover:bg-white/15 text-white/55 hover:text-white transition-colors"
                title="Reset timer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSearch} className="w-full max-w-[540px] relative z-30">
          <div className="relative group">
            <div className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center z-10 pointer-events-none">
              <Search className="w-[18px] h-[18px] text-white/40 group-focus-within:text-white/80 transition-colors" strokeWidth={2} />
            </div>
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setShowSuggest(true)}
              onBlur={() => window.setTimeout(() => setShowSuggest(false), 160)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowSuggest(true);
              }}
              onKeyDown={(e) => {
                if (!suggestions.length) return;
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setSelectedIdx((i) => Math.min(suggestions.length - 1, i + 1));
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setSelectedIdx((i) => Math.max(-1, i - 1));
                } else if (e.key === 'Escape') {
                  setShowSuggest(false);
                }
              }}
              placeholder={`Search with ${activeEngine === 'duckduckgo' ? 'DuckDuckGo' : activeEngine === 'bing' ? 'Bing' : 'Google'} or enter URL`}
              className="w-full pl-12 pr-5 py-[14px] rounded-2xl bg-white/[0.08] text-white text-[14.5px] border border-white/[0.09] shadow-xl outline-none placeholder-white/40 transition-all duration-200 focus:bg-white/[0.12] focus:border-white/25 hover:bg-white/[0.10]"
              autoFocus
            />

            {showSuggest && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-[calc(100%+8px)] rounded-2xl bg-[#181822]/95 backdrop-blur-2xl border border-white/[0.14] shadow-[0_20px_50px_rgba(0,0,0,0.55)] p-1.5 flex flex-col gap-0.5 animate-slide-down">
                {suggestions.map((sug, idx) => (
                  <button
                    key={sug}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      navigateQuery(sug);
                    }}
                    onMouseEnter={() => setSelectedIdx(idx)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-[13.5px] transition-colors ${
                      idx === selectedIdx
                        ? 'bg-white/[0.14] text-white'
                        : 'text-white/75 hover:bg-white/[0.08]'
                    }`}
                  >
                    <Search className="w-3.5 h-3.5 text-white/45 flex-shrink-0" />
                    <span className="truncate">{sug}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </form>

        {/* Dynamic Shortcuts Grid */}
        <div className="flex flex-wrap justify-center items-start gap-2.5 mt-1">
          {favorites.map((link, idx) => {
            const icon = getFaviconUrl(link.url);
            return (
              <div
                key={link.id}
                className="relative group animate-spring-in"
                style={{ animationDelay: `${idx * 45}ms` }}
              >
                <a
                  href={link.url}
                  className="flex flex-col items-center gap-2.5 p-2 rounded-2xl transition-all duration-150 hover:bg-white/[0.09] w-[84px]"
                >
                  <div
                    className="w-[58px] h-[58px] rounded-2xl flex items-center justify-center text-[16px] font-bold text-white border border-white/[0.18] shadow-[0_8px_24px_rgba(0,0,0,0.35)] transition-all duration-150 group-hover:scale-105 group-hover:brightness-110"
                    style={{ backgroundColor: link.color || activeSpace.accent }}
                  >
                    {icon ? (
                      <img
                        src={icon}
                        alt={link.name}
                        className="w-7 h-7 rounded-md object-contain brightness-110 saturate-125 drop-shadow"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    ) : (
                      <span>{getFavoriteInitials(link.name, link.url)}</span>
                    )}
                  </div>
                  <span className="text-[11.5px] font-medium text-white/75 group-hover:text-white truncate w-full text-center transition-colors">
                    {link.name}
                  </span>
                </a>
                <button
                  type="button"
                  onClick={() => removeFavorite(link.id)}
                  className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#1a1a22] border border-white/15 text-white/70 hover:text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                  title={`Remove ${link.name}`}
                >
                  <X className="w-2.5 h-2.5" strokeWidth={2.5} />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className="flex flex-col items-center gap-2.5 p-2 rounded-2xl transition-all duration-150 hover:bg-white/[0.09] w-[84px]"
          >
            <div className="w-[58px] h-[58px] rounded-2xl flex items-center justify-center text-white/65 hover:text-white border border-dashed border-white/25 bg-white/[0.06] hover:bg-white/[0.12] transition-all">
              <Plus className="w-6 h-6" strokeWidth={2.2} />
            </div>
            <span className="text-[11.5px] font-medium text-white/60">Add</span>
          </button>
        </div>

        {adding && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newUrl.trim()) return;
              addFavorite(newName, newUrl);
              setNewName('');
              setNewUrl('');
              setAdding(false);
            }}
            className="w-full max-w-[420px] p-3 rounded-2xl bg-white/[0.07] border border-white/[0.12] flex flex-col gap-2"
          >
            <div className="flex gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Shortcut name"
                className="flex-1 px-3 py-2 rounded-xl bg-white/[0.07] text-[12.5px] text-white placeholder-white/40 outline-none focus:ring-1 focus:ring-white/30"
              />
              <input
                type="text"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="example.com"
                className="flex-1 px-3 py-2 rounded-xl bg-white/[0.07] text-[12.5px] text-white placeholder-white/40 outline-none focus:ring-1 focus:ring-white/30"
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setAdding(false)}
                className="px-3 py-1 rounded-lg text-[11.5px] text-white/60 hover:text-white hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1 rounded-lg text-[11.5px] font-medium text-white"
                style={{ backgroundColor: activeSpace.accent }}
              >
                Save Shortcut
              </button>
            </div>
          </form>
        )}

        {/* Recent Activity Chips */}
        {recentSites.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2 mt-1">
            {recentSites.map((item) => (
              <a
                key={item.id}
                href={item.url}
                className="px-3 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.07] text-[11.5px] text-white/60 hover:text-white/95 truncate max-w-[180px] transition-colors"
                title={item.url}
              >
                {item.title || item.url}
              </a>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2 mt-4 text-[12px] text-white/35">
          <Sparkles className="w-3.5 h-3.5" strokeWidth={2} />
          <span>Press</span>
          <kbd className="px-2 py-0.5 bg-white/[0.07] rounded-md text-white/60 font-mono text-[11px] border border-white/[0.08]">
            ⌘T
          </kbd>
          <span>new tab ·</span>
          <kbd className="px-2 py-0.5 bg-white/[0.07] rounded-md text-white/60 font-mono text-[11px] border border-white/[0.08]">
            ⌘L
          </kbd>
          <span>address bar ·</span>
          <kbd className="px-2 py-0.5 bg-white/[0.07] rounded-md text-white/60 font-mono text-[11px] border border-white/[0.08]">
            ⌘F
          </kbd>
          <span>find ·</span>
          <kbd className="px-2 py-0.5 bg-white/[0.07] rounded-md text-white/60 font-mono text-[11px] border border-white/[0.08]">
            ⌘S
          </kbd>
          <span>sidebar</span>
        </div>
      </div>
    </div>
  );
}
