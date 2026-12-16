import {
  Asset,
  Candle,
  FeedSource,
  MarketTickEvent,
  TickerSnapshot,
  Timeframe,
  TIMEFRAME_SECONDS,
} from '../types/trading';

/**
 * Pluggable Market Data Adapter interface.
 * Uses 100% free, real-time public crypto exchange APIs (no API keys, no synthetic data):
 *   1. Binance Public REST + WebSocket (primary, includes real 1s klines for sub-minute timeframes)
 *   2. Binance US Public REST + WebSocket (automatic fallback if binance.com is geo-restricted)
 *   3. Coinbase Exchange Public REST + WebSocket (secondary fallback)
 */
export interface MarketFeedAdapter {
  readonly name: string;
  connect(
    asset: Asset,
    timeframe: Timeframe,
    onHistory: (candles: Candle[], source: FeedSource) => void,
    onTick: (event: MarketTickEvent) => void,
    onStatusChange?: (source: FeedSource, message?: string) => void
  ): void;
  disconnect(): void;
}

interface ExchangeEndpoint {
  source: 'binance' | 'binance-us';
  restBase: string;
  wsBase: string;
}

const BINANCE_ENDPOINTS: ExchangeEndpoint[] = [
  {
    source: 'binance',
    restBase: 'https://api.binance.com/api/v3',
    wsBase: 'wss://stream.binance.com:9443',
  },
  {
    source: 'binance-us',
    restBase: 'https://api.binance.us/api/v3',
    wsBase: 'wss://stream.binance.us:9443',
  },
];

