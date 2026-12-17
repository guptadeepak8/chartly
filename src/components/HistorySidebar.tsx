import React, { useEffect, useState } from 'react';
import {
  History,
  Activity,
  PanelLeftClose,
  PanelLeftOpen,
  Volume2,
  VolumeX,
  Settings,
  ArrowUp,
  ArrowDown,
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
      'Side',
      'Amount',
      'Entry',
      'Close',
      'TimerSec',
      'Result',
      'PnL',
      'Time',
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
    link.download = `chartly-history-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full shrink-0" style={{ color: theme.textPrimary }}>
      {/* Left Icon Rail */}
      <nav
        className="w-11 h-full border-r flex flex-col items-center justify-between py-2.5 shrink-0"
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
            title="Open Trades"
            className="relative p-2 rounded-md cursor-pointer"
            style={{
              backgroundColor: isOpen && activeTab === 'active' ? theme.surfaceSubtle : 'transparent',
              color: isOpen && activeTab === 'active' ? theme.textPrimary : theme.textMuted,
            }}
          >
            <Activity className="w-4 h-4" />
            {activeTrades.length > 0 && (
              <span
                className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full text-[9px] font-bold font-mono flex items-center justify-center text-white"
                style={{ backgroundColor: theme.accent }}
              >
                {activeTrades.length}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              if (!isOpen) onToggleOpen();
              onTabChange('history');
            }}
            title="History"
            className="p-2 rounded-md cursor-pointer"
            style={{
              backgroundColor:
                isOpen && activeTab === 'history' ? theme.surfaceSubtle : 'transparent',
              color: isOpen && activeTab === 'history' ? theme.textPrimary : theme.textMuted,
            }}
          >
            <History className="w-4 h-4" />
          </button>

          <button
            onClick={onToggleOpen}
            title={isOpen ? 'Collapse' : 'Expand'}
            className="p-2 rounded-md cursor-pointer mt-1"
            style={{ color: theme.textMuted }}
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
            title={soundEnabled ? 'Mute' : 'Sound'}
            className="p-2 rounded-md cursor-pointer"
            style={{ color: theme.textMuted }}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            onClick={onOpenSettings}
            title="Settings"
            className="p-2 rounded-md cursor-pointer"
            style={{ color: theme.textMuted }}
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </nav>

      {/* Collapsible Drawer */}
      {isOpen && (
        <aside
          className="w-[258px] h-full border-r flex flex-col overflow-hidden"
          style={{
            backgroundColor: theme.surface,
            borderColor: theme.border,
          }}
        >
          {/* Tabs */}
          <div className="p-2 border-b" style={{ borderColor: theme.border }}>
            <div
              className="grid grid-cols-2 p-0.5 rounded-md"
              style={{ backgroundColor: theme.surfaceSubtle }}
            >
              <button
                onClick={() => onTabChange('active')}
                className="py-1.5 rounded text-[11.5px] font-semibold cursor-pointer"
                style={{
                  backgroundColor: activeTab === 'active' ? theme.surface : 'transparent',
                  color: activeTab === 'active' ? theme.textPrimary : theme.textMuted,
                }}
              >
                Open ({activeTrades.length})
              </button>
              <button
                onClick={() => onTabChange('history')}
                className="py-1.5 rounded text-[11.5px] font-semibold cursor-pointer"
                style={{
                  backgroundColor: activeTab === 'history' ? theme.surface : 'transparent',
                  color: activeTab === 'history' ? theme.textPrimary : theme.textMuted,
                }}
              >
                History ({history.length})
              </button>
            </div>
          </div>

          {activeTab === 'active' ? (
            <div className="flex-1 overflow-y-auto p-2 space-y-2">
              {activeTrades.length === 0 ? (
                <div
                  className="h-full flex items-center justify-center text-xs"
                  style={{ color: theme.textMuted }}
                >
                  No open trades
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
                  const statusColor = isWinning
                    ? theme.upColor
                    : isTie
                    ? '#D97706'
                    : theme.downColor;

                  return (
                    <div
                      key={trade.id}
                      onClick={() => onSelectAsset(trade.assetId)}
                      className="p-2.5 rounded-md border cursor-pointer"
                      style={{
                        backgroundColor: theme.surfaceSubtle,
                        borderColor: theme.border,
                      }}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-1.5">
                          <span style={{ color: isBuy ? theme.upColor : theme.downColor }}>
                            {isBuy ? (
                              <ArrowUp className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowDown className="w-3.5 h-3.5" />
                            )}
                          </span>
                          <span className="text-xs font-semibold">{trade.symbol}</span>
                        </div>
                        <span className="text-[11px] font-mono font-bold tabular-nums">
                          {formatDuration(Math.ceil(remainingMs / 1000))}
                        </span>
                      </div>

                      <div
                        className="flex items-center justify-between text-[10.5px] font-mono tabular-nums mb-2"
                        style={{ color: theme.textSecondary }}
                      >
                        <span>
                          {formatPrice(trade.entryPrice, decimals)} →{' '}
                          <span style={{ color: statusColor }}>
                            {formatPrice(currentPrice, decimals)}
                          </span>
                        </span>
                        <span className="font-bold" style={{ color: statusColor }}>
                          {formatCurrency(projectedPnl, true)}
                        </span>
                      </div>

                      <div
                        className="h-1 w-full rounded-full overflow-hidden"
                        style={{ backgroundColor: theme.border }}
                      >
                        <div
                          className="h-full"
                          style={{ width: `${progressPct}%`, backgroundColor: statusColor }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col overflow-hidden">
              <div
                className="grid grid-cols-3 border-b divide-x text-center py-2"
                style={{ borderColor: theme.border }}
              >
                <div style={{ borderColor: theme.border }}>
                  <div className="text-[9.5px] uppercase" style={{ color: theme.textMuted }}>
                    Trades
                  </div>
                  <div className="text-xs font-mono font-bold mt-0.5">{history.length}</div>
                </div>
                <div style={{ borderColor: theme.border }}>
                  <div className="text-[9.5px] uppercase" style={{ color: theme.textMuted }}>
                    Win
                  </div>
                  <div className="text-xs font-mono font-bold mt-0.5">{winRate}%</div>
                </div>
                <div style={{ borderColor: theme.border }}>
                  <div className="text-[9.5px] uppercase" style={{ color: theme.textMuted }}>
                    P&L
                  </div>
                  <div
                    className="text-xs font-mono font-bold mt-0.5 px-1 truncate"
                    style={{ color: netPnl >= 0 ? theme.upColor : theme.downColor }}
                  >
                    {formatCurrency(netPnl, true)}
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y" style={{ borderColor: theme.border }}>
                {history.length === 0 ? (
                  <div
                    className="h-full flex items-center justify-center text-xs"
                    style={{ color: theme.textMuted }}
                  >
                    No trade history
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
                        className="px-3 py-2.5"
                        style={{ borderColor: theme.border }}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-1.5">
                            <span style={{ color: isBuy ? theme.upColor : theme.downColor }}>
                              {isBuy ? (
                                <ArrowUp className="w-3 h-3" />
                              ) : (
                                <ArrowDown className="w-3 h-3" />
                              )}
                            </span>
                            <span className="text-xs font-semibold">{trade.symbol}</span>
                            <span
                              className="text-[10px] font-mono"
                              style={{ color: theme.textMuted }}
                            >
                              {formatDuration(trade.durationSec)}
                            </span>
                          </div>
                          <span
                            className="text-xs font-mono font-bold tabular-nums"
                            style={{
                              color: isWin ? theme.upColor : isTie ? '#D97706' : theme.downColor,
                            }}
                          >
                            {formatCurrency(trade.pnl, true)}
                          </span>
                        </div>
                        <div
                          className="flex items-center justify-between text-[10px] font-mono tabular-nums"
                          style={{ color: theme.textMuted }}
                        >
                          <span>
                            {formatPrice(trade.entryPrice, decimals)} →{' '}
                            <span style={{ color: theme.textPrimary }}>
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
                <div
                  className="p-2 border-t flex items-center gap-1.5"
                  style={{ borderColor: theme.border }}
                >
                  <button
                    onClick={exportHistoryCsv}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded text-[11px] font-medium cursor-pointer"
                    style={{ backgroundColor: theme.surfaceSubtle, color: theme.textPrimary }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                  <button
                    onClick={onClearHistory}
                    className="flex items-center justify-center gap-1 px-3 py-1.5 rounded text-[11px] font-medium cursor-pointer"
                    style={{ color: theme.downColor, backgroundColor: theme.surfaceSubtle }}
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
