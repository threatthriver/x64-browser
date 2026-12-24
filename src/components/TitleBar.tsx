import { Minus, Square, X, Copy, Globe } from 'lucide-react';
import { useState, useEffect } from 'react';

export function TitleBar({ title = 'OXPID Browser' }: { title?: string }) {
  const [isMaximized, setIsMaximized] = useState(false);
  const isMac = window.x64Browser?.platform === 'darwin' || navigator.userAgent.includes('Mac');

  useEffect(() => {
    const api = window.x64Browser;
    if (!api) return;

    api.isMaximized().then(setIsMaximized).catch(() => {});

    const offMax = api.on('window-maximized', () => setIsMaximized(true));
    const offUnmax = api.on('window-unmaximized', () => setIsMaximized(false));

    return () => {
      offMax();
      offUnmax();
    };
  }, []);

  const handleMinimize = () => window.x64Browser?.minimizeWindow();
  const handleMaximize = () => {
    window.x64Browser?.maximizeWindow();
    setIsMaximized((v) => !v);
  };
  const handleClose = () => window.x64Browser?.closeWindow();

  return (
    <div
      className="relative h-[40px] bg-[var(--color-browser-bg)] flex items-center justify-between px-3 select-none border-b border-[var(--color-browser-border)]"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      {isMac ? (
        <div className="w-[72px]" />
      ) : (
        <div
          className="flex items-center gap-2"
          onMouseDown={(e) => e.stopPropagation()}
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleClose}
              className="w-[14px] h-[14px] rounded-full bg-[#ff5f57] hover:bg-[#ff3b30] transition-colors flex items-center justify-center group"
              aria-label="Close"
            >
              <X className="w-[8px] h-[8px] text-[#4d0000] opacity-0 group-hover:opacity-100 transition-opacity" strokeWidth={3} />
            </button>
            <button
              onClick={handleMinimize}
              className="w-[14px] h-[14px] rounded-full bg-[#febd2e] hover:bg-[#ffa500] transition-colors flex items-center justify-center group"
              aria-label="Minimize"
            >
              <Minus className="w-[8px] h-[8px] text-[#995700] opacity-0 group-hover:opacity-100 transition-opacity" strokeWidth={3} />
            </button>
            <button
              onClick={handleMaximize}
              className="w-[14px] h-[14px] rounded-full bg-[#27c93f] hover:bg-[#1db954] transition-colors flex items-center justify-center group"
              aria-label="Maximize"
            >
              {isMaximized ? (
                <Copy className="w-[7px] h-[7px] text-[#006500] opacity-0 group-hover:opacity-100 transition-opacity" strokeWidth={3} />
              ) : (
                <Square className="w-[7px] h-[7px] text-[#006500] opacity-0 group-hover:opacity-100 transition-opacity" strokeWidth={3} />
              )}
            </button>
          </div>
        </div>
      )}

      <div
        className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1.5"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <Globe className="w-3.5 h-3.5 text-[var(--color-browser-text-tertiary)]" strokeWidth={2} />
        <span className="text-[11px] text-[var(--color-browser-text-tertiary)] font-medium tracking-tight truncate max-w-[360px]">
          {title}
        </span>
      </div>

      <div className="w-[72px]" />
    </div>
  );
}
