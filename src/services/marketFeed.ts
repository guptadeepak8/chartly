import {
  Asset,
  Candle,
  FeedProvider,
  FeedSource,
  MarketTickEvent,
  TickerSnapshot,
  Timeframe,
  TIMEFRAME_SECONDS,
} from '../types/trading';

/**
 * Pluggable Market Data Adapter interface.
 * Uses 100% free, real-time public exchange WebSocket + REST APIs (zero API keys):
 *   1. Binance Public REST + WebSocket (includes real 1s klines for sub-minute 5s/15s/30s candles)
 *   2. Kraken Public REST + WebSocket v2 (global, zero geo-blocks, ultra-low latency)
 *   3. Coinbase Exchange Public REST + WebSocket (global fallback)
 */
export interface MarketFeedAdapter {
  readonly name: string;
  connect(
    asset: Asset,
    timeframe: Timeframe,
    provider: FeedProvider,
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

async function fetchWithTimeout(
  url: string,
  signal: AbortSignal,
  timeoutMs = 4500
): Promise<Response> {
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
 * 100% Real-Time Free Crypto Market Feed (Binance / Kraken / Coinbase)
 */
export class LiveCryptoMarketFeed implements MarketFeedAdapter {
  readonly name = 'Free Live Crypto Exchange Feed (Binance / Kraken / Coinbase)';

  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private abortController: AbortController | null = null;
  private activeCandle: Candle | null = null;
  private destroyed = false;

  connect(
    asset: Asset,
    timeframe: Timeframe,
    provider: FeedProvider,
    onHistory: (candles: Candle[], source: FeedSource) => void,
    onTick: (event: MarketTickEvent) => void,
    onStatusChange?: (source: FeedSource, message?: string) => void
  ): void {
    this.disconnect();
    this.destroyed = false;
    this.abortController = new AbortController();

    onStatusChange?.('connecting');
    this.bootstrapLiveFeed(asset, timeframe, provider, onHistory, onTick, onStatusChange);
  }

  private async bootstrapLiveFeed(
    asset: Asset,
    timeframe: Timeframe,
    provider: FeedProvider,
    onHistory: (candles: Candle[], source: FeedSource) => void,
    onTick: (event: MarketTickEvent) => void,
    onStatusChange?: (source: FeedSource, message?: string) => void
  ): Promise<void> {
    const signal = this.abortController!.signal;
    const tfSec = TIMEFRAME_SECONDS[timeframe];

    const order: Array<'binance' | 'kraken' | 'coinbase'> =
      provider === 'kraken'
        ? ['kraken', 'coinbase', 'binance']
        : provider === 'coinbase'
        ? ['coinbase', 'kraken', 'binance']
        : ['binance', 'kraken', 'coinbase'];

    for (const candidate of order) {
      if (this.destroyed) return;
      if (candidate === 'binance') {
        const ok = await this.tryBinance(asset, timeframe, tfSec, signal, onHistory, onTick, onStatusChange);
        if (ok) return;
      } else if (candidate === 'kraken') {
        const ok = await this.tryKraken(asset, tfSec, signal, onHistory, onTick, onStatusChange);
        if (ok) return;
      } else if (candidate === 'coinbase') {
        const ok = await this.tryCoinbase(asset, tfSec, signal, onHistory, onTick, onStatusChange);
        if (ok) return;
      }
    }

    if (!this.destroyed) {
      onStatusChange?.('error', 'Unable to reach live crypto exchanges. Check internet connection.');
    }
  }

  private async tryBinance(
    asset: Asset,
    timeframe: Timeframe,
    tfSec: number,
    signal: AbortSignal,
    onHistory: (candles: Candle[], source: FeedSource) => void,
    onTick: (event: MarketTickEvent) => void,
    onStatusChange?: (source: FeedSource, message?: string) => void
  ): Promise<boolean> {
    const symbolUpper = asset.binanceSymbol.toUpperCase();
    for (const endpoint of BINANCE_ENDPOINTS) {
      if (this.destroyed) return true;
      try {
        let candles: Candle[] = [];
        if (timeframe === '5s' || timeframe === '15s' || timeframe === '30s') {
          const batchCount = timeframe === '5s' ? 1 : 2;
          const nowMs = Date.now();
          const urls: string[] = [];
          for (let b = 0; b < batchCount; b++) {
            const endTime = nowMs - b * 1000 * 1000;
            urls.push(
              `${endpoint.restBase}/klines?symbol=${symbolUpper}&interval=1s&limit=1000&endTime=${endTime}`
            );
          }
          const responses = await Promise.all(urls.map((u) => fetchWithTimeout(u, signal, 4000)));
          if (!responses.every((r) => r.ok)) continue;
          const batches = (await Promise.all(responses.map((r) => r.json()))) as unknown[][][];
          candles = aggregate1sCandles(batches.reverse().flat(), tfSec, asset.decimals);
        } else {
          const url = `${endpoint.restBase}/klines?symbol=${symbolUpper}&interval=${timeframe}&limit=200`;
          const res = await fetchWithTimeout(url, signal, 4000);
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

        if (this.destroyed) return true;
        if (candles.length > 0) {
          this.activeCandle = { ...candles[candles.length - 1] };
          onHistory(candles, endpoint.source);
          onStatusChange?.(endpoint.source);
          this.openBinanceTradeStream(endpoint, asset, tfSec, onTick, onStatusChange);
          return true;
        }
      } catch {
        // Try next endpoint
      }
    }
    return false;
  }

  private async tryKraken(
    asset: Asset,
    tfSec: number,
    signal: AbortSignal,
    onHistory: (candles: Candle[], source: FeedSource) => void,
    onTick: (event: MarketTickEvent) => void,
    onStatusChange?: (source: FeedSource, message?: string) => void
  ): Promise<boolean> {
    try {
      const intervalMin = tfSec >= 900 ? 15 : tfSec >= 300 ? 5 : 1;
      const url = `https://api.kraken.com/0/public/OHLC?pair=${encodeURIComponent(
        asset.krakenSymbol
      )}&interval=${intervalMin}`;
      const res = await fetchWithTimeout(url, signal, 4500);
      if (!res.ok) return false;

      const json = (await res.json()) as {
        error?: string[];
        result?: Record<string, unknown>;
      };
      if (!json.result || (json.error && json.error.length > 0)) return false;

      const dataKey = Object.keys(json.result).find((k) => k !== 'last');
      if (!dataKey) return false;
      const rows = json.result[dataKey] as Array<Array<string | number>>;
      if (!Array.isArray(rows) || rows.length === 0) return false;

      const candles: Candle[] = rows.slice(-200).map((k) => ({
        time: Math.floor(Number(k[0])),
        open: roundToDecimals(Number(k[1]), asset.decimals),
        high: roundToDecimals(Number(k[2]), asset.decimals),
        low: roundToDecimals(Number(k[3]), asset.decimals),
        close: roundToDecimals(Number(k[4]), asset.decimals),
        volume: Number(Number(k[6]).toFixed(4)),
      }));

      if (this.destroyed) return true;
      this.activeCandle = { ...candles[candles.length - 1] };
      onHistory(candles, 'kraken');
      onStatusChange?.('kraken');
      this.openKrakenStream(asset, tfSec, onTick, onStatusChange);
      return true;
    } catch {
      return false;
    }
  }

  private async tryCoinbase(
    asset: Asset,
    tfSec: number,
    signal: AbortSignal,
    onHistory: (candles: Candle[], source: FeedSource) => void,
    onTick: (event: MarketTickEvent) => void,
    onStatusChange?: (source: FeedSource, message?: string) => void
  ): Promise<boolean> {
    try {
      const granularity = tfSec >= 900 ? 900 : tfSec >= 300 ? 300 : 60;
      const url = `https://api.exchange.coinbase.com/products/${asset.coinbaseProductId}/candles?granularity=${granularity}`;
      const res = await fetchWithTimeout(url, signal, 4500);
      if (!res.ok) return false;
      const raw = (await res.json()) as number[][];
      if (!Array.isArray(raw) || raw.length === 0) return false;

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

      if (this.destroyed) return true;
      this.activeCandle = { ...candles[candles.length - 1] };
      onHistory(candles, 'coinbase');
      onStatusChange?.('coinbase');
      this.openCoinbaseStream(asset, tfSec, onTick, onStatusChange);
      return true;
    } catch {
      return false;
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
        // Ignore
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

  private openKrakenStream(
    asset: Asset,
    tfSec: number,
    onTick: (event: MarketTickEvent) => void,
    onStatusChange?: (source: FeedSource, message?: string) => void
  ): void {
    this.closeWsOnly();
    if (this.destroyed) return;

    const ws = new WebSocket('wss://ws.kraken.com/v2');
    this.ws = ws;

    ws.onopen = () => {
      if (this.destroyed) return;
      ws.send(
        JSON.stringify({
          method: 'subscribe',
          params: {
            channel: 'trade',
            symbol: [asset.krakenSymbol],
            snapshot: false,
          },
        })
      );
      onStatusChange?.('kraken');
    };

    ws.onmessage = (evt) => {
      if (this.destroyed) return;
      try {
        const msg = JSON.parse(evt.data as string) as {
          channel?: string;
          type?: string;
          data?: Array<{
            price?: number;
            qty?: number;
            side?: string;
            timestamp?: string;
          }>;
        };
        if (msg.channel !== 'trade' || !Array.isArray(msg.data)) return;

        const nowMs = Date.now();
        for (const t of msg.data) {
          const price = Number(t.price);
          if (!Number.isFinite(price) || price <= 0) continue;
          const eventMs = t.timestamp ? Date.parse(t.timestamp) : nowMs;
          const latencyMs = Math.max(8, Math.min(999, Math.abs(nowMs - eventMs)));
          this.processTick(
            asset,
            tfSec,
            price,
            Number(t.qty) || 0,
            t.side === 'buy',
            nowMs,
            'kraken',
            latencyMs,
            onTick
          );
        }
      } catch {
        // Ignore
      }
    };

    ws.onclose = () => {
      if (this.destroyed) return;
      onStatusChange?.('connecting');
      this.reconnectTimer = window.setTimeout(() => {
        if (!this.destroyed) this.openKrakenStream(asset, tfSec, onTick, onStatusChange);
      }, 2500);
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
        if (!this.destroyed) this.openCoinbaseStream(asset, tfSec, onTick, onStatusChange);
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
    const rawBucket = Math.floor(timestampMs / 1000 / tfSec) * tfSec;
    const bucketSec = this.activeCandle ? Math.max(rawBucket, this.activeCandle.time) : rawBucket;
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
 * Real-Time Multi-Asset Live Ticker Stream (Binance primary with automatic Kraken WS v2 failover).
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

    (async () => {
      // 1. Try Binance Global / US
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
          this.openCombinedBinance(ep, assets, bySymbol, onUpdate);
          return;
        } catch {
          // Try next endpoint
        }
      }

      // 2. Global Failover: Kraken WebSocket v2 live ticker for all pairs
      if (!this.destroyed) {
        this.openKrakenTicker(assets, onUpdate);
      }
    })();
  }

  private openCombinedBinance(
    ep: ExchangeEndpoint,
    assets: Asset[],
    bySymbol: Map<string, Asset>,
    onUpdate: (patch: Record<string, TickerSnapshot>) => void
  ): void {
    if (this.destroyed) return;
    const streams = assets.map((a) => `${a.binanceSymbol}@miniTicker`).join('/');
    const ws = new WebSocket(`${ep.wsBase}/stream?streams=${streams}`);
    this.ws = ws;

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
          }, 900);
        }
      } catch {
        // Ignore
      }
    };

    ws.onclose = () => {
      if (flushTimer !== null) window.clearTimeout(flushTimer);
      if (!this.destroyed) {
        this.reconnectTimer = window.setTimeout(() => {
          this.openCombinedBinance(ep, assets, bySymbol, onUpdate);
        }, 3000);
      }
    };
  }

