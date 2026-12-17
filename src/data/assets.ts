import { Asset, SessionSettings, ThemePresetId } from '../types/trading';

export const ASSETS: Asset[] = [
  {
    id: 'BTCUSDT',
    symbol: 'BTC/USDT',
    baseSymbol: 'BTC',
    displayName: 'Bitcoin',
    category: 'Layer 1',
    decimals: 2,
    qtyDecimals: 4,
    defaultQty: 0.05,
    qtyStep: 0.01,
    qtyPresets: [0.01, 0.05, 0.1, 0.25],
    binanceSymbol: 'btcusdt',
    krakenSymbol: 'BTC/USD',
    coinbaseProductId: 'BTC-USD',
    badgeColor: '#F7931A',
  },
  {
    id: 'ETHUSDT',
    symbol: 'ETH/USDT',
    baseSymbol: 'ETH',
    displayName: 'Ethereum',
    category: 'Layer 1',
    decimals: 2,
    qtyDecimals: 3,
    defaultQty: 1,
    qtyStep: 0.25,
    qtyPresets: [0.25, 0.5, 1, 2],
    binanceSymbol: 'ethusdt',
    krakenSymbol: 'ETH/USD',
    coinbaseProductId: 'ETH-USD',
    badgeColor: '#627EEA',
  },
  {
    id: 'SOLUSDT',
    symbol: 'SOL/USDT',
    baseSymbol: 'SOL',
    displayName: 'Solana',
    category: 'Layer 1',
    decimals: 2,
    qtyDecimals: 2,
    defaultQty: 10,
    qtyStep: 1,
    qtyPresets: [1, 5, 10, 25],
    binanceSymbol: 'solusdt',
    krakenSymbol: 'SOL/USD',
    coinbaseProductId: 'SOL-USD',
    badgeColor: '#14F195',
  },
  {
    id: 'BNBUSDT',
    symbol: 'BNB/USDT',
    baseSymbol: 'BNB',
    displayName: 'BNB',
    category: 'Layer 1',
    decimals: 2,
    qtyDecimals: 2,
    defaultQty: 2,
    qtyStep: 0.5,
    qtyPresets: [0.5, 1, 2, 5],
    binanceSymbol: 'bnbusdt',
    krakenSymbol: 'BNB/USD',
    coinbaseProductId: 'BTC-USD',
    badgeColor: '#F3BA2F',
  },
  {
    id: 'XRPUSDT',
    symbol: 'XRP/USDT',
    baseSymbol: 'XRP',
    displayName: 'XRP',
    category: 'Payments',
    decimals: 4,
    qtyDecimals: 0,
    defaultQty: 500,
    qtyStep: 100,
    qtyPresets: [100, 500, 1000, 2500],
    binanceSymbol: 'xrpusdt',
    krakenSymbol: 'XRP/USD',
    coinbaseProductId: 'XRP-USD',
    badgeColor: '#38BDF8',
  },
  {
    id: 'DOGEUSDT',
    symbol: 'DOGE/USDT',
    baseSymbol: 'DOGE',
    displayName: 'Dogecoin',
    category: 'Meme',
    decimals: 5,
    qtyDecimals: 0,
    defaultQty: 2000,
    qtyStep: 500,
    qtyPresets: [500, 1000, 2500, 5000],
    binanceSymbol: 'dogeusdt',
    krakenSymbol: 'DOGE/USD',
    coinbaseProductId: 'DOGE-USD',
    badgeColor: '#EAB308',
  },
  {
    id: 'AVAXUSDT',
    symbol: 'AVAX/USDT',
    baseSymbol: 'AVAX',
    displayName: 'Avalanche',
    category: 'Layer 1',
    decimals: 2,
    qtyDecimals: 1,
    defaultQty: 50,
    qtyStep: 10,
    qtyPresets: [10, 25, 50, 100],
    binanceSymbol: 'avaxusdt',
    krakenSymbol: 'AVAX/USD',
    coinbaseProductId: 'AVAX-USD',
    badgeColor: '#E84142',
  },
  {
    id: 'LINKUSDT',
    symbol: 'LINK/USDT',
    baseSymbol: 'LINK',
    displayName: 'Chainlink',
    category: 'DeFi',
    decimals: 3,
    qtyDecimals: 1,
    defaultQty: 50,
    qtyStep: 10,
    qtyPresets: [10, 25, 50, 100],
    binanceSymbol: 'linkusdt',
    krakenSymbol: 'LINK/USD',
    coinbaseProductId: 'LINK-USD',
    badgeColor: '#3B82F6',
  },
];

