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
  customPayoutPct: number | null;
  onQuickTopUp: () => void;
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
  customPayoutPct,
  onQuickTopUp,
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

  const getPayout = (asset: Asset) => customPayoutPct ?? asset.payoutPct;

  return (
    <header
      className="h-12 shrink-0 flex items-center justify-between px-3 border-b select-none z-40"
      style={{
        backgroundColor: theme.surface,
        borderColor: theme.border,
        WebkitAppRegion: 'drag',
      } as React.CSSProperties}
    >
      {/* Left: Brand Emblem + Clean Asset Tabs */}
      <div
        className="flex items-center gap-2 min-w-0 flex-1 h-full"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        {/* Minimal Brand Mark */}
        <div className="flex items-center gap-2 pr-3 mr-0.5 border-r border-white/[0.07] shrink-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-500/20 via-blue-500/15 to-transparent border border-white/10 flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M7 4v3m0 10v3" stroke="#00D084" strokeWidth="2.2" strokeLinecap="round" />
              <rect x="4.5" y="7" width="5" height="10" rx="1.2" fill="#00D084" />
              <path d="M17 3v4m0 8v5" stroke="#3B82F6" strokeWidth="2.2" strokeLinecap="round" />
              <rect x="14.5" y="7" width="5" height="8" rx="1.2" fill="#3B82F6" />
            </svg>
          </div>
          <span className="hidden sm:inline text-[13px] font-bold tracking-tight text-white">
            Chartly
          </span>
        </div>

        {/* Sleek Horizontal Asset Tabs */}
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
                className={`group relative flex items-center gap-2 px-2.5 h-full rounded-lg transition-colors cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-white/[0.08] text-white'
                    : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                }`}
              >
                {/* Crisp Bottom Accent Indicator on Active Tab */}
                {isActive && (
                  <span
                    className="absolute bottom-0 left-2.5 right-2.5 h-[2px] rounded-full"
                    style={{ backgroundColor: theme.accent }}
                  />
                )}

                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: asset.badgeColor }}
                />

                <div className="flex items-center gap-2">
                  <div className="flex flex-col leading-none">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11.5px] font-bold tracking-tight">
                        {asset.baseSymbol}
                        <span className="text-slate-500 font-medium">/USDT</span>
                      </span>
                      <span className="text-[9.5px] font-mono font-bold text-emerald-400 bg-emerald-500/12 px-1 py-0.2 rounded">
                        {getPayout(asset)}%
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] font-mono tabular-nums mt-0.5">
                      <span className={isActive ? 'text-slate-200' : 'text-slate-400'}>
                        {formatPrice(price, asset.decimals)}
                      </span>
                      <span className={isPositive ? 'text-emerald-400' : 'text-rose-400'}>
                        {isPositive ? '+' : ''}
                        {chg.toFixed(2)}%
                      </span>
                    </div>
                  </div>
                </div>

                {pinnedAssets.length > 1 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onTogglePinAsset(asset.id);
                    }}
                    title="Close tab"
                    className="p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-white/10 text-slate-400 hover:text-white transition-opacity cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Add Market Dropdown */}
        <div className="relative shrink-0" ref={pickerRef}>
          <button
            onClick={() => setPickerOpen((v) => !v)}
            title="All Live Crypto Markets"
            className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              pickerOpen
                ? 'bg-blue-600/20 text-blue-300'
                : 'text-slate-400 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <ChevronDown className="w-3 h-3 opacity-70" />
          </button>

          {pickerOpen && (
            <div className="absolute left-0 top-10 w-[340px] rounded-xl bg-[#0F141E] border border-white/10 shadow-2xl p-2.5 z-50">
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-black/35 border border-white/[0.07] mb-2">
                <Search className="w-3.5 h-3.5 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search live crypto pairs..."
                  className="bg-transparent text-xs text-slate-100 placeholder-slate-500 outline-none w-full"
                  autoFocus
                />
              </div>

              <div className="flex items-center gap-1 mb-2">
                {(['All', 'Layer 1', 'DeFi', 'Payments', 'Meme'] as const).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2 py-1 rounded-md text-[10px] font-semibold transition-colors cursor-pointer ${
                      categoryFilter === cat
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.05]'
                    }`}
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
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                        asset.id === activeAssetId
                          ? 'bg-blue-600/15 text-white'
                          : 'hover:bg-white/[0.05] text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: asset.badgeColor }}
                        />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-100">{asset.symbol}</span>
                            <span className="text-[9.5px] font-mono font-bold text-emerald-400">
                              +{getPayout(asset)}%
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {asset.displayName} • 24h Vol {formatCompactVolume(vol)}
                          </div>
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-xs font-semibold text-slate-100">
                          {formatPrice(price, asset.decimals)}
                        </div>
                        <div
                          className={`text-[10px] font-semibold ${
                            chg >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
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

      {/* Right: Sleek Balance Pill + Actions + Electron Window Chrome */}
      <div
        className="flex items-center gap-1.5 shrink-0 ml-2"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        {/* Mock Balance Display */}
        <div
          className={`flex items-center gap-2.5 pl-3 pr-1.5 py-1 rounded-lg border transition-colors ${
            balanceFlash === 'win'
              ? 'bg-emerald-500/18 border-emerald-400/60'
              : balanceFlash === 'loss'
              ? 'bg-rose-500/15 border-rose-500/50'
              : 'bg-white/[0.04] border-white/[0.08]'
          }`}
        >
          <div className="flex items-baseline gap-2">
            <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-300">
              DEMO
            </span>
            <span className="text-[13.5px] font-bold font-mono tabular-nums text-white">
              {formatCurrency(balance)}
            </span>
          </div>
          <button
            onClick={onQuickTopUp}
            title="Reset balance to starting amount"
            className="p-1 rounded-md text-emerald-400 hover:bg-emerald-500/15 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Fullscreen */}
        <button
          onClick={onToggleFullScreen}
          title={windowState.isFullScreen ? 'Exit Full-Screen (F11)' : 'Full-Screen (F11)'}
          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
            windowState.isFullScreen
              ? 'bg-blue-600/20 text-blue-300'
              : 'text-slate-400 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          {windowState.isFullScreen ? (
            <Minimize2 className="w-4 h-4" />
          ) : (
            <Maximize2 className="w-4 h-4" />
          )}
        </button>

        {/* Electron Kiosk Toggle */}
        {isElectron && (
          <button
            onClick={onToggleKiosk}
            title="Borderless Kiosk Mode (Ctrl+Shift+K)"
            className={`hidden md:flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
              windowState.isKiosk
                ? 'bg-amber-500/20 text-amber-300'
                : 'text-slate-400 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>{windowState.isKiosk ? 'Kiosk On' : 'Kiosk'}</span>
          </button>
        )}

        {/* Settings */}
        <button
          onClick={onOpenSettings}
          title="Session Settings (,)"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* Electron Native Frameless Controls */}
        {isElectron && !windowState.isKiosk && (
          <div className="flex items-center gap-0.5 pl-1.5 ml-1 border-l border-white/[0.08]">
            <button
              onClick={() => window.electronAPI?.minimize()}
              title="Minimize"
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => window.electronAPI?.toggleMaximize()}
              title={windowState.isMaximized ? 'Restore' : 'Maximize'}
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              {windowState.isMaximized ? (
                <Copy className="w-3 h-3" />
              ) : (
                <Square className="w-3 h-3" />
              )}
            </button>
            <button
              onClick={() => window.electronAPI?.close()}
              title="Close"
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-rose-600 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
});
