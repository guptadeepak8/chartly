export type AssetCategory = 'Layer 1' | 'DeFi' | 'Payments' | 'Meme';

export interface Asset {
  id: string;
  symbol: string;
  baseSymbol: string;
  displayName: string;
  category: AssetCategory;
  decimals: number;
  qtyDecimals: number;
  defaultQty: number;
  qtyStep: number;
  qtyPresets: number[];
  binanceSymbol: string;
  krakenSymbol: string;
  coinbaseProductId: string;
  badgeColor: string;
}

export type Timeframe = '5s' | '15s' | '30s' | '1m' | '5m' | '15m';

export const TIMEFRAME_SECONDS: Record<Timeframe, number> = {
  '5s': 5,
  '15s': 15,
  '30s': 30,
  '1m': 60,
  '5m': 300,
  '15m': 900,
};

export interface Candle {
  time: number; // Unix timestamp in seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Position {
  assetId: string;
  symbol: string;
  baseSymbol: string;
  qty: number;
  avgEntryPrice: number;
  openedAt: number; // ms timestamp
}

export interface ClosedTrade {
  id: string;
  assetId: string;
  symbol: string;
  baseSymbol: string;
  qty: number;
  buyPrice: number;
  sellPrice: number;
  pnl: number;
  pnlPct: number;
  closedAt: number;
}

export type ChartStyle = 'candles' | 'hollow' | 'area';
export type ThemePresetId = 'dark' | 'light';
export type FeedProvider = 'auto' | 'binance' | 'kraken' | 'coinbase';
export type FeedSource = 'binance' | 'binance-us' | 'kraken' | 'coinbase' | 'connecting' | 'error';

export interface SessionSettings {
  startingBalance: number;
  chartStyle: ChartStyle;
  showGrid: boolean;
  showVolume: boolean;
  showOhlcHud: boolean;
  showPerformanceHud: boolean;
  showSentimentBar: boolean;
  showBlockchainBar: boolean;
  soundEnabled: boolean;
  theme: ThemePresetId;
  feedProvider: FeedProvider;
}

export interface BlockchainSnapshot {
  blockHeight: number;
  fastestFee: number;
  mempoolTxCount: number;
  connected: boolean;
}

export interface TickerSnapshot {
  assetId: string;
  price: number;
  changePct24h: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  updatedAt: number;
}

export interface MarketTickEvent {
  assetId: string;
  price: number;
  quantity: number;
  isBuyOrder: boolean;
  timestampMs: number;
  candle: Candle;
  isNewCandle: boolean;
  source: FeedSource;
  latencyMs: number;
}
