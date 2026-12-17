import React, { useState } from 'react';
import {
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Plus,
  Zap,
  ShieldCheck,
} from 'lucide-react';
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
  buyOrderFlowPct: number; // 100% real live exchange taker buy ratio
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
      setErrorFlash('Waiting for live exchange price…');
      window.setTimeout(() => setErrorFlash(null), 1800);
      return;
    }
    if (!canAfford) {
      setErrorFlash(amount <= 0 ? 'Enter a valid stake' : 'Insufficient mock balance');
      window.setTimeout(() => setErrorFlash(null), 1800);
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
      className="w-[268px] shrink-0 h-full border-l flex flex-col justify-between px-3.5 py-3 overflow-y-auto"
      style={{
        backgroundColor: theme.surface,
        borderColor: theme.border,
      }}
    >
      <div className="space-y-4">
        {/* Clean Live Market Price & 24h Stats */}
        <div className="pb-3 border-b border-white/[0.06]">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: asset.badgeColor }}
              />
              <span className="text-xs font-bold text-slate-200">{asset.symbol}</span>
            </div>
            <span
              className={`text-[10.5px] font-mono font-semibold ${
                change24h >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {change24h >= 0 ? '+' : ''}
              {change24h.toFixed(2)}% (24h)
            </span>
          </div>

          <div className="text-[22px] font-bold font-mono tabular-nums text-white tracking-tight leading-tight">
            {formatPrice(currentPrice, asset.decimals)}
          </div>

          <div className="grid grid-cols-3 gap-1.5 mt-2.5 text-[10px] font-mono tabular-nums">
            <div className="px-2 py-1 rounded bg-white/[0.03]">
              <div className="text-slate-500 text-[9px]">24H HIGH</div>
              <div className="text-slate-300 font-medium">
                {formatPrice(ticker?.high24h ?? 0, asset.decimals)}
              </div>
            </div>
            <div className="px-2 py-1 rounded bg-white/[0.03]">
              <div className="text-slate-500 text-[9px]">24H LOW</div>
              <div className="text-slate-300 font-medium">
                {formatPrice(ticker?.low24h ?? 0, asset.decimals)}
              </div>
            </div>
            <div className="px-2 py-1 rounded bg-white/[0.03]">
              <div className="text-slate-500 text-[9px]">24H VOL</div>
              <div className="text-slate-300 font-medium">
                {formatCompactVolume(ticker?.volume24h ?? 0)}
              </div>
            </div>
          </div>
        </div>

        {/* Expiration Timer Selector */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
              Time
            </span>
            <span className="text-[10px] font-mono text-slate-500">Fixed Expiry</span>
          </div>

          <div className="flex items-center rounded-lg bg-white/[0.04] border border-white/[0.07] p-0.5">
            <button
              onClick={() => adjustDuration(durationSec <= 30 ? -5 : -15)}
              className="p-2 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <div className="flex-1 text-center font-mono text-[15px] font-bold tabular-nums text-white">
              {formatDuration(durationSec)}
            </div>
            <button
              onClick={() => adjustDuration(durationSec < 30 ? 5 : 15)}
              className="p-2 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-6 gap-1">
            {DURATION_PRESETS.map((sec) => {
              const active = durationSec === sec;
              const label = sec < 60 ? `${sec}s` : `${sec / 60}m`;
              return (
                <button
                  key={sec}
                  onClick={() => onDurationChange(sec)}
                  className={`py-1 rounded-md text-[10px] font-mono font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'bg-white/[0.03] text-slate-400 hover:text-slate-200 hover:bg-white/[0.07]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Investment Amount Selector */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
              Amount
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => onAmountChange(Math.max(1, Math.floor(amount / 2)))}
                className="px-1.5 py-0.5 rounded bg-white/[0.05] hover:bg-white/[0.1] text-[10px] font-mono font-semibold text-slate-300 cursor-pointer"
              >
                ½
              </button>
              <button
                onClick={() =>
                  onAmountChange(Math.max(1, Math.min(Math.floor(balance), amount * 2)))
                }
                className="px-1.5 py-0.5 rounded bg-white/[0.05] hover:bg-white/[0.1] text-[10px] font-mono font-semibold text-slate-300 cursor-pointer"
              >
                2×
              </button>
            </div>
          </div>

          <div className="flex items-center rounded-lg bg-white/[0.04] border border-white/[0.07] p-0.5 focus-within:border-blue-500/60 transition-colors">
            <button
              onClick={() => adjustAmount(amount <= 50 ? -5 : -25)}
              className="p-2 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <div className="flex-1 flex items-center justify-center">
              <span className="text-slate-500 font-mono text-sm mr-0.5">$</span>
              <input
                type="number"
                min={1}
                step={1}
                value={amount}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value));
                  onAmountChange(Number.isFinite(val) ? val : 0);
                }}
                className="w-20 bg-transparent text-center font-mono text-[15px] font-bold tabular-nums text-white outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
            </div>
            <button
              onClick={() => adjustAmount(amount < 50 ? 5 : 25)}
              className="p-2 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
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
                  className={`py-1 rounded-md text-[10px] font-mono font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                      : 'bg-white/[0.03] text-slate-400 hover:text-slate-200 hover:bg-white/[0.07]'
                  }`}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </div>

        {/* Clean Payout Summary Row */}
        <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.05]">
          <div>
            <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
              Payout +{payoutPct}%
            </div>
            <div className="text-xs font-mono font-bold text-emerald-400 tabular-nums mt-0.5">
              +{formatCurrency(profitAmount)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
              Return
            </div>
            <div className="text-xs font-mono font-bold text-white tabular-nums mt-0.5">
              {formatCurrency(totalReturn)}
            </div>
          </div>
        </div>

        {errorFlash && (
          <div className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-300 text-[11px] font-medium text-center">
            {errorFlash}
          </div>
        )}

        {/* Primary Execution Actions */}
        <div className="space-y-2.5 pt-0.5">
          <button
            onClick={() => triggerTrade('BUY')}
            className="w-full py-3.5 px-4 rounded-xl bg-[#00D084] hover:bg-[#10E396] active:scale-[0.98] text-[#051811] font-extrabold shadow-lg shadow-emerald-500/20 transition-all flex items-center justify-between cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <ArrowUpRight className="w-5 h-5 stroke-[2.75]" />
              <div className="text-left leading-tight">
                <div className="text-[13.5px] tracking-tight">HIGHER</div>
                <div className="text-[10px] font-mono font-bold opacity-75">
                  Buy • +{formatCurrency(profitAmount)}
                </div>
              </div>
            </div>
            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-black/15">
              B
            </span>
          </button>

          {/* Real Live Exchange Taker Order Flow Bar */}
          {showSentimentBar && (
            <div className="py-0.5">
              <div className="flex items-center justify-between text-[9.5px] font-mono font-semibold mb-1">
                <span className="text-emerald-400">{buyOrderFlowPct}% BUY FLOW</span>
                <span className="text-rose-400">{100 - buyOrderFlowPct}% SELL</span>
              </div>
              <div className="h-1 w-full rounded-full bg-rose-500/80 overflow-hidden flex">
                <div
                  className="h-full bg-emerald-400 transition-all duration-300"
                  style={{ width: `${buyOrderFlowPct}%` }}
                />
              </div>
            </div>
          )}

          <button
            onClick={() => triggerTrade('SELL')}
            className="w-full py-3.5 px-4 rounded-xl bg-[#FF3B5C] hover:bg-[#FF526F] active:scale-[0.98] text-white font-extrabold shadow-lg shadow-rose-500/20 transition-all flex items-center justify-between cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <ArrowDownRight className="w-5 h-5 stroke-[2.75]" />
              <div className="text-left leading-tight">
                <div className="text-[13.5px] tracking-tight">LOWER</div>
                <div className="text-[10px] font-mono font-bold opacity-85">
                  Sell • +{formatCurrency(profitAmount)}
                </div>
              </div>
            </div>
            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-black/20">
              S
            </span>
          </button>
        </div>
      </div>

      {/* Minimal Bottom Footer */}
      <div className="pt-3 mt-3 border-t border-white/[0.06] space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="flex items-center gap-1.5 text-slate-500">
            <Zap className="w-3 h-3 text-amber-400" />
            Exposure
          </span>
          <span className="font-mono font-semibold text-slate-300 tabular-nums">
            {activeTradesCount} open • {formatCurrency(totalExposure)}
          </span>
        </div>
        {showBlockchainBar && blockchain.blockHeight > 0 && (
          <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-400 pt-1 border-t border-white/[0.04]">
            <span className="flex items-center gap-1.5">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  blockchain.connected ? 'bg-amber-400' : 'bg-slate-600'
                }`}
              />
              <span>BTC #{blockchain.blockHeight.toLocaleString()}</span>
            </span>
            <span>
              {blockchain.fastestFee} sat/vB
              {blockchain.mempoolTxCount > 0
                ? ` • ${(blockchain.mempoolTxCount / 1000).toFixed(1)}k tx`
                : ''}
            </span>
          </div>
        )}
        <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
          <ShieldCheck className="w-3 h-3 shrink-0" />
          <span>Live exchange + on-chain feeds</span>
        </div>
      </div>
    </aside>
  );
});
