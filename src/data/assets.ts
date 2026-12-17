import { Asset, SessionSettings, ThemePresetId } from '../types/trading';

export const ASSETS: Asset[] = [
  {
    id: 'BTCUSDT',
    symbol: 'BTC/USDT',
    baseSymbol: 'BTC',
    displayName: 'Bitcoin',
    category: 'Layer 1',
    payoutPct: 92,
    decimals: 2,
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
    payoutPct: 91,
    decimals: 2,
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
    payoutPct: 90,
    decimals: 2,
    binanceSymbol: 'solusdt',
    krakenSymbol: 'SOL/USD',
    coinbaseProductId: 'SOL-USD',
    badgeColor: '#14F195',
  },
  {
    id: 'BNBUSDT',
    symbol: 'BNB/USDT',
    baseSymbol: 'BNB',
    displayName: 'BNB Chain',
    category: 'Layer 1',
    payoutPct: 89,
    decimals: 2,
    binanceSymbol: 'bnbusdt',
    krakenSymbol: 'BNB/USD',
    coinbaseProductId: 'BTC-USD',
    badgeColor: '#F3BA2F',
  },
  {
    id: 'XRPUSDT',
    symbol: 'XRP/USDT',
    baseSymbol: 'XRP',
    displayName: 'Ripple XRP',
    category: 'Payments',
    payoutPct: 88,
    decimals: 4,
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
    payoutPct: 87,
    decimals: 5,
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
    payoutPct: 88,
    decimals: 2,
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
    payoutPct: 88,
    decimals: 3,
    binanceSymbol: 'linkusdt',
    krakenSymbol: 'LINK/USD',
    coinbaseProductId: 'LINK-USD',
    badgeColor: '#3B82F6',
  },
];

export interface ThemeTokens {
  id: ThemePresetId;
  name: string;
  description: string;
  appBg: string;
  surface: string;
  surfaceSubtle: string;
  border: string;
  chartBg: string;
  chartGrid: string;
  chartText: string;
  upColor: string;
  downColor: string;
  accent: string;
}

export const THEME_PRESETS: Record<ThemePresetId, ThemeTokens> = {
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Desk',
    description: 'Ultra-crisp deep black with razor-thin hairlines & neon emerald/crimson',
    appBg: '#070A0F',
    surface: '#0C1018',
    surfaceSubtle: '#121824',
    border: 'rgba(255, 255, 255, 0.065)',
    chartBg: '#080C12',
    chartGrid: 'rgba(148, 163, 184, 0.055)',
    chartText: '#64748B',
    upColor: '#00D084',
    downColor: '#FF3B5C',
    accent: '#3B82F6',
  },
  midnight: {
    id: 'midnight',
    name: 'Hyper Midnight',
    description: 'Deep institutional indigo-navy inspired by pro derivatives terminals',
    appBg: '#060914',
    surface: '#0B1021',
    surfaceSubtle: '#121A33',
    border: 'rgba(129, 140, 248, 0.11)',
    chartBg: '#070B18',
    chartGrid: 'rgba(99, 132, 210, 0.065)',
    chartText: '#7589AD',
    upColor: '#10B981',
    downColor: '#F43F5E',
    accent: '#6366F1',
  },
  carbon: {
    id: 'carbon',
    name: 'Carbon Matte',
    description: 'Pure neutral dark graphite for zero eye strain',
    appBg: '#0B0C0E',
    surface: '#111317',
    surfaceSubtle: '#181B21',
    border: 'rgba(255, 255, 255, 0.075)',
    chartBg: '#0D0F12',
    chartGrid: 'rgba(226, 232, 240, 0.05)',
    chartText: '#78808E',
    upColor: '#22C55E',
    downColor: '#EF4444',
    accent: '#0EA5E9',
  },
};

export const DEFAULT_SETTINGS: SessionSettings = {
  startingBalance: 10000,
  chartStyle: 'candles',
  showGrid: true,
  showVolume: true,
  showOhlcHud: true,
  showPerformanceHud: true,
  showSentimentBar: true,
  showBlockchainBar: true,
  soundEnabled: true,
  theme: 'obsidian',
  feedProvider: 'auto',
  customPayoutPct: null,
};

export const DURATION_PRESETS = [5, 15, 30, 60, 180, 300];
export const AMOUNT_PRESETS = [10, 25, 50, 100, 250, 500];

export function formatPrice(price: number, decimals: number): string {
  if (!Number.isFinite(price) || price <= 0) return '—';
  return price.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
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

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
