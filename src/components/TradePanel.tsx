import React, { useState } from 'react';
import { ArrowUp, ArrowDown, Minus, Plus } from 'lucide-react';
import { Asset, BlockchainSnapshot, Position, TickerSnapshot } from '../types/trading';
import {
  formatCompactVolume,
  formatCurrency,
  formatPrice,
  formatQty,
  ThemeTokens,
} from '../data/assets';

interface TradePanelProps {
  asset: Asset;
  ticker: TickerSnapshot | undefined;
  balance: number;
  qty: number;
  onQtyChange: (qty: number) => void;
  position: Position | undefined;
  totalPositionsValue: number;
  openCount: number;
  buyOrderFlowPct: number;
  showSentimentBar: boolean;
  showBlockchainBar: boolean;
  blockchain: BlockchainSnapshot;
  onBuy: (qty: number) => void;
  onSell: (qty: number) => void;
  theme: ThemeTokens;
}

function roundQty(val: number, decimals: number): number {
  const f = Math.pow(10, decimals);
  return Math.max(0, Math.round(val * f) / f);
}

export const TradePanel: React.FC<TradePanelProps> = React.memo(function TradePanel({
  asset,
  ticker,
  balance,
  qty,
  onQtyChange,
  position,
  totalPositionsValue,
  openCount,
  buyOrderFlowPct,
  showSentimentBar,
  showBlockchainBar,
  blockchain,
  onBuy,
  onSell,
  theme,
}) {
  const [notice, setNotice] = useState<string | null>(null);

  const currentPrice = ticker?.price ?? 0;
  const change24h = ticker?.changePct24h ?? 0;
  const orderValue = qty * currentPrice;
  const heldQty = position?.qty ?? 0;

  const unrealizedPnl =
    position && currentPrice > 0 ? (currentPrice - position.avgEntryPrice) * position.qty : 0;
  const unrealizedPct =
    position && position.avgEntryPrice > 0 && currentPrice > 0
      ? ((currentPrice - position.avgEntryPrice) / position.avgEntryPrice) * 100
      : 0;

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 1800);
  };

  const handleBuyClick = () => {
    if (currentPrice <= 0) return showNotice('Waiting for price');
    if (qty <= 0) return showNotice('Enter quantity');
    if (orderValue > balance + 0.001) return showNotice('Insufficient balance');
    onBuy(qty);
  };

  const handleSellClick = () => {
    if (currentPrice <= 0) return showNotice('Waiting for price');
    if (heldQty <= 0) return showNotice(`No ${asset.baseSymbol} held — Buy first`);
    if (qty <= 0) return showNotice('Enter quantity');
    onSell(Math.min(qty, heldQty));
  };

  const setPercentOfBalance = (pct: number) => {
    if (currentPrice <= 0) return;
    const maxAffordable = (balance * pct) / currentPrice;
    const floored =
      Math.floor(maxAffordable * Math.pow(10, asset.qtyDecimals)) /
      Math.pow(10, asset.qtyDecimals);
    if (floored > 0) onQtyChange(floored);
  };

  const adjustQty = (delta: number) => {
    onQtyChange(roundQty(Math.max(asset.qtyStep, qty + delta), asset.qtyDecimals));
  };

  return (
    <aside
      className="w-[268px] shrink-0 h-full border-l flex flex-col justify-between px-3.5 py-3 overflow-y-auto"
      style={{
        backgroundColor: theme.surface,
        borderColor: theme.border,
        color: theme.textPrimary,
      }}
    >
      <div className="space-y-4">
        {/* Market Price & 24h Range */}
        <div className="pb-3 border-b" style={{ borderColor: theme.border }}>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold">{asset.symbol}</span>
            <span
              className="text-[11px] font-mono font-semibold"
              style={{ color: change24h >= 0 ? theme.upColor : theme.downColor }}
            >
              {change24h >= 0 ? '+' : ''}
              {change24h.toFixed(2)}%
            </span>
          </div>

          <div className="text-[22px] font-bold font-mono tabular-nums tracking-tight leading-tight">
            {formatPrice(currentPrice, asset.decimals)}
          </div>

          <div className="grid grid-cols-3 gap-1.5 mt-2.5 text-[10px] font-mono tabular-nums">
            <div className="px-2 py-1 rounded" style={{ backgroundColor: theme.surfaceSubtle }}>
              <div style={{ color: theme.textMuted }} className="text-[9px]">
                HIGH
              </div>
              <div className="font-medium">
                {formatPrice(ticker?.high24h ?? 0, asset.decimals)}
              </div>
            </div>
            <div className="px-2 py-1 rounded" style={{ backgroundColor: theme.surfaceSubtle }}>
              <div style={{ color: theme.textMuted }} className="text-[9px]">
                LOW
              </div>
              <div className="font-medium">
                {formatPrice(ticker?.low24h ?? 0, asset.decimals)}
              </div>
            </div>
            <div className="px-2 py-1 rounded" style={{ backgroundColor: theme.surfaceSubtle }}>
              <div style={{ color: theme.textMuted }} className="text-[9px]">
                VOL
              </div>
              <div className="font-medium">{formatCompactVolume(ticker?.volume24h ?? 0)}</div>
            </div>
          </div>
        </div>

        {/* Quantity Input */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium" style={{ color: theme.textSecondary }}>
              Qty ({asset.baseSymbol})
            </span>
            <div className="flex items-center gap-1">
              {[0.25, 0.5, 1].map((pct) => (
                <button
                  key={pct}
                  onClick={() => setPercentOfBalance(pct)}
                  className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold cursor-pointer"
                  style={{ backgroundColor: theme.surfaceSubtle, color: theme.textSecondary }}
                >
                  {pct === 1 ? 'MAX' : `${pct * 100}%`}
                </button>
              ))}
            </div>
          </div>

          <div
            className="flex items-center rounded-md border p-0.5"
            style={{ backgroundColor: theme.surfaceSubtle, borderColor: theme.border }}
          >
            <button
              onClick={() => adjustQty(-asset.qtyStep)}
              className="p-2 rounded cursor-pointer"
              style={{ color: theme.textSecondary }}
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <div className="flex-1 flex items-center justify-center">
              <input
                type="number"
                min={0}
                step={asset.qtyStep}
                value={qty}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value));
                  onQtyChange(Number.isFinite(val) ? val : 0);
                }}
                className="w-24 bg-transparent text-center font-mono text-[15px] font-bold tabular-nums outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                style={{ color: theme.textPrimary }}
              />
            </div>
            <button
              onClick={() => adjustQty(asset.qtyStep)}
              className="p-2 rounded cursor-pointer"
              style={{ color: theme.textSecondary }}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1">
            {asset.qtyPresets.map((preset) => {
              const active = qty === preset;
              return (
                <button
                  key={preset}
                  onClick={() => onQtyChange(preset)}
                  className="py-1 rounded text-[10px] font-mono font-semibold cursor-pointer"
                  style={{
                    backgroundColor: active ? theme.accent : theme.surfaceSubtle,
                    color: active ? '#FFFFFF' : theme.textSecondary,
                  }}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </div>

        {/* Order Value & Cash Summary */}
        <div
          className="px-3 py-2 rounded-md border space-y-1.5 text-xs font-mono tabular-nums"
          style={{ backgroundColor: theme.surfaceSubtle, borderColor: theme.border }}
        >
          <div className="flex items-center justify-between">
            <span className="font-sans text-[11px]" style={{ color: theme.textMuted }}>
              Total
            </span>
            <span className="font-bold">{formatCurrency(orderValue)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="font-sans text-[11px]" style={{ color: theme.textMuted }}>
              Cash
            </span>
            <span style={{ color: theme.textSecondary }}>{formatCurrency(balance)}</span>
          </div>
        </div>

        {/* Current Holding on this Asset (when owned) */}
        {position && position.qty > 0 && (
          <div
            className="px-3 py-2 rounded-md border space-y-1 text-xs font-mono tabular-nums"
            style={{
              backgroundColor: theme.surfaceSubtle,
              borderColor: unrealizedPnl >= 0 ? theme.upColor : theme.downColor,
            }}
          >
            <div className="flex items-center justify-between">
              <span className="font-sans text-[11px] font-medium">
                Holding {formatQty(position.qty, asset.qtyDecimals)} {asset.baseSymbol}
              </span>
              <button
                onClick={() => onQtyChange(position.qty)}
                className="text-[10px] font-semibold cursor-pointer underline"
                style={{ color: theme.accent }}
              >
                All
              </button>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span style={{ color: theme.textMuted }}>
                Avg {formatPrice(position.avgEntryPrice, asset.decimals)}
              </span>
              <span
                className="font-bold"
                style={{ color: unrealizedPnl >= 0 ? theme.upColor : theme.downColor }}
              >
                {formatCurrency(unrealizedPnl, true)} ({unrealizedPct >= 0 ? '+' : ''}
                {unrealizedPct.toFixed(2)}%)
              </span>
            </div>
          </div>
        )}

        {notice && (
          <div
            className="px-2.5 py-1.5 rounded-md border text-[11px] font-medium text-center"
            style={{ borderColor: theme.downColor, color: theme.downColor }}
          >
            {notice}
          </div>
        )}

        {/* BUY & SELL Actions */}
        <div className="space-y-2 pt-0.5">
          <button
            onClick={handleBuyClick}
            className="w-full py-3 px-4 rounded-lg font-bold text-sm flex items-center justify-between cursor-pointer active:opacity-90"
            style={{
              backgroundColor: theme.upColor,
              color: theme.isDark ? '#04140D' : '#FFFFFF',
            }}
          >
            <span className="flex items-center gap-2">
              <ArrowUp className="w-4 h-4 stroke-[2.75]" />
              <span>BUY {asset.baseSymbol}</span>
            </span>
            <span className="text-[11px] font-mono opacity-80">B</span>
          </button>

          {showSentimentBar && (
            <div className="py-0.5">
              <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                <span style={{ color: theme.upColor }}>{buyOrderFlowPct}%</span>
                <span style={{ color: theme.downColor }}>{100 - buyOrderFlowPct}%</span>
              </div>
              <div
                className="h-1 w-full rounded-full overflow-hidden flex"
                style={{ backgroundColor: theme.downColor }}
              >
                <div
                  className="h-full"
                  style={{ width: `${buyOrderFlowPct}%`, backgroundColor: theme.upColor }}
                />
              </div>
            </div>
          )}

          <button
            onClick={handleSellClick}
            className="w-full py-3 px-4 rounded-lg font-bold text-sm text-white flex items-center justify-between cursor-pointer active:opacity-90"
            style={{
              backgroundColor: theme.downColor,
              opacity: heldQty > 0 ? 1 : 0.45,
            }}
          >
            <span className="flex items-center gap-2">
              <ArrowDown className="w-4 h-4 stroke-[2.75]" />
              <span>SELL {asset.baseSymbol}</span>
            </span>
            <span className="text-[11px] font-mono opacity-80">S</span>
          </button>
        </div>
      </div>

      {/* Bottom Portfolio Summary */}
      <div
        className="pt-3 mt-3 border-t space-y-1.5 text-[11px] font-mono tabular-nums"
        style={{ borderColor: theme.border, color: theme.textSecondary }}
      >
        <div className="flex items-center justify-between">
          <span className="font-sans">Positions ({openCount})</span>
          <span style={{ color: theme.textPrimary }} className="font-semibold">
            {formatCurrency(totalPositionsValue)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="font-sans">Total Equity</span>
          <span style={{ color: theme.textPrimary }} className="font-bold">
            {formatCurrency(balance + totalPositionsValue)}
          </span>
        </div>
        {showBlockchainBar && blockchain.blockHeight > 0 && (
          <div className="flex items-center justify-between text-[10px]">
            <span>BTC #{blockchain.blockHeight.toLocaleString()}</span>
            <span>{blockchain.fastestFee} sat/vB</span>
          </div>
        )}
      </div>
    </aside>
  );
});