  private openKrakenTicker(
    assets: Asset[],
    onUpdate: (patch: Record<string, TickerSnapshot>) => void
  ): void {
    if (this.destroyed) return;
    const byKraken = new Map(assets.map((a) => [a.krakenSymbol, a]));
    const ws = new WebSocket('wss://ws.kraken.com/v2');
    this.ws = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          method: 'subscribe',
          params: {
            channel: 'ticker',
            symbol: assets.map((a) => a.krakenSymbol),
          },
        })
      );
    };

    ws.onmessage = (evt) => {
      if (this.destroyed) return;
      try {
        const msg = JSON.parse(evt.data as string) as {
          channel?: string;
          data?: Array<{
            symbol?: string;
            last?: number;
            change_pct?: number;
            high?: number;
            low?: number;
            volume?: number;
          }>;
        };
        if (msg.channel !== 'ticker' || !Array.isArray(msg.data)) return;
        const patch: Record<string, TickerSnapshot> = {};
        for (const d of msg.data) {
          if (!d.symbol) continue;
          const asset = byKraken.get(d.symbol);
          if (!asset) continue;
          const price = roundToDecimals(Number(d.last), asset.decimals);
          patch[asset.id] = {
            assetId: asset.id,
            price,
            changePct24h: Number(d.change_pct) || 0,
            high24h: roundToDecimals(Number(d.high), asset.decimals),
            low24h: roundToDecimals(Number(d.low), asset.decimals),
            volume24h: (Number(d.volume) || 0) * price,
            updatedAt: Date.now(),
          };
        }
        if (Object.keys(patch).length > 0) onUpdate(patch);
      } catch {
        // Ignore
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
