import React from 'react';
import {
  History,
  Briefcase,
  PanelLeftClose,
  PanelLeftOpen,
  Volume2,
  VolumeX,
  Settings,
  Trash2,
  Download,
} from 'lucide-react';
import { Asset, ClosedTrade, Position, TickerSnapshot } from '../types/trading';
import { formatCurrency, formatPrice, formatQty, ThemeTokens } from '../data/assets';

interface HistorySidebarProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  activeTab: 'active' | 'history';
  onTabChange: (tab: 'active' | 'history') => void;
  positions: Position[];
  history: ClosedTrade[];
  assets: Asset[];
  tickers: Record<string, TickerSnapshot>;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenSettings: () => void;
  onClearHistory: () => void;
  onSelectAsset: (assetId: string) => void;
  onSellPosition: (assetId: string, qty: number) => void;
  theme: ThemeTokens;
}

export const HistorySidebar: React.FC<HistorySidebarProps> = React.memo(function HistorySidebar({
  isOpen,
  onToggleOpen,
  activeTab,
  onTabChange,
  positions,
  history,
  assets,
  tickers,
  soundEnabled,
  onToggleSound,
  onOpenSettings,
  onClearHistory,
  onSelectAsset,
  onSellPosition,
  theme,
}) {
  const assetMap = Object.fromEntries(assets.map((a) => [a.id, a]));
  const totalWins = history.filter((t) => t.pnl > 0).length;
  const winRate = history.length > 0 ? Math.round((totalWins / history.length) * 100) : 0;
  const netPnl = history.reduce((sum, t) => sum + t.pnl, 0);

  const exportHistoryCsv = () => {
    if (history.length === 0) return;
    const headers = ['ID', 'Asset', 'Qty', 'BuyPrice', 'SellPrice', 'PnL', 'PnLPct', 'ClosedAt'];
    const rows = history.map((t) => [
      t.id,
      t.symbol,
      t.qty,
      t.buyPrice,
      t.sellPrice,
      t.pnl.toFixed(2),
      t.pnlPct.toFixed(2),
      new Date(t.closedAt).toISOString(),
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
            title="Positions"
            className="relative p-2 rounded-md cursor-pointer"
            style={{
              backgroundColor: isOpen && activeTab === 'active' ? theme.surfaceSubtle : 'transparent',
              color: isOpen && activeTab === 'active' ? theme.textPrimary : theme.textMuted,
            }}
          >
            <Briefcase className="w-4 h-4" />
            {positions.length > 0 && (
              <span
                className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full text-[9px] font-bold font-mono flex items-center justify-center text-white"
                style={{ backgroundColor: theme.accent }}
              >
                {positions.length}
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
          className="w-[264px] h-full border-r flex flex-col overflow-hidden"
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
                Positions ({positions.length})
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
              {positions.length === 0 ? (
                <div
                  className="h-full flex items-center justify-center text-xs"
                  style={{ color: theme.textMuted }}
                >
                  No open positions
                </div>
              ) : (
                positions.map((pos) => {
                  const asset = assetMap[pos.assetId];
                  const decimals = asset?.decimals ?? 2;
                  const qtyDec = asset?.qtyDecimals ?? 4;
                  const currentPrice = tickers[pos.assetId]?.price ?? pos.avgEntryPrice;
                  const pnl = (currentPrice - pos.avgEntryPrice) * pos.qty;
                  const pnlPct =
                    pos.avgEntryPrice > 0
                      ? ((currentPrice - pos.avgEntryPrice) / pos.avgEntryPrice) * 100
                      : 0;
                  const isUp = pnl >= 0;
                  const statusColor = isUp ? theme.upColor : theme.downColor;

                  return (
                    <div
                      key={pos.assetId}
                      onClick={() => onSelectAsset(pos.assetId)}
                      className="p-2.5 rounded-md border cursor-pointer space-y-2"
                      style={{
                        backgroundColor: theme.surfaceSubtle,
                        borderColor: theme.border,
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold">{pos.symbol}</div>
                          <div
                            className="text-[10.5px] font-mono"
                            style={{ color: theme.textSecondary }}
                          >
                            {formatQty(pos.qty, qtyDec)} {pos.baseSymbol} ·{' '}
                            {formatCurrency(pos.qty * currentPrice)}
                          </div>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSellPosition(pos.assetId, pos.qty);
                          }}
                          className="px-2.5 py-1 rounded text-[11px] font-semibold text-white cursor-pointer active:opacity-90"
                          style={{ backgroundColor: theme.downColor }}
                        >
                          Sell
                        </button>
                      </div>

                      <div
                        className="flex items-center justify-between text-[10.5px] font-mono tabular-nums pt-1.5 border-t"
                        style={{ borderColor: theme.border, color: theme.textSecondary }}
                      >
                        <span>
                          {formatPrice(pos.avgEntryPrice, decimals)} →{' '}
                          <span style={{ color: theme.textPrimary }}>
                            {formatPrice(currentPrice, decimals)}
                          </span>
                        </span>
                        <span className="font-bold" style={{ color: statusColor }}>
                          {formatCurrency(pnl, true)} ({pnlPct >= 0 ? '+' : ''}
                          {pnlPct.toFixed(2)}%)
                        </span>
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
                    Closed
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
                    const asset = assetMap[trade.assetId];
                    const decimals = asset?.decimals ?? 2;
                    const qtyDec = asset?.qtyDecimals ?? 4;
                    const isWin = trade.pnl >= 0;

                    return (
                      <div
                        key={trade.id}
                        className="px-3 py-2.5"
                        style={{ borderColor: theme.border }}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold">{trade.symbol}</span>
                            <span
                              className="text-[10px] font-mono"
                              style={{ color: theme.textMuted }}
                            >
                              {formatQty(trade.qty, qtyDec)} {trade.baseSymbol}
                            </span>
                          </div>
                          <span
                            className="text-xs font-mono font-bold tabular-nums"
                            style={{ color: isWin ? theme.upColor : theme.downColor }}
                          >
                            {formatCurrency(trade.pnl, true)}
                          </span>
                        </div>
                        <div
                          className="flex items-center justify-between text-[10px] font-mono tabular-nums"
                          style={{ color: theme.textMuted }}
                        >
                          <span>
                            {formatPrice(trade.buyPrice, decimals)} →{' '}
                            <span style={{ color: theme.textPrimary }}>
                              {formatPrice(trade.sellPrice, decimals)}
                            </span>
                          </span>
                          <span>
                            {new Date(trade.closedAt).toLocaleTimeString([], {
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
