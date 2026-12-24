import { useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Shield,
  Search,
  Sparkles,
  Compass,
  Wrench,
  Code2,
  Globe,
  Star,
} from 'lucide-react';
import { ARC_SPACES, type ArcSpace, useSettingsStore } from '../stores/useSettingsStore';

interface OnboardingProps {
  shieldEnabled: boolean;
  onToggleShield: () => void;
  onComplete: () => void;
}

const STEP_BACKGROUNDS = [
  // Signature 3rd-image pink → periwinkle → electric blue gradient
  'linear-gradient(125deg, #f472b6 0%, #c084fc 32%, #6366f1 68%, #4f46e5 100%)',
  // Dynamic step 2 overrides with selected Space tint
  'linear-gradient(135deg, #ec4899 0%, #8b5cf6 50%, #3b82f6 100%)',
  // Step 3 calm blue-violet
  'linear-gradient(135deg, #6366f1 0%, #8b5cf6 45%, #ec4899 100%)',
  // Step 4 crisp indigo-magenta finish
  'linear-gradient(125deg, #4f46e5 0%, #7c3aed 48%, #f472b6 100%)',
];

const SPACE_ICONS: Record<ArcSpace['id'], typeof Compass> = {
  personal: Compass,
  work: Wrench,
  build: Code2,
};

