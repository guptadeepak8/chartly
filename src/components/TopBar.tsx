import React, { useState, useRef, useEffect } from 'react';
import {
  Plus,
  Settings,
  Maximize2,
  Minimize2,
  X,
  Minus,
  Square,
  Copy,
  Monitor,
  RotateCcw,
  ChevronDown,
  Search,
  Sun,
  Moon,
} from 'lucide-react';
import { Asset, AssetCategory, TickerSnapshot } from '../types/trading';
import { WindowState } from '../types/electron';
import {
  formatCompactVolume,
  formatCurrency,
  formatPrice,
  ThemeTokens,
} from '../data/assets';

interface TopBarProps {
  assets: Asset[];
  pinnedAssetIds: string[];
  activeAssetId: string;
  onSelectAsset: (assetId: string) => void;
  onTogglePinAsset: (assetId: string) => void;
  tickers: Record<string, TickerSnapshot>;
  balance: number;
  balanceFlash: 'win' | 'loss' | null;
  onQuickTopUp: () => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  windowState: WindowState;
  isElectron: boolean;
  onToggleFullScreen: () => void;
  onToggleKiosk: () => void;
  theme: ThemeTokens;
}

export const TopBar: React.FC<TopBarProps> = React.memo(function TopBar({
  assets,
  pinnedAssetIds,
  activeAssetId,
  onSelectAsset,
  onTogglePinAsset,
  tickers,
  balance,
  balanceFlash,
  onQuickTopUp,
  onToggleTheme,
  onOpenSettings,
  windowState,
  isElectron,
  onToggleFullScreen,
  onToggleKiosk,
  theme,
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<AssetCategory | 'All'>('All');
  const pickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    if (pickerOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [pickerOpen]);

  const pinnedAssets = assets.filter((a) => pinnedAssetIds.includes(a.id));
  const filteredAssets = assets.filter((a) => {
    const matchCat = categoryFilter === 'All' || a.category === categoryFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchQuery =
      !q ||
      a.symbol.toLowerCase().includes(q) ||
      a.displayName.toLowerCase().includes(q) ||
      a.baseSymbol.toLowerCase().includes(q);
    return matchCat && matchQuery;
  });

  const isDark = theme.isDark;

  return (
    <header
      className="h-12 shrink-0 flex items-center justify-between px-3 border-b select-none z-40"
      style={{
        backgroundColor: theme.surface,
        borderColor: theme.border,
        color: theme.textPrimary,
        WebkitAppRegion: 'drag',
      } as React.CSSProperties}
    >
      {/* Left: Brand + Clean Asset Tabs */}
      <div
        className="flex items-center gap-2 min-w-0 flex-1 h-full"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <div
          className="flex items-center gap-2 pr-3 mr-0.5 border-r shrink-0"
          style={{ borderColor: theme.border }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M7 4v3m0 10v3" stroke={theme.upColor} strokeWidth="2.2" strokeLinecap="round" />
            <rect x="4.5" y="7" width="5" height="10" rx="1" fill={theme.upColor} />
            <path d="M17 3v4m0 8v5" stroke={theme.accent} strokeWidth="2.2" strokeLinecap="round" />
            <rect x="14.5" y="7" width="5" height="8" rx="1" fill={theme.accent} />
          </svg>
          <span className="hidden sm:inline text-[13px] font-bold tracking-tight">Chartly</span>
        </div>

        {/* Asset Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar h-full py-1.5">
          {pinnedAssets.map((asset) => {
            const isActive = asset.id === activeAssetId;
            const ticker = tickers[asset.id];
            const price = ticker?.price ?? 0;
            const chg = ticker?.changePct24h ?? 0;
            const isPositive = chg >= 0;

            return (
              <div
                key={asset.id}
                onClick={() => onSelectAsset(asset.id)}
                className="group relative flex items-center gap-2 px-2.5 h-full rounded-md cursor-pointer shrink-0"
                style={{
                  backgroundColor: isActive ? theme.surfaceSubtle : 'transparent',
                  color: isActive ? theme.textPrimary : theme.textSecondary,
                }}
              >
                {isActive && (
                  <span
                    className="absolute bottom-0 left-2 right-2 h-[2px]"
                    style={{ backgroundColor: theme.accent }}
                  />
                )}

                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: asset.badgeColor }}
                />

                <div className="flex flex-col leading-none">
                  <span className="text-[11.5px] font-semibold tracking-tight">
                    {asset.baseSymbol}
                    <span style={{ color: theme.textMuted }} className="font-normal">
                      /USDT
                    </span>
                  </span>
                  <div className="flex items-center gap-1.5 text-[10px] font-mono tabular-nums mt-0.5">
                    <span>{formatPrice(price, asset.decimals)}</span>
                    <span style={{ color: isPositive ? theme.upColor : theme.downColor }}>
                      {isPositive ? '+' : ''}
                      {chg.toFixed(2)}%
                    </span>
                  </div>
                </div>

                {pinnedAssets.length > 1 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onTogglePinAsset(asset.id);
                    }}
                    title="Close"
                    className="p-0.5 rounded opacity-0 group-hover:opacity-100 cursor-pointer"
                    style={{ color: theme.textMuted }}
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Add Market */}
        <div className="relative shrink-0" ref={pickerRef}>
          <button
            onClick={() => setPickerOpen((v) => !v)}
            title="Markets"
            className="flex items-center gap-0.5 px-2 py-1.5 rounded-md text-xs cursor-pointer"
            style={{
              backgroundColor: pickerOpen ? theme.surfaceSubtle : 'transparent',
              color: theme.textSecondary,
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <ChevronDown className="w-3 h-3 opacity-70" />
          </button>

          {pickerOpen && (
            <div
              className="absolute left-0 top-10 w-[320px] rounded-lg border shadow-xl p-2 z-50"
              style={{
                backgroundColor: theme.surface,
                borderColor: theme.border,
                color: theme.textPrimary,
              }}
            >
              <div
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-md border mb-2"
                style={{ backgroundColor: theme.surfaceSubtle, borderColor: theme.border }}
              >
                <Search className="w-3.5 h-3.5" style={{ color: theme.textMuted }} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search pairs..."
                  className="bg-transparent text-xs outline-none w-full"
                  style={{ color: theme.textPrimary }}
                  autoFocus
                />
              </div>

              <div className="flex items-center gap-1 mb-2">
                {(['All', 'Layer 1', 'DeFi', 'Payments', 'Meme'] as const).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCategoryFilter(cat)}
                    className="px-2 py-1 rounded text-[10px] font-medium cursor-pointer"
                    style={{
                      backgroundColor: categoryFilter === cat ? theme.accent : 'transparent',
                      color: categoryFilter === cat ? '#FFFFFF' : theme.textSecondary,
                    }}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="max-h-72 overflow-y-auto space-y-0.5">
                {filteredAssets.map((asset) => {
                  const ticker = tickers[asset.id];
                  const price = ticker?.price ?? 0;
                  const chg = ticker?.changePct24h ?? 0;
                  const vol = ticker?.volume24h ?? 0;
                  const isPinned = pinnedAssetIds.includes(asset.id);
                  return (
                    <button
                      key={asset.id}
                      onClick={() => {
                        if (!isPinned) onTogglePinAsset(asset.id);
                        onSelectAsset(asset.id);
                        setPickerOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-md text-left cursor-pointer"
                      style={{
                        backgroundColor:
                          asset.id === activeAssetId ? theme.surfaceSubtle : 'transparent',
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: asset.badgeColor }}
                        />
                        <div>
                          <div className="text-xs font-semibold">{asset.symbol}</div>
                          <div
                            className="text-[10px] font-mono"
                            style={{ color: theme.textMuted }}
                          >
                            {asset.displayName} · {formatCompactVolume(vol)}
                          </div>
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-xs font-semibold">
                          {formatPrice(price, asset.decimals)}
                        </div>
                        <div
                          className="text-[10px] font-medium"
                          style={{ color: chg >= 0 ? theme.upColor : theme.downColor }}
                        >
                          {chg >= 0 ? '+' : ''}
                          {chg.toFixed(2)}%
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right: Clean Balance + Theme Toggle + Controls */}
      <div
        className="flex items-center gap-1.5 shrink-0 ml-2"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        {/* Balance */}
        <div
          className="flex items-center gap-2 pl-2.5 pr-1.5 py-1 rounded-md border"
          style={{
            backgroundColor:
              balanceFlash === 'win'
                ? isDark
                  ? 'rgba(14, 203, 129, 0.14)'
                  : 'rgba(5, 150, 105, 0.1)'
                : balanceFlash === 'loss'
                ? isDark
                  ? 'rgba(246, 70, 93, 0.14)'
                  : 'rgba(225, 29, 72, 0.1)'
                : theme.surfaceSubtle,
            borderColor:
              balanceFlash === 'win'
                ? theme.upColor
                : balanceFlash === 'loss'
                ? theme.downColor
                : theme.border,
          }}
        >
          <span className="text-[13px] font-bold font-mono tabular-nums">
            {formatCurrency(balance)}
          </span>
          <button
            onClick={onQuickTopUp}
            title="Reset balance"
            className="p-1 rounded cursor-pointer"
            style={{ color: theme.textSecondary }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Light / Dark Toggle */}
        <button
          onClick={onToggleTheme}
          title={isDark ? 'Switch to Light theme' : 'Switch to Dark theme'}
          className="p-1.5 rounded-md cursor-pointer"
          style={{ color: theme.textSecondary }}
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Fullscreen */}
        <button
          onClick={onToggleFullScreen}
          title="Full-Screen (F11)"
          className="p-1.5 rounded-md cursor-pointer"
          style={{
            color: windowState.isFullScreen ? theme.accent : theme.textSecondary,
          }}
        >
          {windowState.isFullScreen ? (
            <Minimize2 className="w-4 h-4" />
          ) : (
            <Maximize2 className="w-4 h-4" />
          )}
        </button>

        {/* Kiosk (Electron) */}
        {isElectron && (
          <button
            onClick={onToggleKiosk}
            title="Kiosk Mode (Ctrl+Shift+K)"
            className="hidden md:flex items-center p-1.5 rounded-md cursor-pointer"
            style={{
              color: windowState.isKiosk ? '#D97706' : theme.textSecondary,
            }}
          >
            <Monitor className="w-4 h-4" />
          </button>
        )}

        {/* Settings */}
        <button
          onClick={onOpenSettings}
          title="Settings (,)"
          className="p-1.5 rounded-md cursor-pointer"
          style={{ color: theme.textSecondary }}
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* Electron Window Controls */}
        {isElectron && !windowState.isKiosk && (
          <div
            className="flex items-center gap-0.5 pl-1.5 ml-1 border-l"
            style={{ borderColor: theme.border }}
          >
            <button
              onClick={() => window.electronAPI?.minimize()}
              className="p-1.5 rounded cursor-pointer"
              style={{ color: theme.textSecondary }}
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => window.electronAPI?.toggleMaximize()}
              className="p-1.5 rounded cursor-pointer"
              style={{ color: theme.textSecondary }}
            >
              {windowState.isMaximized ? (
                <Copy className="w-3 h-3" />
              ) : (
                <Square className="w-3 h-3" />
              )}
            </button>
            <button
              onClick={() => window.electronAPI?.close()}
              className="p-1.5 rounded hover:bg-rose-600 hover:text-white cursor-pointer"
              style={{ color: theme.textSecondary }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
});
