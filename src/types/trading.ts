export type AssetCategory = 'Layer 1' | 'DeFi' | 'Payments' | 'Meme';

export interface Asset {
  id: string;
  symbol: string;
  baseSymbol: string;
  displayName: string;
  category: AssetCategory;
  payoutPct: number;
  decimals: number;
  binanceSymbol: string; // e.g. 'btcusdt'
  krakenSymbol: string; // e.g. 'BTC/USD'
  coinbaseProductId: string; // e.g. 'BTC-USD'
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

export type TradeDirection = 'BUY' | 'SELL';

export interface ActiveTrade {
  id: string;
  assetId: string;
  symbol: string;
  direction: TradeDirection;
  amount: number;
  payoutPct: number;
  entryPrice: number;
  entryTime: number; // ms timestamp
  expiryTime: number; // ms timestamp
  durationSec: number;
}

export type TradeOutcome = 'WIN' | 'LOSS' | 'TIE';

export interface SettledTrade {
  id: string;
  assetId: string;
  symbol: string;
  direction: TradeDirection;
  amount: number;
  payoutPct: number;
  entryPrice: number;
  closePrice: number;
  entryTime: number;
  expiryTime: number;
  durationSec: number;
  outcome: TradeOutcome;
  pnl: number;
  returnAmount: number;
}

export type ChartStyle = 'candles' | 'hollow' | 'area';
export type ThemePresetId = 'obsidian' | 'midnight' | 'carbon';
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
  customPayoutPct: number | null;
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
  isBuyOrder: boolean; // True when taker bought (bullish market order)
  timestampMs: number;
  candle: Candle;
  isNewCandle: boolean;
  source: FeedSource;
  latencyMs: number;
}
