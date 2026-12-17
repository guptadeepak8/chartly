import React, { useState } from 'react';
import { X, Sun, Moon } from 'lucide-react';
import {
  ChartStyle,
  FeedProvider,
  FeedSource,
  SessionSettings,
  ThemePresetId,
} from '../types/trading';
import { ThemeTokens } from '../data/assets';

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
  theme: ThemeTokens;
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
  theme,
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
    checked: boolean;
    onChange: (checked: boolean) => void;
  }> = ({ label, checked, onChange }) => (
    <label className="flex items-center justify-between py-2 cursor-pointer text-xs">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 accent-blue-600 cursor-pointer"
      />
    </label>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        className="w-full max-w-md max-h-[85vh] rounded-xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: theme.surface,
          borderColor: theme.border,
          color: theme.textPrimary,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-4 py-3 border-b"
          style={{ borderColor: theme.border }}
        >
          <h2 className="text-sm font-bold">Settings</h2>
          <button
            onClick={onClose}
            className="p-1 rounded cursor-pointer"
            style={{ color: theme.textSecondary }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
          {/* Theme */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold" style={{ color: theme.textSecondary }}>
              Theme
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'dark', label: 'Dark', icon: Moon },
                  { id: 'light', label: 'White / Light', icon: Sun },
                ] as { id: ThemePresetId; label: string; icon: typeof Moon }[]
              ).map((item) => {
                const Icon = item.icon;
                const active = settings.theme === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onUpdateSettings({ theme: item.id })}
                    className="flex items-center justify-center gap-2 py-2 rounded-md border font-semibold cursor-pointer"
                    style={{
                      backgroundColor: active ? theme.accent : theme.surfaceSubtle,
                      borderColor: active ? theme.accent : theme.border,
                      color: active ? '#FFFFFF' : theme.textPrimary,
                    }}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Account */}
          <div className="space-y-2 pt-3 border-t" style={{ borderColor: theme.border }}>
            <div className="text-[11px] font-semibold" style={{ color: theme.textSecondary }}>
              Balance & History
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={100}
                step={500}
                value={balanceDraft}
                onChange={(e) => setBalanceDraft(e.target.value)}
                className="flex-1 px-3 py-1.5 rounded-md border font-mono font-semibold outline-none"
                style={{
                  backgroundColor: theme.surfaceSubtle,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                }}
              />
              <button
                onClick={handleApplyBalanceReset}
                className="px-3 py-1.5 rounded-md font-semibold text-white cursor-pointer"
                style={{ backgroundColor: theme.accent }}
              >
                Reset
              </button>
              <button
                onClick={onClearHistoryOnly}
                className="px-3 py-1.5 rounded-md border font-medium cursor-pointer"
                style={{ borderColor: theme.border, color: theme.textSecondary }}
              >
                Clear
              </button>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span style={{ color: theme.textSecondary }}>Payout %</span>
              <select
                value={settings.customPayoutPct ?? 'default'}
                onChange={(e) =>
                  onUpdateSettings({
                    customPayoutPct:
                      e.target.value === 'default' ? null : Number(e.target.value),
                  })
                }
                className="px-2.5 py-1 rounded-md border font-mono outline-none"
                style={{
                  backgroundColor: theme.surfaceSubtle,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                }}
              >
                <option value="default">Default</option>
                <option value="80">80%</option>
                <option value="85">85%</option>
                <option value="90">90%</option>
                <option value="95">95%</option>
              </select>
            </div>
          </div>

          {/* Market Feed */}
          <div className="space-y-2 pt-3 border-t" style={{ borderColor: theme.border }}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold" style={{ color: theme.textSecondary }}>
                Price Feed
              </span>
              <span className="text-[10.5px] font-mono uppercase" style={{ color: theme.upColor }}>
                {feedSource}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 'binance', label: 'Binance' },
                  { id: 'kraken', label: 'Kraken' },
                  { id: 'coinbase', label: 'Coinbase' },
                ] as { id: FeedProvider; label: string }[]
              ).map((p) => {
                const active = settings.feedProvider === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => onUpdateSettings({ feedProvider: p.id })}
                    className="py-1.5 rounded-md border font-mono text-[11px] font-medium cursor-pointer"
                    style={{
                      backgroundColor: active ? theme.accent : theme.surfaceSubtle,
                      borderColor: active ? theme.accent : theme.border,
                      color: active ? '#FFFFFF' : theme.textSecondary,
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chart Display */}
          <div className="space-y-2 pt-3 border-t" style={{ borderColor: theme.border }}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold" style={{ color: theme.textSecondary }}>
                Chart Style
              </span>
              <div className="flex gap-1">
                {(['candles', 'hollow', 'area'] as ChartStyle[]).map((style) => {
                  const active = settings.chartStyle === style;
                  return (
                    <button
                      key={style}
                      onClick={() => onUpdateSettings({ chartStyle: style })}
                      className="px-2.5 py-1 rounded text-[11px] font-medium capitalize cursor-pointer"
                      style={{
                        backgroundColor: active ? theme.accent : theme.surfaceSubtle,
                        color: active ? '#FFFFFF' : theme.textSecondary,
                      }}
                    >
                      {style}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="divide-y" style={{ borderColor: theme.border }}>
              <ToggleRow
                label="Gridlines"
                checked={settings.showGrid}
                onChange={(v) => onUpdateSettings({ showGrid: v })}
              />
              <ToggleRow
                label="Volume"
                checked={settings.showVolume}
                onChange={(v) => onUpdateSettings({ showVolume: v })}
              />
              <ToggleRow
                label="OHLC Header"
                checked={settings.showOhlcHud}
                onChange={(v) => onUpdateSettings({ showOhlcHud: v })}
              />
              <ToggleRow
                label="FPS Counter"
                checked={settings.showPerformanceHud}
                onChange={(v) => onUpdateSettings({ showPerformanceHud: v })}
              />
              <ToggleRow
                label="Buy / Sell Flow Bar"
                checked={settings.showSentimentBar}
                onChange={(v) => onUpdateSettings({ showSentimentBar: v })}
              />
              <ToggleRow
                label="BTC Block Height"
                checked={settings.showBlockchainBar}
                onChange={(v) => onUpdateSettings({ showBlockchainBar: v })}
              />
              <ToggleRow
                label="Sound"
                checked={settings.soundEnabled}
                onChange={(v) => onUpdateSettings({ soundEnabled: v })}
              />
            </div>
          </div>

          {/* Window */}
          <div className="flex flex-wrap gap-2 pt-3 border-t" style={{ borderColor: theme.border }}>
            <button
              onClick={onToggleFullScreen}
              className="px-3 py-1.5 rounded-md border font-mono text-[11px] cursor-pointer"
              style={{ borderColor: theme.border, backgroundColor: theme.surfaceSubtle }}
            >
              Full-Screen (F11)
            </button>
            {isElectron && (
              <button
                onClick={onToggleKiosk}
                className="px-3 py-1.5 rounded-md border font-mono text-[11px] cursor-pointer"
                style={{ borderColor: theme.border, backgroundColor: theme.surfaceSubtle }}
              >
                Kiosk (Ctrl+Shift+K)
              </button>
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          className="px-4 py-2.5 border-t flex justify-end"
          style={{ borderColor: theme.border }}
        >
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-md text-xs font-semibold text-white cursor-pointer"
            style={{ backgroundColor: theme.accent }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