export function Onboarding({ shieldEnabled, onToggleShield, onComplete }: OnboardingProps) {
  const [step, setStep] = useState(0);
  const { settings, updateSettings } = useSettingsStore();

  const selectedSpace =
    ARC_SPACES.find((s) => s.id === settings.activeSpaceId) || ARC_SPACES[0];

  const bgGradient =
    step === 1
      ? `linear-gradient(130deg, ${selectedSpace.accent} 0%, #c084fc 52%, #f472b6 100%)`
      : STEP_BACKGROUNDS[step];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="OXPID Browser Welcome Tour"
      className="fixed inset-0 z-50 flex flex-col overflow-hidden select-none text-white transition-all duration-700 animate-aurora"
      style={{ background: bgGradient }}
    >
      {/* Top draggable region leaving space for macOS traffic lights */}
      <div
        className="h-[46px] flex items-center justify-end px-5 flex-shrink-0"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        <button
          type="button"
          onClick={onComplete}
          aria-label="Skip welcome tour"
          className="px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 text-[11.5px] font-medium text-white/90 transition-colors"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          Skip
        </button>
      </div>

      {/* Main Content Stage */}
      <div className="flex-1 flex items-center justify-center px-10 pb-8">
        {/* STEP 0: Exact 3rd-image inspired Hero Welcome */}
        {step === 0 && (
          <div className="w-full max-w-[1040px] flex items-center justify-between gap-10 animate-spring-in">
            {/* Left Collage: Layered translucent Space cards + Glossy Squircle Emblem */}
            <div className="relative w-[430px] h-[360px] flex-shrink-0 hidden md:block">
              {/* Back-right Space Card */}
              <div className="absolute right-2 top-16 w-[180px] rounded-2xl bg-[#6d3b5e]/55 backdrop-blur-md border border-white/15 p-3 shadow-2xl">
                <div className="text-[11px] font-semibold text-white/80 mb-2">Build Space</div>
                <div className="space-y-1.5 text-[11px] text-white/65">
                  <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-emerald-400" /> GitHub Repo</div>
                  <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-cyan-400" /> Localhost Dev</div>
                  <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-amber-400" /> API Docs</div>
                </div>
              </div>

              {/* Back-middle Work Card */}
              <div className="absolute left-28 top-2 w-[195px] rounded-2xl bg-[#4f46e5]/75 backdrop-blur-md border border-white/20 p-3 shadow-2xl">
                <div className="flex items-center justify-between text-[11px] font-semibold text-white/90 mb-2">
                  <span>Work</span>
                  <span className="w-2 h-2 rounded-full bg-white/60" />
                </div>
                <div className="space-y-1.5 text-[11px] text-white/75">
                  <div className="px-2 py-1 rounded-lg bg-white/15">Design System</div>
                  <div className="px-2 py-1 rounded-lg bg-white/10">Product Roadmap</div>
                  <div className="px-2 py-1 rounded-lg bg-white/10">Team Notes</div>
                </div>
              </div>

              {/* Front-left Mini Sidebar Card */}
              <div className="absolute left-0 top-14 w-[210px] rounded-2xl bg-[#3d2c68]/75 backdrop-blur-xl border border-white/20 p-3 shadow-2xl">
                <div className="flex items-center gap-1.5 mb-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-white/30" />
                  <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                  <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                </div>
                <div className="px-2.5 py-1.5 rounded-lg bg-white/15 text-[11px] text-white/85 mb-2.5 truncate">
                  oxpid.dev
                </div>
                <div className="grid grid-cols-3 gap-1.5 mb-2.5">
                  <div className="h-9 rounded-lg bg-white/15 flex items-center justify-center"><Globe className="w-4 h-4 text-white/90" /></div>
                  <div className="h-9 rounded-lg bg-white/15 flex items-center justify-center"><Star className="w-4 h-4 text-amber-300" /></div>
                  <div className="h-9 rounded-lg bg-white/15 flex items-center justify-center"><Shield className="w-4 h-4 text-emerald-300" /></div>
                </div>
                <div className="space-y-1 text-[10.5px] text-white/65">
                  <div className="px-2 py-1 rounded-md bg-white/20 text-white font-medium">New Tab</div>
                  <div className="px-2 py-1">Pinned Docs</div>
                </div>
              </div>

              {/* Signature Glossy Squircle Emblem */}
              <div className="absolute left-[102px] bottom-2 w-[216px] h-[216px] rounded-[52px] bg-white/75 backdrop-blur-2xl border border-white/70 shadow-[0_30px_80px_rgba(30,15,65,0.40)] flex items-center justify-center">
                <svg viewBox="0 0 120 120" className="w-[146px] h-[146px] drop-shadow-[0_10px_22px_rgba(79,70,229,0.35)]">
                  <defs>
                    <linearGradient id="x64StrokeA" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#1e3a8a" />
                      <stop offset="100%" stopColor="#4f46e5" />
                    </linearGradient>
                    <linearGradient id="x64StrokeB" x1="0%" y1="100%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#f43f5e" />
                      <stop offset="100%" stopColor="#fb7185" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M28 92 C40 42, 70 28, 92 28"
                    stroke="url(#x64StrokeA)"
                    strokeWidth="18"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d="M28 28 C52 54, 72 74, 92 92"
                    stroke="url(#x64StrokeB)"
                    strokeWidth="18"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <circle cx="60" cy="60" r="7" fill="#ffffff" />
                </svg>
              </div>
            </div>

            {/* Right Framed Hero Panel */}
            <div className="flex-1 h-[360px] rounded-[26px] bg-gradient-to-br from-[#5b7cff]/70 via-[#6d63f6]/65 to-[#5e2ca5]/70 backdrop-blur-xl border border-white/25 shadow-[0_24px_70px_rgba(25,15,60,0.32)] flex flex-col items-center justify-center text-center px-10">
              <h1 className="text-[48px] leading-[1.06] font-bold tracking-[-0.03em] text-white drop-shadow-sm mb-3">
                Meet the<br />internet again.
              </h1>
              <p className="text-[14.5px] text-white/80 max-w-[320px] mb-7">
                Spaces, Split View, Glance preview, and a built-in Privacy Shield — all crafted for focus.
              </p>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-12 h-10 rounded-xl bg-white/20 hover:bg-white/30 border border-white/30 flex items-center justify-center transition-all hover:scale-105 active:scale-95 shadow-lg"
                aria-label="Next"
              >
                <ArrowRight className="w-5 h-5 text-white" strokeWidth={2.4} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 1: Choose Space Theme */}
        {step === 1 && (
          <div className="w-full max-w-[680px] rounded-[28px] bg-white/15 backdrop-blur-2xl border border-white/25 p-10 shadow-2xl text-center animate-spring-in">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-[11px] font-semibold mb-4">
              <Sparkles className="w-3.5 h-3.5" /> Step 1 of 3
            </div>
            <h2 className="text-[32px] font-bold tracking-tight mb-2">Pick your starting Space</h2>
            <p className="text-[14px] text-white/80 mb-8">
              Each Space keeps its own isolated tabs, cookies, and pastel mood.
            </p>
            <div className="grid grid-cols-3 gap-4 mb-8">
              {ARC_SPACES.map((s) => {
                const Icon = SPACE_ICONS[s.id];
                const active = settings.activeSpaceId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => updateSettings({ activeSpaceId: s.id })}
                    className={`p-5 rounded-2xl border text-left transition-all ${
                      active
                        ? 'bg-white text-[#1f1e2e] border-white shadow-xl scale-[1.03]'
                        : 'bg-white/12 hover:bg-white/20 text-white border-white/20'
                    }`}
                  >
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center mb-3"
                      style={{ background: active ? s.bgGradient : 'rgba(255,255,255,0.18)' }}
                    >
                      <Icon className="w-5 h-5" style={active ? { color: s.accent } : undefined} />
                    </div>
                    <div className="font-semibold text-[15px] flex items-center justify-between">
                      {s.name}
                      {active && <Check className="w-4 h-4" style={{ color: s.accent }} />}
                    </div>
                    <div className={`text-[11.5px] mt-0.5 ${active ? 'text-[#6c697f]' : 'text-white/70'}`}>
                      Isolated session
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => setStep(0)} className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-[13px] font-medium flex items-center gap-1.5">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button type="button" onClick={() => setStep(2)} className="px-6 py-2.5 rounded-xl bg-white text-[#1f1e2e] text-[13.5px] font-semibold flex items-center gap-1.5 shadow-lg hover:scale-[1.02] transition-transform">
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: Default Search Engine */}
        {step === 2 && (
          <div className="w-full max-w-[680px] rounded-[28px] bg-white/15 backdrop-blur-2xl border border-white/25 p-10 shadow-2xl text-center animate-spring-in">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-[11px] font-semibold mb-4">
              <Search className="w-3.5 h-3.5" /> Step 2 of 3
            </div>
            <h2 className="text-[32px] font-bold tracking-tight mb-2">Choose your search engine</h2>
            <p className="text-[14px] text-white/80 mb-8">
              Powers New Tab autocomplete and the floating Command Bar (⌘K).
            </p>
            <div className="grid grid-cols-3 gap-4 mb-8">
              {([
                { id: 'duckduckgo', name: 'DuckDuckGo', desc: 'Private, zero tracking' },
                { id: 'google', name: 'Google', desc: 'Classic web results' },
                { id: 'bing', name: 'Bing', desc: 'Microsoft search' },
              ] as const).map((engine) => {
                const active = settings.searchEngine === engine.id;
                return (
                  <button
                    key={engine.id}
                    type="button"
                    onClick={() => {
                      updateSettings({ searchEngine: engine.id });
                      window.x64Browser?.setSearchEngine(engine.id);
                    }}
                    className={`p-5 rounded-2xl border text-left transition-all ${
                      active
                        ? 'bg-white text-[#1f1e2e] border-white shadow-xl scale-[1.03]'
                        : 'bg-white/12 hover:bg-white/20 text-white border-white/20'
                    }`}
                  >
                    <div className="font-semibold text-[15px] flex items-center justify-between mb-1">
                      {engine.name}
                      {active && <Check className="w-4 h-4 text-indigo-600" />}
                    </div>
                    <div className={`text-[11.5px] ${active ? 'text-[#6c697f]' : 'text-white/70'}`}>
                      {engine.desc}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => setStep(1)} className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-[13px] font-medium flex items-center gap-1.5">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button type="button" onClick={() => setStep(3)} className="px-6 py-2.5 rounded-xl bg-white text-[#1f1e2e] text-[13.5px] font-semibold flex items-center gap-1.5 shadow-lg hover:scale-[1.02] transition-transform">
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Privacy Shield & Launch */}
        {step === 3 && (
          <div className="w-full max-w-[680px] rounded-[28px] bg-white/15 backdrop-blur-2xl border border-white/25 p-10 shadow-2xl text-center animate-spring-in">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-[11px] font-semibold mb-4">
              <Shield className="w-3.5 h-3.5" /> Step 3 of 3
            </div>
            <h2 className="text-[32px] font-bold tracking-tight mb-2">Privacy & Shortcuts</h2>
            <p className="text-[14px] text-white/80 mb-6">
              You're ready to browse faster with zero clutter.
            </p>

            <button
              type="button"
              onClick={onToggleShield}
              aria-label={`Privacy Shield is ${shieldEnabled ? 'on' : 'off'}. Click to toggle`}
              aria-pressed={shieldEnabled}
              className="w-full max-w-[420px] mx-auto mb-6 p-4 rounded-2xl bg-white/18 hover:bg-white/24 border border-white/25 flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-3 text-left">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${shieldEnabled ? 'bg-emerald-400/30' : 'bg-white/15'}`}>
                  <Shield className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="font-semibold text-[14px]">Privacy Shield</div>
                  <div className="text-[11.5px] text-white/75">Block common ads & trackers automatically</div>
                </div>
              </div>
              <span className={`px-3 py-1 rounded-full text-[11.5px] font-semibold ${shieldEnabled ? 'bg-emerald-400 text-[#0c2618]' : 'bg-white/20 text-white'}`}>
                {shieldEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            <div className="flex flex-wrap justify-center gap-2 mb-8 text-[11.5px] text-white/85">
              <span className="px-3 py-1.5 rounded-full bg-white/15"><kbd className="font-mono font-semibold">⌘K</kbd> Command Bar</span>
              <span className="px-3 py-1.5 rounded-full bg-white/15"><kbd className="font-mono font-semibold">⌘\</kbd> Split View</span>
              <span className="px-3 py-1.5 rounded-full bg-white/15"><kbd className="font-mono font-semibold">⌘S</kbd> Sidebar</span>
              <span className="px-3 py-1.5 rounded-full bg-white/15"><kbd className="font-mono font-semibold">⌘F</kbd> Find</span>
            </div>

            <div className="flex items-center justify-between">
              <button type="button" onClick={() => setStep(2)} className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-[13px] font-medium flex items-center gap-1.5">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button type="button" onClick={onComplete} className="px-7 py-3 rounded-xl bg-white text-[#1f1e2e] text-[14px] font-bold flex items-center gap-2 shadow-xl hover:scale-[1.03] active:scale-[0.98] transition-transform">
                Start Browsing <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Step Progress Dots */}
      <div className="h-[44px] flex items-center justify-center gap-2 flex-shrink-0">
        {[0, 1, 2, 3].map((i) => (
          <button
            key={i}
            type="button"
            onClick={() => setStep(i)}
            className={`h-2 rounded-full transition-all duration-300 ${
              i === step ? 'w-7 bg-white' : 'w-2 bg-white/40 hover:bg-white/70'
            }`}
            aria-label={`Step ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}
