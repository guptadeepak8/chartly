import React, { useEffect, useState } from 'react';
import {
  History,
  Flame,
  PanelLeftClose,
  PanelLeftOpen,
  Volume2,
  VolumeX,
  Settings,
  ArrowUpRight,
  ArrowDownRight,
  Trash2,
  Download,
} from 'lucide-react';
import { ActiveTrade, Asset, SettledTrade, TickerSnapshot } from '../types/trading';
import { formatCurrency, formatDuration, formatPrice, ThemeTokens } from '../data/assets';

interface HistorySidebarProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  activeTab: 'active' | 'history';
  onTabChange: (tab: 'active' | 'history') => void;
  activeTrades: ActiveTrade[];
  history: SettledTrade[];
  assets: Asset[];
  tickers: Record<string, TickerSnapshot>;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenSettings: () => void;
  onClearHistory: () => void;
  onSelectAsset: (assetId: string) => void;
  theme: ThemeTokens;
}

export const HistorySidebar: React.FC<HistorySidebarProps> = React.memo(function HistorySidebar({
  isOpen,
  onToggleOpen,
  activeTab,
  onTabChange,
  activeTrades,
  history,
  assets,
  tickers,
  soundEnabled,
  onToggleSound,
  onOpenSettings,
  onClearHistory,
  onSelectAsset,
  theme,
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (activeTrades.length === 0) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [activeTrades.length]);

  const assetMap = Object.fromEntries(assets.map((a) => [a.id, a]));
  const totalWins = history.filter((t) => t.outcome === 'WIN').length;
  const winRate = history.length > 0 ? Math.round((totalWins / history.length) * 100) : 0;
  const netPnl = history.reduce((sum, t) => sum + t.pnl, 0);

  const exportHistoryCsv = () => {
    if (history.length === 0) return;
    const headers = [
      'ID',
      'Asset',
      'Direction',
      'Stake',
      'EntryPrice',
      'ClosePrice',
      'DurationSec',
      'Outcome',
      'PnL',
      'SettledAt',
    ];
    const rows = history.map((t) => [
      t.id,
      t.symbol,
      t.direction,
      t.amount.toFixed(2),
      t.entryPrice,
      t.closePrice,
      t.durationSec,
      t.outcome,
      t.pnl.toFixed(2),
      new Date(t.expiryTime).toISOString(),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `chartly-session-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full shrink-0">
      {/* Compact 48px Icon Rail */}
      <nav
        className="w-12 h-full border-r flex flex-col items-center justify-between py-2.5 shrink-0"
        style={{
          backgroundColor: theme.surface,
          borderColor: theme.border,
        }}
      >
        <div className="flex flex-col items-center gap-1.5">
          <button
            onClick={() => {
              if (!isOpen) onToggleOpen();
              onTabChange('active');
            }}
            title="Active Trades"
            className={`relative p-2 rounded-lg transition-colors cursor-pointer ${
              isOpen && activeTab === 'active'
                ? 'bg-white/[0.1] text-white'
                : 'text-slate-500 hover:text-slate-200 hover:bg-white/[0.05]'
            }`}
          >
            <Flame className="w-4 h-4" />
            {activeTrades.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-emerald-400 text-[#051811] text-[9.5px] font-extrabold font-mono flex items-center justify-center">
                {activeTrades.length}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              if (!isOpen) onToggleOpen();
              onTabChange('history');
            }}
            title="Session History"
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              isOpen && activeTab === 'history'
                ? 'bg-white/[0.1] text-white'
                : 'text-slate-500 hover:text-slate-200 hover:bg-white/[0.05]'
            }`}
          >
            <History className="w-4 h-4" />
          </button>

          <button
            onClick={onToggleOpen}
            title={isOpen ? 'Collapse Drawer' : 'Expand Drawer'}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-white/[0.05] transition-colors cursor-pointer mt-1"
          >
            {isOpen ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4" />
            )}
          </button>
        </div>

        <div className="flex flex-col items-center gap-1.5">
          <button
            onClick={onToggleSound}
            title={soundEnabled ? 'Mute Sound' : 'Enable Sound'}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            onClick={onOpenSettings}
            title="Session Settings"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </nav>

      {/* Sleek Collapsible Trades / History Drawer */}
      {isOpen && (
        <aside
          className="w-[268px] h-full border-r flex flex-col overflow-hidden"
          style={{
            backgroundColor: theme.surface,
            borderColor: theme.border,
          }}
        >
          {/* Segmented Tab Header */}
          <div className="p-2.5 border-b border-white/[0.06]">
            <div className="grid grid-cols-2 p-0.5 rounded-lg bg-white/[0.04]">
              <button
                onClick={() => onTabChange('active')}
                className={`py-1.5 rounded-md text-[11.5px] font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'active'
                    ? 'bg-white/[0.1] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>Open</span>
                {activeTrades.length > 0 && (
                  <span className="px-1.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold">
                    {activeTrades.length}
                  </span>
                )}
              </button>
              <button
                onClick={() => onTabChange('history')}
                className={`py-1.5 rounded-md text-[11.5px] font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'history'
                    ? 'bg-white/[0.1] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>History</span>
                <span className="text-[10px] font-mono text-slate-500">{history.length}</span>
              </button>
            </div>
          </div>

          {activeTab === 'active' ? (
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {activeTrades.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-5">
                  <div className="w-9 h-9 rounded-xl bg-white/[0.04] flex items-center justify-center mb-2.5">
                    <Flame className="w-4 h-4 text-slate-500" />
                  </div>
                  <p className="text-xs font-semibold text-slate-300">No Open Positions</p>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                    Click <span className="text-emerald-400 font-semibold">HIGHER</span> or{' '}
                    <span className="text-rose-400 font-semibold">LOWER</span> to plot an active
                    countdown trade on the live chart.
                  </p>
                </div>
              ) : (
                activeTrades.map((trade) => {
                  const asset = assetMap[trade.assetId];
                  const decimals = asset?.decimals ?? 2;
                  const currentPrice = tickers[trade.assetId]?.price ?? trade.entryPrice;
                  const isBuy = trade.direction === 'BUY';
                  const isWinning = isBuy
                    ? currentPrice > trade.entryPrice
                    : currentPrice < trade.entryPrice;
                  const isTie = currentPrice === trade.entryPrice;
                  const remainingMs = Math.max(0, trade.expiryTime - nowMs);
                  const progressPct = Math.max(
                    0,
                    Math.min(100, (remainingMs / (trade.durationSec * 1000)) * 100)
                  );
                  const projectedPnl = isWinning
                    ? trade.amount * (trade.payoutPct / 100)
                    : isTie
                    ? 0
                    : -trade.amount;

                  return (
                    <div
                      key={trade.id}
                      onClick={() => onSelectAsset(trade.assetId)}
                      className={`p-2.5 rounded-lg border transition-colors cursor-pointer ${
                        isWinning
                          ? 'bg-emerald-500/[0.06] border-emerald-500/25'
                          : isTie
                          ? 'bg-amber-500/[0.05] border-amber-500/25'
                          : 'bg-rose-500/[0.06] border-rose-500/25'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`p-0.5 rounded ${
                              isBuy
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : 'bg-rose-500/20 text-rose-400'
                            }`}
                          >
                            {isBuy ? (
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowDownRight className="w-3.5 h-3.5" />
                            )}
                          </span>
                          <span className="text-xs font-bold text-white">{trade.symbol}</span>
                        </div>
                        <span className="text-[11px] font-mono font-bold tabular-nums text-slate-100">
                          {formatDuration(Math.ceil(remainingMs / 1000))}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[10.5px] font-mono tabular-nums text-slate-400 mb-2">
                        <span>
                          {formatPrice(trade.entryPrice, decimals)} →{' '}
                          <span className={isWinning ? 'text-emerald-400' : 'text-rose-400'}>
                            {formatPrice(currentPrice, decimals)}
                          </span>
                        </span>
                        <span
                          className={`font-bold ${
                            isWinning
                              ? 'text-emerald-400'
                              : isTie
                              ? 'text-amber-300'
                              : 'text-rose-400'
                          }`}
                        >
                          {formatCurrency(projectedPnl, true)}
                        </span>
                      </div>

                      <div className="h-1 w-full rounded-full bg-white/[0.08] overflow-hidden">
                        <div
                          className={`h-full transition-all duration-200 ${
                            isWinning
                              ? 'bg-emerald-400'
                              : isTie
                              ? 'bg-amber-400'
                              : 'bg-rose-500'
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Minimal KPI Summary Bar */}
              <div className="grid grid-cols-3 border-b border-white/[0.06] divide-x divide-white/[0.06] text-center py-2">
                <div>
                  <div className="text-[9px] uppercase tracking-wider text-slate-500 font-semibold">
                    Trades
                  </div>
                  <div className="text-xs font-mono font-bold text-white mt-0.5">
                    {history.length}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] uppercase tracking-wider text-slate-500 font-semibold">
                    Win Rate
                  </div>
                  <div className="text-xs font-mono font-bold text-blue-400 mt-0.5">{winRate}%</div>
                </div>
                <div>
                  <div className="text-[9px] uppercase tracking-wider text-slate-500 font-semibold">
                    Net P&L
                  </div>
                  <div
                    className={`text-xs font-mono font-bold mt-0.5 px-1 truncate ${
                      netPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {formatCurrency(netPnl, true)}
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-white/[0.04]">
                {history.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-5">
                    <div className="w-9 h-9 rounded-xl bg-white/[0.04] flex items-center justify-center mb-2.5">
                      <History className="w-4 h-4 text-slate-500" />
                    </div>
                    <p className="text-xs font-semibold text-slate-300">No History Yet</p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Settled trades log here automatically upon expiration.
                    </p>
                  </div>
                ) : (
                  history.map((trade) => {
                    const decimals = assetMap[trade.assetId]?.decimals ?? 2;
                    const isWin = trade.outcome === 'WIN';
                    const isTie = trade.outcome === 'TIE';
                    const isBuy = trade.direction === 'BUY';

                    return (
                      <div
                        key={trade.id}
                        className="px-3 py-2.5 hover:bg-white/[0.025] transition-colors"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`p-0.5 rounded ${
                                isBuy
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : 'bg-rose-500/15 text-rose-400'
                              }`}
                            >
                              {isBuy ? (
                                <ArrowUpRight className="w-3 h-3" />
                              ) : (
                                <ArrowDownRight className="w-3 h-3" />
                              )}
                            </span>
                            <span className="text-xs font-bold text-slate-100">{trade.symbol}</span>
                            <span className="text-[10px] font-mono text-slate-500">
                              {formatDuration(trade.durationSec)}
                            </span>
                          </div>
                          <span
                            className={`text-xs font-mono font-bold tabular-nums ${
                              isWin
                                ? 'text-emerald-400'
                                : isTie
                                ? 'text-amber-300'
                                : 'text-rose-400'
                            }`}
                          >
                            {formatCurrency(trade.pnl, true)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-500">
                          <span>
                            {formatPrice(trade.entryPrice, decimals)} →{' '}
                            <span className="text-slate-300">
                              {formatPrice(trade.closePrice, decimals)}
                            </span>
                          </span>
                          <span>
                            {new Date(trade.expiryTime).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {history.length > 0 && (
                <div className="p-2 border-t border-white/[0.06] flex items-center gap-1.5">
                  <button
                    onClick={exportHistoryCsv}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 text-[11px] font-semibold transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    CSV
                  </button>
                  <button
                    onClick={onClearHistory}
                    className="flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500/12 hover:bg-rose-500/20 text-rose-300 text-[11px] font-semibold transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear
                  </button>
                </div>
              )}
            </div>
          )}
        </aside>
      )}
    </div>
  );
});