function roundToDecimals(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

function aggregate1sCandles(rawKlines: unknown[][], tfSec: number, decimals: number): Candle[] {
  const buckets = new Map<number, Candle>();

  for (const k of rawKlines) {
    const sec = Math.floor(Number(k[0]) / 1000);
    const bucket = Math.floor(sec / tfSec) * tfSec;
    const o = roundToDecimals(Number(k[1]), decimals);
    const h = roundToDecimals(Number(k[2]), decimals);
    const l = roundToDecimals(Number(k[3]), decimals);
    const c = roundToDecimals(Number(k[4]), decimals);
    const v = Number(k[5]) || 0;

    const existing = buckets.get(bucket);
    if (!existing) {
      buckets.set(bucket, { time: bucket, open: o, high: h, low: l, close: c, volume: v });
    } else {
      existing.high = Math.max(existing.high, h);
      existing.low = Math.min(existing.low, l);
      existing.close = c;
      existing.volume = Number((existing.volume + v).toFixed(4));
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}

async function fetchWithTimeout(url: string, signal: AbortSignal, timeoutMs = 4500): Promise<Response> {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal.addEventListener('abort', onAbort, { once: true });
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
    signal.removeEventListener('abort', onAbort);
  }
}

/**
 * 100% Real-Time Free Crypto Market Feed (Binance -> Binance US -> Coinbase Exchange)
 */
export class LiveCryptoMarketFeed implements MarketFeedAdapter {
  readonly name = 'Free Live Crypto Exchange Feed (Binance / Coinbase)';

  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private abortController: AbortController | null = null;
  private activeCandle: Candle | null = null;
  private destroyed = false;

  connect(
    asset: Asset,
    timeframe: Timeframe,
    onHistory: (candles: Candle[], source: FeedSource) => void,
    onTick: (event: MarketTickEvent) => void,
    onStatusChange?: (source: FeedSource, message?: string) => void
  ): void {
    this.disconnect();
    this.destroyed = false;
    this.abortController = new AbortController();

    onStatusChange?.('connecting');
    this.bootstrapLiveFeed(asset, timeframe, onHistory, onTick, onStatusChange);
  }

  private async bootstrapLiveFeed(
    asset: Asset,
    timeframe: Timeframe,
    onHistory: (candles: Candle[], source: FeedSource) => void,
    onTick: (event: MarketTickEvent) => void,
    onStatusChange?: (source: FeedSource, message?: string) => void
  ): Promise<void> {
    const signal = this.abortController!.signal;
    const symbolUpper = asset.binanceSymbol.toUpperCase();
    const tfSec = TIMEFRAME_SECONDS[timeframe];

    // 1. Try Binance Global then Binance US for real historical OHLCV candles
    for (const endpoint of BINANCE_ENDPOINTS) {
      if (this.destroyed) return;
      try {
        let candles: Candle[] = [];

        if (timeframe === '5s' || timeframe === '15s' || timeframe === '30s') {
          // Real 1-second exchange klines aggregated into exact 5s/15s/30s candles
          const batchCount = timeframe === '5s' ? 1 : 2;
          const nowMs = Date.now();
          const urls: string[] = [];
          for (let b = 0; b < batchCount; b++) {
            const endTime = nowMs - b * 1000 * 1000;
            urls.push(
              `${endpoint.restBase}/klines?symbol=${symbolUpper}&interval=1s&limit=1000&endTime=${endTime}`
            );
          }

          const responses = await Promise.all(urls.map((u) => fetchWithTimeout(u, signal, 4500)));
          if (!responses.every((r) => r.ok)) continue;
          const batches = (await Promise.all(responses.map((r) => r.json()))) as unknown[][][];
          const merged = batches.reverse().flat();
          candles = aggregate1sCandles(merged, tfSec, asset.decimals);
        } else {
          const url = `${endpoint.restBase}/klines?symbol=${symbolUpper}&interval=${timeframe}&limit=200`;
          const res = await fetchWithTimeout(url, signal, 4500);
          if (!res.ok) continue;
          const raw = (await res.json()) as unknown[][];
          candles = raw.map((k) => ({
            time: Math.floor(Number(k[0]) / 1000),
            open: roundToDecimals(Number(k[1]), asset.decimals),
            high: roundToDecimals(Number(k[2]), asset.decimals),
            low: roundToDecimals(Number(k[3]), asset.decimals),
            close: roundToDecimals(Number(k[4]), asset.decimals),
            volume: Number(Number(k[5]).toFixed(4)),
          }));
        }

        if (this.destroyed) return;
        if (candles.length > 0) {
          this.activeCandle = { ...candles[candles.length - 1] };
          onHistory(candles, endpoint.source);
          onStatusChange?.(endpoint.source);
          this.openBinanceTradeStream(endpoint, asset, tfSec, onTick, onStatusChange);
          return;
        }
      } catch {
        // Try next real exchange endpoint
      }
    }

    // 2. Fallback to Coinbase Exchange Public API (free, no key)
    if (this.destroyed) return;
    try {
      const granularity = tfSec >= 900 ? 900 : tfSec >= 300 ? 300 : 60;
      const url = `https://api.exchange.coinbase.com/products/${asset.coinbaseProductId}/candles?granularity=${granularity}`;
      const res = await fetchWithTimeout(url, signal, 5000);
      if (res.ok) {
        const raw = (await res.json()) as number[][];
        // Coinbase format: [time, low, high, open, close, volume] descending
        const candles: Candle[] = raw
          .slice(0, 180)
          .reverse()
          .map((k) => ({
            time: Math.floor(Number(k[0])),
            open: roundToDecimals(Number(k[3]), asset.decimals),
            high: roundToDecimals(Number(k[2]), asset.decimals),
            low: roundToDecimals(Number(k[1]), asset.decimals),
            close: roundToDecimals(Number(k[4]), asset.decimals),
            volume: Number(Number(k[5]).toFixed(4)),
          }));

        if (this.destroyed) return;
        if (candles.length > 0) {
          this.activeCandle = { ...candles[candles.length - 1] };
          onHistory(candles, 'coinbase');
          onStatusChange?.('coinbase');
          this.openCoinbaseStream(asset, tfSec, onTick, onStatusChange);
          return;
        }
      }
    } catch {
      // Handled below
    }

    if (!this.destroyed) {
      onStatusChange?.('error', 'Unable to reach live crypto exchanges. Check internet connection.');
    }
  }

  private openBinanceTradeStream(
    endpoint: ExchangeEndpoint,
    asset: Asset,
    tfSec: number,
    onTick: (event: MarketTickEvent) => void,
    onStatusChange?: (source: FeedSource, message?: string) => void
  ): void {
    this.closeWsOnly();
    if (this.destroyed) return;

    const ws = new WebSocket(`${endpoint.wsBase}/ws/${asset.binanceSymbol}@trade`);
    this.ws = ws;

    ws.onopen = () => {
      if (!this.destroyed) onStatusChange?.(endpoint.source);
    };

    ws.onmessage = (evt) => {
      if (this.destroyed) return;
      try {
        // Binance trade payload: { p: price, q: qty, T: tradeTimeMs, m: isBuyerMaker }
        const data = JSON.parse(evt.data as string) as {
          p?: string;
          q?: string;
          T?: number;
          m?: boolean;
        };
        const price = Number(data.p);
        if (!Number.isFinite(price) || price <= 0) return;

        const nowMs = Date.now();
        const tradeMs = data.T ? Number(data.T) : nowMs;
        const latencyMs = Math.max(5, Math.min(999, Math.abs(nowMs - tradeMs)));
        const quantity = Number(data.q) || 0;
        // m === false means taker was BUYER (market buy); m === true means taker was SELLER
        const isBuyOrder = data.m === false;

        this.processTick(
          asset,
          tfSec,
          price,
          quantity,
          isBuyOrder,
          nowMs,
          endpoint.source,
          latencyMs,
          onTick
        );
      } catch {
        // Ignore malformed frame
      }
    };

    ws.onclose = () => {
      if (this.destroyed) return;
      onStatusChange?.('connecting');
      this.reconnectTimer = window.setTimeout(() => {
        if (!this.destroyed) {
          this.openBinanceTradeStream(endpoint, asset, tfSec, onTick, onStatusChange);
        }
      }, 2000);
    };
  }

  private openCoinbaseStream(
    asset: Asset,
    tfSec: number,
    onTick: (event: MarketTickEvent) => void,
    onStatusChange?: (source: FeedSource, message?: string) => void
  ): void {
    this.closeWsOnly();
    if (this.destroyed) return;

    const ws = new WebSocket('wss://ws-feed.exchange.coinbase.com');
    this.ws = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'subscribe',
          product_ids: [asset.coinbaseProductId],
          channels: ['matches'],
        })
      );
      onStatusChange?.('coinbase');
    };

    ws.onmessage = (evt) => {
      if (this.destroyed) return;
      try {
        const data = JSON.parse(evt.data as string) as {
          type?: string;
          price?: string;
          size?: string;
          side?: string;
          time?: string;
        };
        if (data.type !== 'match' && data.type !== 'last_match') return;
        const price = Number(data.price);
        if (!Number.isFinite(price) || price <= 0) return;

        const nowMs = Date.now();
        const eventMs = data.time ? Date.parse(data.time) : nowMs;
        const latencyMs = Math.max(10, Math.min(999, Math.abs(nowMs - eventMs)));
        this.processTick(
          asset,
          tfSec,
          price,
          Number(data.size) || 0,
          data.side === 'buy',
          nowMs,
          'coinbase',
          latencyMs,
          onTick
        );
      } catch {
        // Ignore
      }
    };

    ws.onclose = () => {
      if (this.destroyed) return;
      this.reconnectTimer = window.setTimeout(() => {
        if (!this.destroyed) {
          this.openCoinbaseStream(asset, tfSec, onTick, onStatusChange);
        }
      }, 2500);
    };
  }

  private processTick(
    asset: Asset,
    tfSec: number,
    rawPrice: number,
    quantity: number,
    isBuyOrder: boolean,
    timestampMs: number,
    source: FeedSource,
    latencyMs: number,
    onTick: (event: MarketTickEvent) => void
  ): void {
    const price = roundToDecimals(rawPrice, asset.decimals);
    const bucketSec = Math.floor(timestampMs / 1000 / tfSec) * tfSec;
    let isNewCandle = false;

    if (!this.activeCandle || bucketSec > this.activeCandle.time) {
      isNewCandle = true;
      const openPrice = this.activeCandle ? this.activeCandle.close : price;
      this.activeCandle = {
        time: bucketSec,
        open: openPrice,
        high: Math.max(openPrice, price),
        low: Math.min(openPrice, price),
        close: price,
        volume: Number(quantity.toFixed(4)),
      };
    } else {
      this.activeCandle = {
        ...this.activeCandle,
        high: Math.max(this.activeCandle.high, price),
        low: Math.min(this.activeCandle.low, price),
        close: price,
        volume: Number((this.activeCandle.volume + quantity).toFixed(4)),
      };
    }

    onTick({
      assetId: asset.id,
      price,
      quantity,
      isBuyOrder,
      timestampMs,
      candle: { ...this.activeCandle },
      isNewCandle,
      source,
      latencyMs,
    });
  }

  private closeWsOnly(): void {
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onerror = null;
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
  }

  disconnect(): void {
    this.destroyed = true;
    this.closeWsOnly();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.activeCandle = null;
  }
}