export interface ThemeTokens {
  id: ThemePresetId;
  isDark: boolean;
  name: string;
  appBg: string;
  surface: string;
  surfaceSubtle: string;
  surfaceHover: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  chartBg: string;
  chartGrid: string;
  chartText: string;
  crosshairLabelBg: string;
  overlayPillBg: string;
  overlayText: string;
  upColor: string;
  downColor: string;
  accent: string;
}

export const THEME_PRESETS: Record<ThemePresetId, ThemeTokens> = {
  dark: {
    id: 'dark',
    isDark: true,
    name: 'Dark',
    appBg: '#090C12',
    surface: '#0E121A',
    surfaceSubtle: '#151B27',
    surfaceHover: '#1C2434',
    border: '#1F2737',
    textPrimary: '#F1F5F9',
    textSecondary: '#94A3B8',
    textMuted: '#64748B',
    chartBg: '#090C12',
    chartGrid: 'rgba(148, 163, 184, 0.06)',
    chartText: '#7C8BA1',
    crosshairLabelBg: '#1E293B',
    overlayPillBg: '#0E121A',
    overlayText: '#F8FAFC',
    upColor: '#0ECB81',
    downColor: '#F6465D',
    accent: '#2563EB',
  },
  light: {
    id: 'light',
    isDark: false,
    name: 'Light',
    appBg: '#F8FAFC',
    surface: '#FFFFFF',
    surfaceSubtle: '#F1F5F9',
    surfaceHover: '#E2E8F0',
    border: '#E2E8F0',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#64748B',
    chartBg: '#FFFFFF',
    chartGrid: 'rgba(15, 23, 42, 0.06)',
    chartText: '#64748B',
    crosshairLabelBg: '#0F172A',
    overlayPillBg: '#FFFFFF',
    overlayText: '#0F172A',
    upColor: '#059669',
    downColor: '#E11D48',
    accent: '#2563EB',
  },
};

export function resolveTheme(id: string | undefined): ThemeTokens {
  return id === 'light' ? THEME_PRESETS.light : THEME_PRESETS.dark;
}

export const DEFAULT_SETTINGS: SessionSettings = {
  startingBalance: 10000,
  chartStyle: 'candles',
  showGrid: true,
  showVolume: true,
  showOhlcHud: true,
  showPerformanceHud: true,
  showSentimentBar: false,
  showBlockchainBar: false,
  soundEnabled: false,
  theme: 'dark',
  feedProvider: 'auto',
};

export function formatPrice(price: number, decimals: number): string {
  if (!Number.isFinite(price) || price <= 0) return '—';
  return price.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatQty(qty: number, decimals: number): string {
  if (!Number.isFinite(qty)) return '0';
  return Number(qty.toFixed(decimals)).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

export function formatCurrency(amount: number, showSign = false): string {
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (amount < 0) return `-$${formatted}`;
  if (showSign && amount > 0) return `+$${formatted}`;
  return `$${formatted}`;
}

export function formatCompactVolume(vol: number): string {
  if (!Number.isFinite(vol) || vol <= 0) return '—';
  if (vol >= 1e9) return `$${(vol / 1e9).toFixed(2)}B`;
  if (vol >= 1e6) return `$${(vol / 1e6).toFixed(1)}M`;
  if (vol >= 1e3) return `$${(vol / 1e3).toFixed(1)}K`;
  return `$${vol.toFixed(0)}`;
}
