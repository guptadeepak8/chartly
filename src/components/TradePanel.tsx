import React, { useState } from 'react';
import { ArrowUp, ArrowDown, Minus, Plus } from 'lucide-react';
import { Asset, BlockchainSnapshot, TickerSnapshot, TradeDirection } from '../types/trading';
import {
  AMOUNT_PRESETS,
  DURATION_PRESETS,
  formatCompactVolume,
  formatCurrency,
  formatDuration,
  formatPrice,
  ThemeTokens,
} from '../data/assets';

interface TradePanelProps {
  asset: Asset;
  ticker: TickerSnapshot | undefined;
  balance: number;
  amount: number;
  onAmountChange: (amount: number) => void;
  durationSec: number;
  onDurationChange: (sec: number) => void;
  payoutPct: number;
  activeTradesCount: number;
  totalExposure: number;
  buyOrderFlowPct: number;
  showSentimentBar: boolean;
  showBlockchainBar: boolean;
  blockchain: BlockchainSnapshot;
  onPlaceTrade: (direction: TradeDirection) => void;
  theme: ThemeTokens;
}

export const TradePanel: React.FC<TradePanelProps> = React.memo(function TradePanel({
  asset,
  ticker,
  balance,
  amount,
  onAmountChange,
  durationSec,
  onDurationChange,
  payoutPct,
  activeTradesCount,
  totalExposure,
  buyOrderFlowPct,
  showSentimentBar,
  showBlockchainBar,
  blockchain,
  onPlaceTrade,
  theme,
}) {
  const [errorFlash, setErrorFlash] = useState<string | null>(null);

  const currentPrice = ticker?.price ?? 0;
  const change24h = ticker?.changePct24h ?? 0;
  const profitAmount = amount * (payoutPct / 100);
  const totalReturn = amount + profitAmount;
  const canAfford = amount > 0 && amount <= balance && currentPrice > 0;

  const triggerTrade = (direction: TradeDirection) => {
    if (currentPrice <= 0) {
      setErrorFlash('Waiting for price');
      window.setTimeout(() => setErrorFlash(null), 1600);
      return;
    }
    if (!canAfford) {
      setErrorFlash(amount <= 0 ? 'Enter amount' : 'Insufficient balance');
      window.setTimeout(() => setErrorFlash(null), 1600);
      return;
    }
    onPlaceTrade(direction);
  };

  const adjustDuration = (delta: number) => {
    onDurationChange(Math.max(5, Math.min(3600, durationSec + delta)));
  };

  const adjustAmount = (delta: number) => {
    onAmountChange(Math.max(1, Math.min(Math.max(1, Math.floor(balance)), amount + delta)));
  };

  return (
    <aside
      className="w-[264px] shrink-0 h-full border-l flex flex-col justify-between px-3.5 py-3 overflow-y-auto"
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

        {/* Timer */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-medium" style={{ color: theme.textSecondary }}>
            Timer
          </div>

          <div
            className="flex items-center rounded-md border p-0.5"
            style={{ backgroundColor: theme.surfaceSubtle, borderColor: theme.border }}
          >
            <button
              onClick={() => adjustDuration(durationSec <= 30 ? -5 : -15)}
              className="p-2 rounded cursor-pointer"
              style={{ color: theme.textSecondary }}
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <div className="flex-1 text-center font-mono text-[15px] font-bold tabular-nums">
              {formatDuration(durationSec)}
            </div>
            <button
              onClick={() => adjustDuration(durationSec < 30 ? 5 : 15)}
              className="p-2 rounded cursor-pointer"
              style={{ color: theme.textSecondary }}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-6 gap-1">
            {DURATION_PRESETS.map((sec) => {
              const active = durationSec === sec;
              return (
                <button
                  key={sec}
                  onClick={() => onDurationChange(sec)}
                  className="py-1 rounded text-[10px] font-mono font-semibold cursor-pointer"
                  style={{
                    backgroundColor: active ? theme.accent : theme.surfaceSubtle,
                    color: active ? '#FFFFFF' : theme.textSecondary,
                  }}
                >
                  {sec < 60 ? `${sec}s` : `${sec / 60}m`}
                </button>
              );
            })}
          </div>
        </div>

        {/* Amount */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium" style={{ color: theme.textSecondary }}>
              Amount
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => onAmountChange(Math.max(1, Math.floor(amount / 2)))}
                className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold cursor-pointer"
                style={{ backgroundColor: theme.surfaceSubtle, color: theme.textSecondary }}
              >
                1/2
              </button>
              <button
                onClick={() =>
                  onAmountChange(Math.max(1, Math.min(Math.floor(balance), amount * 2)))
                }
                className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold cursor-pointer"
                style={{ backgroundColor: theme.surfaceSubtle, color: theme.textSecondary }}
              >
                2x
              </button>
            </div>
          </div>

          <div
            className="flex items-center rounded-md border p-0.5"
            style={{ backgroundColor: theme.surfaceSubtle, borderColor: theme.border }}
          >
            <button
              onClick={() => adjustAmount(amount <= 50 ? -5 : -25)}
              className="p-2 rounded cursor-pointer"
              style={{ color: theme.textSecondary }}
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <div className="flex-1 flex items-center justify-center">
              <span className="font-mono text-sm mr-0.5" style={{ color: theme.textMuted }}>
                $
              </span>
              <input
                type="number"
                min={1}
                step={1}
                value={amount}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value));
                  onAmountChange(Number.isFinite(val) ? val : 0);
                }}
                className="w-20 bg-transparent text-center font-mono text-[15px] font-bold tabular-nums outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                style={{ color: theme.textPrimary }}
              />
            </div>
            <button
              onClick={() => adjustAmount(amount < 50 ? 5 : 25)}
              className="p-2 rounded cursor-pointer"
              style={{ color: theme.textSecondary }}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-6 gap-1">
            {AMOUNT_PRESETS.map((preset) => {
              const active = amount === preset;
              return (
                <button
                  key={preset}
                  onClick={() => onAmountChange(preset)}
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

        {/* Simple Payout Line */}
        <div
          className="flex items-center justify-between px-3 py-2 rounded-md border text-xs font-mono tabular-nums"
          style={{ backgroundColor: theme.surfaceSubtle, borderColor: theme.border }}
        >
          <div>
            <div className="text-[10px] font-sans" style={{ color: theme.textMuted }}>
              Profit ({payoutPct}%)
            </div>
            <div className="font-bold mt-0.5" style={{ color: theme.upColor }}>
              +{formatCurrency(profitAmount)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-sans" style={{ color: theme.textMuted }}>
              Return
            </div>
            <div className="font-bold mt-0.5">{formatCurrency(totalReturn)}</div>
          </div>
        </div>

        {errorFlash && (
          <div
            className="px-2.5 py-1.5 rounded-md border text-[11px] font-medium text-center"
            style={{
              borderColor: theme.downColor,
              color: theme.downColor,
            }}
          >
            {errorFlash}
          </div>
        )}

        {/* Clear BUY / SELL Buttons */}
        <div className="space-y-2 pt-0.5">
          <button
            onClick={() => triggerTrade('BUY')}
            className="w-full py-3 px-4 rounded-lg font-bold text-sm flex items-center justify-between cursor-pointer active:opacity-90"
            style={{
              backgroundColor: theme.upColor,
              color: theme.isDark ? '#04140D' : '#FFFFFF',
            }}
          >
            <span className="flex items-center gap-2">
              <ArrowUp className="w-4 h-4 stroke-[2.75]" />
              <span>BUY</span>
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
            onClick={() => triggerTrade('SELL')}
            className="w-full py-3 px-4 rounded-lg font-bold text-sm text-white flex items-center justify-between cursor-pointer active:opacity-90"
            style={{ backgroundColor: theme.downColor }}
          >
            <span className="flex items-center gap-2">
              <ArrowDown className="w-4 h-4 stroke-[2.75]" />
              <span>SELL</span>
            </span>
            <span className="text-[11px] font-mono opacity-80">S</span>
          </button>
        </div>
      </div>

      {/* Minimal Bottom Summary */}
      <div
        className="pt-3 mt-3 border-t space-y-1.5 text-[11px] font-mono tabular-nums"
        style={{ borderColor: theme.border, color: theme.textSecondary }}
      >
        <div className="flex items-center justify-between">
          <span className="font-sans">Open</span>
          <span style={{ color: theme.textPrimary }} className="font-semibold">
            {activeTradesCount} · {formatCurrency(totalExposure)}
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
