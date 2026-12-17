import React, { useState } from 'react';
import {
  X,
  RotateCcw,
  Trash2,
  Monitor,
  Maximize2,
  Sliders,
  Palette,
  Radio,
  Wallet,
  Keyboard,
} from 'lucide-react';
import {
  ChartStyle,
  FeedProvider,
  FeedSource,
  SessionSettings,
  ThemePresetId,
} from '../types/trading';
import { THEME_PRESETS } from '../data/assets';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: SessionSettings;
  feedSource: FeedSource;
  onUpdateSettings: (patch: Partial<SessionSettings>) => void;
  onResetSession: (newStartingBalance: number) => void;
  onClearHistoryOnly: () => void;
  isElectron: boolean;
  onToggleFullScreen: () => void;
  onToggleKiosk: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  feedSource,
  onUpdateSettings,
  onResetSession,
  onClearHistoryOnly,
  isElectron,
  onToggleFullScreen,
  onToggleKiosk,
}) => {
  const [balanceDraft, setBalanceDraft] = useState(String(settings.startingBalance));

  if (!isOpen) return null;

  const handleApplyBalanceReset = () => {
    const parsed = Math.max(100, Math.min(10_000_000, Number(balanceDraft) || 10000));
    setBalanceDraft(String(parsed));
    onResetSession(parsed);
  };

  const ToggleRow: React.FC<{
    label: string;
    description: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
  }> = ({ label, description, checked, onChange }) => (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div>
        <div className="text-xs font-semibold text-slate-200">{label}</div>
        <div className="text-[11px] text-slate-500">{description}</div>
      </div>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer shrink-0 ${
          checked ? 'bg-blue-600' : 'bg-white/15'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Local Session Settings"
        className="w-full max-w-xl max-h-[86vh] rounded-2xl bg-[#0E121B] border border-white/10 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.07]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-blue-600/20 flex items-center justify-center">
              <Sliders className="w-3.5 h-3.5 text-blue-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Session Settings</h2>
              <p className="text-[11px] text-slate-400">
                Mock balance, live exchange stream, theme skins & kiosk shortcuts
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.07] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* 1. Account & Balance */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
              <Wallet className="w-3.5 h-3.5 text-emerald-400" />
              Local Account & History
            </div>

            <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.06] space-y-3">
              <div className="flex flex-wrap items-end gap-2.5">
                <div className="flex-1 min-w-[160px]">
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Starting Mock Balance (USD)
                  </label>
                  <input
                    type="number"
                    min={100}
                    step={500}
                    value={balanceDraft}
                    onChange={(e) => setBalanceDraft(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/10 text-sm font-mono font-bold text-white outline-none focus:border-blue-500"
                  />
                </div>
                <button
                  onClick={handleApplyBalanceReset}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00D084] hover:bg-[#10E396] text-[#051811] text-xs font-bold transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Apply & Reset
                </button>
                <button
                  onClick={onClearHistoryOnly}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-rose-500/20 hover:text-rose-300 text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear History
                </button>
              </div>

              <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-slate-200">Custom Payout Rate</div>
                  <div className="text-[11px] text-slate-500">
                    Override per-asset payout percentages for training sessions
                  </div>
                </div>
                <select
                  value={settings.customPayoutPct ?? 'default'}
                  onChange={(e) =>
                    onUpdateSettings({
                      customPayoutPct:
                        e.target.value === 'default' ? null : Number(e.target.value),
                    })
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/10 text-xs font-mono text-slate-100 outline-none focus:border-blue-500"
                >
                  <option value="default">Asset Default</option>
                  <option value="80">80% Fixed</option>
                  <option value="85">85% Fixed</option>
                  <option value="90">90% Fixed</option>
                  <option value="95">95% Fixed</option>
                </select>
              </div>
            </div>
          </section>

          {/* 2. Live Free Exchange API Status */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
              <Radio className="w-3.5 h-3.5 text-emerald-400" />
              Live Free Crypto Data Feed
            </div>

            <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.06] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-slate-100">
                    100% Real Public Exchange WebSockets (Zero API Key)
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Auto-failover across Binance, Kraken WS v2, and Coinbase + live Bitcoin
                    mempool.space blockchain stream.
                  </div>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-400 text-[10.5px] font-mono font-bold uppercase">
                  {feedSource}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'auto', label: 'Auto' },
                    { id: 'binance', label: 'Binance WS' },
                    { id: 'kraken', label: 'Kraken WS' },
                    { id: 'coinbase', label: 'Coinbase WS' },
                  ] as { id: FeedProvider; label: string }[]
                ).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => onUpdateSettings({ feedProvider: p.id })}
                    className={`py-1.5 rounded-lg text-[11px] font-mono font-semibold border transition-colors cursor-pointer ${
                      settings.feedProvider === p.id
                        ? 'bg-blue-600/20 border-blue-500 text-white'
                        : 'bg-black/25 border-white/[0.06] text-slate-400 hover:text-white'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 3. Theme & Visuals */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
              <Palette className="w-3.5 h-3.5 text-purple-400" />
              Appearance & Chart Display
            </div>

            <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.06] space-y-3.5">
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(THEME_PRESETS) as ThemePresetId[]).map((id) => {
                  const preset = THEME_PRESETS[id];
                  const active = settings.theme === id;
                  return (
                    <button
                      key={id}
                      onClick={() => onUpdateSettings({ theme: id })}
                      className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-white/[0.08] border-blue-500 text-white'
                          : 'bg-black/25 border-white/[0.06] text-slate-400 hover:border-white/15'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/20"
                          style={{ backgroundColor: preset.chartBg }}
                        />
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: preset.upColor }}
                        />
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: preset.downColor }}
                        />
                      </div>
                      <div className="text-xs font-bold">{preset.name}</div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                <span className="text-xs font-semibold text-slate-200">Chart Style</span>
                <div className="flex items-center gap-1">
                  {(['candles', 'hollow', 'area'] as ChartStyle[]).map((style) => (
                    <button
                      key={style}
                      onClick={() => onUpdateSettings({ chartStyle: style })}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize transition-colors cursor-pointer ${
                        settings.chartStyle === style
                          ? 'bg-blue-600 text-white'
                          : 'bg-white/[0.05] text-slate-400 hover:text-white'
                      }`}
                    >
                      {style}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-white/[0.05]">
                <ToggleRow
                  label="Chart Gridlines"
                  description="Subtle vertical and horizontal coordinate grid"
                  checked={settings.showGrid}
                  onChange={(v) => onUpdateSettings({ showGrid: v })}
                />
                <ToggleRow
                  label="Volume Histogram"
                  description="Real exchange trade volume bars along the bottom axis"
                  checked={settings.showVolume}
                  onChange={(v) => onUpdateSettings({ showVolume: v })}
                />
                <ToggleRow
                  label="OHLC Header Legend"
                  description="Live Open, High, Low, Close and candle delta strip"
                  checked={settings.showOhlcHud}
                  onChange={(v) => onUpdateSettings({ showOhlcHud: v })}
                />
                <ToggleRow
                  label="60fps Performance & Latency HUD"
                  description="Real-time frame rate, exchange source, and stream latency"
                  checked={settings.showPerformanceHud}
                  onChange={(v) => onUpdateSettings({ showPerformanceHud: v })}
                />
                <ToggleRow
                  label="Live Exchange Order Flow Bar"
                  description="Real-time taker Buy vs Sell ratio from the live trade stream"
                  checked={settings.showSentimentBar}
                  onChange={(v) => onUpdateSettings({ showSentimentBar: v })}
                />
                <ToggleRow
                  label="Live Bitcoin Blockchain Stream"
                  description="Real-time block height, sat/vB fees & mempool via mempool.space WS"
                  checked={settings.showBlockchainBar}
                  onChange={(v) => onUpdateSettings({ showBlockchainBar: v })}
                />
                <ToggleRow
                  label="Audio Execution Cues"
                  description="Synthesized tones for order entry and win/loss expiry"
                  checked={settings.soundEnabled}
                  onChange={(v) => onUpdateSettings({ soundEnabled: v })}
                />
              </div>
            </div>
          </section>

          {/* 4. Desktop Window & Shortcuts */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
              <Keyboard className="w-3.5 h-3.5 text-amber-400" />
              Window Modes & Shortcuts
            </div>

            <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.06] space-y-2.5">
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={onToggleFullScreen}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-blue-400" />
                  Full-Screen (F11)
                </button>
                {isElectron && (
                  <button
                    onClick={onToggleKiosk}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-300 transition-colors cursor-pointer"
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    Kiosk Mode (Ctrl+Shift+K)
                  </button>
                )}
              </div>

              <div className="grid grid-cols-4 gap-1.5 text-[10.5px] font-mono">
                <div className="px-2 py-1 rounded bg-black/30 flex justify-between">
                  <span className="text-slate-400">Buy</span>
                  <kbd className="text-emerald-400 font-bold">B</kbd>
                </div>
                <div className="px-2 py-1 rounded bg-black/30 flex justify-between">
                  <span className="text-slate-400">Sell</span>
                  <kbd className="text-rose-400 font-bold">S</kbd>
                </div>
                <div className="px-2 py-1 rounded bg-black/30 flex justify-between">
                  <span className="text-slate-400">Full</span>
                  <kbd className="text-blue-400 font-bold">F11</kbd>
                </div>
                <div className="px-2 py-1 rounded bg-black/30 flex justify-between">
                  <span className="text-slate-400">Prefs</span>
                  <kbd className="text-slate-300 font-bold">,</kbd>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-white/[0.07] flex items-center justify-between bg-black/20">
          <span className="text-[11px] text-slate-500">Saved locally on this device</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