/**
 * Real-Time Multi-Asset Live Ticker Stream (1 single free Binance combined WebSocket + 24hr REST snapshot).
 * Keeps every top-bar asset tab & asset picker row 100% live with zero fake prices.
 */
export class CryptoMultiTickerStream {
  private ws: WebSocket | null = null;
  private destroyed = false;
  private reconnectTimer: number | null = null;

  start(assets: Asset[], onUpdate: (patch: Record<string, TickerSnapshot>) => void): void {
    this.stop();
    this.destroyed = false;

    const bySymbol = new Map(assets.map((a) => [a.binanceSymbol.toUpperCase(), a]));
    const symbolsParam = encodeURIComponent(
      JSON.stringify(assets.map((a) => a.binanceSymbol.toUpperCase()))
    );

    // 1. Fetch instant 24h snapshot for all 8 pairs from Binance REST
    (async () => {
      for (const ep of BINANCE_ENDPOINTS) {
        if (this.destroyed) return;
        try {
          const res = await fetch(`${ep.restBase}/ticker/24hr?symbols=${symbolsParam}`);
          if (!res.ok) continue;
          const rows = (await res.json()) as Array<{
            symbol: string;
            lastPrice: string;
            priceChangePercent: string;
            highPrice: string;
            lowPrice: string;
            quoteVolume: string;
          }>;
          if (this.destroyed) return;

          const patch: Record<string, TickerSnapshot> = {};
          for (const row of rows) {
            const asset = bySymbol.get(row.symbol);
            if (!asset) continue;
            patch[asset.id] = {
              assetId: asset.id,
              price: roundToDecimals(Number(row.lastPrice), asset.decimals),
              changePct24h: Number(row.priceChangePercent) || 0,
              high24h: roundToDecimals(Number(row.highPrice), asset.decimals),
              low24h: roundToDecimals(Number(row.lowPrice), asset.decimals),
              volume24h: Number(row.quoteVolume) || 0,
              updatedAt: Date.now(),
            };
          }
          onUpdate(patch);
          this.openCombinedMiniTicker(ep, assets, bySymbol, onUpdate);
          return;
        } catch {
          // Try next endpoint
        }
      }
    })();
  }

