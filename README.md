<div align="center">

# OXPID Browser

**An Arc & Zen–inspired, privacy-first desktop browser built with Electron, React 19, TypeScript, and Tailwind v4.**

![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-111827?style=for-the-badge)
![Electron](https://img.shields.io/badge/Electron-34-47848F?style=for-the-badge&logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)

[Features](#-features) • [Keyboard Shortcuts](#-keyboard-shortcuts) • [Quick Start](#-quick-start) • [Architecture](#-architecture) • [Security & Performance](#-security--performance)

</div>

---

## ✨ Highlights

OXPID Browser combines the calm, pastel frosted **Arc Browser** aesthetic with **Zen Browser's** multitasking workflows — running on Chromium for full modern web compatibility.

### 🌈 Design & Onboarding
- **Soft Pastel Frosted Spaces** — Switch effortlessly between **Personal** (lavender), **Work** (peach), and **Build** (sage) with matching framed rounded viewports (`WebContentsView`).
- **Dynamic 4-Step Onboarding (*"Meet the internet again."*)** — Interactive welcome flow with live Space theme switching, search engine picker, Privacy Shield toggle, and quick shortcut tour. Replay anytime from **Menu → Welcome Tour…**.
- **Floating `+` Action Card** — Arc-style white popover right inside the sidebar for quick access to Spaces, Favorites, Split View, Privacy Shield, Command Bar, and New Tabs.
- **Calm New Tab Page** — Live clock, greeting, built-in **25-minute Focus Timer**, live autocomplete search suggestions, recent activity chips, and clean floating high-res (`128px`) icon shortcuts.

### 🚀 Productivity & Multitasking
- **True Isolated Workspaces** — Each Space runs in its own Chromium session partition (`persist:space-personal`, `persist:space-work`, `persist:space-build`), keeping cookies, logins, and storage completely separated.
- **Split View (`⌘\`)** — View two tabs side-by-side inside one framed window with rounded panes and one-click pane swapping.
- **Glance Preview (Link Peek)** — Right-click any link → **Glance Preview (Peek)** to open it in a floating window without leaving your current tab (`Esc` to close).
- **Floating Command Bar (`⌘K` / `⌘L`)** — Transparent, always-on-top glass popup that floats over any webpage to search the web with live autocomplete, switch open tabs across Spaces, jump to bookmarks/history, or run browser actions.
- **Pinned Tabs & Dynamic Favorites** — Pin tabs to the top of any Space and manage persisted Favorites shared across the sidebar and New Tab page.
- **In-Page Find Bar (`⌘F`)** — Lives cleanly inside the sidebar with match counts, prev/next navigation, and zero occlusion behind webpages.
- **Audio Mute & Downloads Toast** — Mute/unmute audible tabs right from the sidebar and track active downloads with progress bars and **Reveal in Finder**.

### 🛡️ Privacy & Browser Controls
- **Built-in Privacy Shield** — Blocks common ad, analytics, and telemetry domains via `webRequest.onBeforeRequest` across every Space partition, with a live blocked-request counter.
- **Full Native Right-Click Menu** — Supports **Save Image As…**, **Copy Image**, **Copy Image Address**, media saving, Undo/Redo/Cut/Copy/Paste, **Save Page As…**, **Print…**, **View Page Source**, and **Inspect Element**.
- **Search Engine Sync** — Choose between **DuckDuckGo**, **Google**, or **Bing** with live sync across the Command Bar and all isolated New Tab views.
- **Custom Dark Error Pages** — Clean retry screen when pages fail to load.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `⌘T` | New tab |
| `⇧⌘T` | Reopen closed tab |
| `⌘W` | Close active tab |
| `⌘L` / `⌘K` | Open floating Command Bar / URL bar |
| `⌘S` | Toggle sidebar |
| `⌘\` | Toggle Split View |
| `⌘F` | Find in page |
| `⌘D` | Bookmark / unbookmark active page |
| `⌘R` / `Esc` | Reload / stop loading |
| `⌘1`–`⌘9` | Jump to tab in current Space |
| `⌃Tab` / `⇧⌃Tab` | Cycle tabs in current Space |
| `⌘+` / `⌘-` / `⌘0` | Zoom in / out / reset (100%) |
| `⌥⌘I` / `F12` | Toggle DevTools |

*(On Windows/Linux, use `Ctrl` in place of `⌘`.)*

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** 18+ (20+ recommended)
- **npm**

### Run Locally
```bash
git clone https://github.com/threatthriver/x64-browser.git
cd x64-browser
npm install
npm run electron:dev
```

### Build & Typecheck
```bash
npm run typecheck      # tsc --noEmit
npm run build          # Vite production bundle -> dist/
npm run electron:build # Package macOS / Windows / Linux installers -> release/
```

---

## 🏗️ Architecture

```text
x64-browser/
├── electron/
│   ├── main.cjs          # Electron main process, WebContentsView manager, Spaces, Split View, Glance, Privacy Shield
│   └── preload.cjs       # Secure contextBridge API (window.x64Browser)
├── src/
│   ├── App.tsx           # Browser shell, shortcuts, IPC state sync, routing (?newtab / ?command)
│   ├── components/
│   │   ├── ArcSidebar.tsx      # Pastel frosted sidebar, tabs, favorites, find bar, floating '+' card
│   │   ├── CommandPalette.tsx  # Floating always-on-top glass Command Bar (⌘K / ⌘L)
│   │   ├── NewTab.tsx          # New Tab dashboard with live suggestions & Focus Timer
│   │   └── Onboarding.tsx      # Dynamic 4-step welcome experience
│   ├── stores/
│   │   ├── useTabStore.ts       # Space-scoped tabs, pinning, closed-tab stack, audio state
│   │   ├── useFavoritesStore.ts # Dynamic persisted favorites & 128px favicon helpers
│   │   ├── useSettingsStore.ts  # Persisted Space theme, search engine, onboarding state
│   │   ├── useBookmarkStore.ts  # Persisted bookmarks
│   │   └── useHistoryStore.ts   # Persisted browsing history
│   └── index.css         # Tailwind v4 theme tokens & smooth UI animations
├── package.json
└── vite.config.ts
```

---

## ⚡ Security & Performance

- **Strict Renderer Isolation:** `nodeIntegration: false`, `contextIsolation: true`, and `sandbox: true` on both the main chrome window and every webpage `WebContentsView`, communicating exclusively through a whitelisted `contextBridge`.
- **Engine Tuning:** Enables `enable-gpu-rasterization`, `enable-zero-copy`, and `ignore-gpu-blocklist`; disables unused Chromium background features (`TranslateUI`, `MediaRouter`, `AutofillServerCommunication`, `OptimizationHints`).
- **Chunk-Split Production Build:** Splits `react-vendor` (`react`, `react-dom`, `zustand`) and `icons` (`lucide-react`) from app code with `esbuild` minification, `esnext` target, and `cssCodeSplit`.
- **Lightweight Tabs:** Enables `backgroundThrottling: true`, `spellcheck: false`, and `v8CacheOptions: 'bypassHeatCheck'` for fast repeat loads.
- **Cached Privacy Shield:** Bounded hostname lookup cache (`Map`) + `300ms` coalesced IPC updates keep ad-heavy pages responsive.
- **Live Metrics:** Inspect open tabs, active partitions, processes, blocked trackers, and total working-set RAM via **Menu → Engine & Memory Info…**.

---

## 📄 License

Released under the [MIT License](LICENSE).