  private openCombinedMiniTicker(
    ep: ExchangeEndpoint,
    assets: Asset[],
    bySymbol: Map<string, Asset>,
    onUpdate: (patch: Record<string, TickerSnapshot>) => void
  ): void {
    if (this.destroyed) return;
    const streams = assets.map((a) => `${a.binanceSymbol}@miniTicker`).join('/');
    const ws = new WebSocket(`${ep.wsBase}/stream?streams=${streams}`);
    this.ws = ws;

    // Buffer updates and flush at most once every 300ms so React never thrashes!
    let pending: Record<string, TickerSnapshot> = {};
    let flushTimer: number | null = null;

    ws.onmessage = (evt) => {
      if (this.destroyed) return;
      try {
        const msg = JSON.parse(evt.data as string) as {
          data?: { s?: string; c?: string; o?: string; h?: string; l?: string; q?: string };
        };
        const d = msg.data;
        if (!d?.s) return;
        const asset = bySymbol.get(d.s);
        if (!asset) return;

        const price = roundToDecimals(Number(d.c), asset.decimals);
        const open24h = Number(d.o) || price;
        const changePct24h = open24h > 0 ? ((price - open24h) / open24h) * 100 : 0;

        pending[asset.id] = {
          assetId: asset.id,
          price,
          changePct24h,
          high24h: roundToDecimals(Number(d.h), asset.decimals),
          low24h: roundToDecimals(Number(d.l), asset.decimals),
          volume24h: Number(d.q) || 0,
          updatedAt: Date.now(),
        };

        if (flushTimer === null) {
          flushTimer = window.setTimeout(() => {
            flushTimer = null;
            if (Object.keys(pending).length > 0 && !this.destroyed) {
              const batch = pending;
              pending = {};
              onUpdate(batch);
            }
          }, 300);
        }
      } catch {
        // Ignore
      }
    };

    ws.onclose = () => {
      if (flushTimer !== null) window.clearTimeout(flushTimer);
      if (!this.destroyed) {
        this.reconnectTimer = window.setTimeout(() => {
          this.openCombinedMiniTicker(ep, assets, bySymbol, onUpdate);
        }, 3000);
      }
    };
  }

  stop(): void {
    this.destroyed = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.onmessage = null;
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
  }
}
