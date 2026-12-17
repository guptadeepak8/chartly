import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import {
  createChart,
  ColorType,
  CrosshairMode,
  IChartApi,
  ISeriesApi,
  UTCTimestamp,
  CandlestickData,
  AreaData,
  HistogramData,
} from 'lightweight-charts';
import {
  ZoomIn,
  ZoomOut,
  LocateFixed,
  CandlestickChart as CandleIcon,
  TrendingUp,
  Layers,
  Trophy,
  XCircle,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import {
  ActiveTrade,
  Asset,
  Candle,
  ChartStyle,
  FeedSource,
  SessionSettings,
  SettledTrade,
  Timeframe,
  TIMEFRAME_SECONDS,
} from '../types/trading';
import { formatCurrency, formatDuration, formatPrice, resolveTheme } from '../data/assets';

export interface CandlestickChartHandle {
  setHistory: (candles: Candle[]) => void;
  pushTick: (candle: Candle, price: number, latencyMs: number, source: FeedSource) => void;
}

interface CandlestickChartProps {
  asset: Asset;
  timeframe: Timeframe;
  onTimeframeChange: (tf: Timeframe) => void;
  activeTrades: ActiveTrade[];
  recentSettlement: SettledTrade | null;
  selectedDurationSec: number;
  settings: SessionSettings;
  onChartStyleChange: (style: ChartStyle) => void;
  feedSource: FeedSource;
  feedError: string | null;
  isLoadingHistory: boolean;
}

const TIMEFRAMES: Timeframe[] = ['5s', '15s', '30s', '1m', '5m', '15m'];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export const CandlestickChart = React.memo(
  forwardRef<CandlestickChartHandle, CandlestickChartProps>(function CandlestickChart(
    {
      asset,
      timeframe,
      onTimeframeChange,
      activeTrades,
      recentSettlement,
      selectedDurationSec,
      settings,
      onChartStyleChange,
      feedSource,
      feedError,
      isLoadingHistory,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

    const chartRef = useRef<IChartApi | null>(null);
    const mainSeriesRef = useRef<ISeriesApi<'Candlestick'> | ISeriesApi<'Area'> | null>(null);
    const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);

    // Direct DOM refs for zero-React-rerender live OHLC, FPS & Latency HUD updates
    const oRef = useRef<HTMLSpanElement | null>(null);
    const hRef = useRef<HTMLSpanElement | null>(null);
    const lRef = useRef<HTMLSpanElement | null>(null);
    const cRef = useRef<HTMLSpanElement | null>(null);
    const deltaRef = useRef<HTMLSpanElement | null>(null);
    const fpsRef = useRef<HTMLSpanElement | null>(null);
    const latencyRef = useRef<HTMLSpanElement | null>(null);

    // Mutable high-frequency state read directly by the 60fps Canvas loop
    const cachedHistoryRef = useRef<Candle[]>([]);
    const lastAssetIdRef = useRef<string>(asset.id);
    const lastBarTimeRef = useRef<number>(0);
    const sizeRef = useRef<{ width: number; height: number }>({ width: 0, height: 0 });
    const rightScaleWidthRef = useRef<number>(72);
    const barSpacingRef = useRef<number>(11);
    const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
    const pendingTickRef = useRef<{ candle: Candle; latencyMs: number } | null>(null);
    const targetPriceRef = useRef<number>(0);
    const smoothPriceRef = useRef<number>(0);
    const isHoveringRef = useRef<boolean>(false);
    const assetTradesRef = useRef<ActiveTrade[]>([]);
    const liveDataRef = useRef({
      asset,
      timeframe,
      currentPrice: 0,
      latestCandle: null as Candle | null,
      activeTrades,
      selectedDurationSec,
      theme: resolveTheme(settings.theme),
      chartStyle: settings.chartStyle,
    });

    liveDataRef.current.asset = asset;
    liveDataRef.current.timeframe = timeframe;
    liveDataRef.current.activeTrades = activeTrades;
    liveDataRef.current.selectedDurationSec = selectedDurationSec;
    liveDataRef.current.theme = resolveTheme(settings.theme);
    liveDataRef.current.chartStyle = settings.chartStyle;
    assetTradesRef.current = activeTrades.filter((t) => t.assetId === asset.id);

    const theme = resolveTheme(settings.theme);

    const writeOhlcDom = (candle: Candle | null, decimals: number) => {
      if (!candle) return;
      const isUp = candle.close >= candle.open;
      const pct = candle.open > 0 ? ((candle.close - candle.open) / candle.open) * 100 : 0;
      if (oRef.current) oRef.current.textContent = formatPrice(candle.open, decimals);
      if (hRef.current) hRef.current.textContent = formatPrice(candle.high, decimals);
      if (lRef.current) lRef.current.textContent = formatPrice(candle.low, decimals);
      if (cRef.current) {
        cRef.current.textContent = formatPrice(candle.close, decimals);
        cRef.current.style.color = isUp ? liveDataRef.current.theme.upColor : liveDataRef.current.theme.downColor;
      }
      if (deltaRef.current) {
        deltaRef.current.textContent = `${pct >= 0 ? '+' : ''}${pct.toFixed(3)}%`;
        deltaRef.current.style.color = isUp
          ? liveDataRef.current.theme.upColor
          : liveDataRef.current.theme.downColor;
        deltaRef.current.style.backgroundColor = isUp
          ? 'rgba(0, 208, 132, 0.12)'
          : 'rgba(255, 59, 92, 0.12)';
      }
    };

    const populateSeriesFromCache = () => {
      const chart = chartRef.current;
      const mainSeries = mainSeriesRef.current;
      const candles = cachedHistoryRef.current;
      if (!chart || !mainSeries || candles.length === 0) return;

      const curTheme = liveDataRef.current.theme;
      const curStyle = liveDataRef.current.chartStyle;

      if (curStyle === 'area') {
        const areaData: AreaData[] = candles.map((c) => ({
          time: c.time as UTCTimestamp,
          value: c.close,
        }));
        (mainSeries as ISeriesApi<'Area'>).setData(areaData);
      } else {
        const candleData: CandlestickData[] = candles.map((c) => ({
          time: c.time as UTCTimestamp,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }));
        (mainSeries as ISeriesApi<'Candlestick'>).setData(candleData);
      }

      if (volumeSeriesRef.current) {
        const volData: HistogramData[] = candles.map((c) => ({
          time: c.time as UTCTimestamp,
          value: c.volume,
          color: c.close >= c.open ? `${curTheme.upColor}2E` : `${curTheme.downColor}2E`,
        }));
        volumeSeriesRef.current.setData(volData);
      }

      chart.timeScale().scrollToPosition(16, false);
    };

    // Expose imperative zero-rerender tick API to App.tsx
    useImperativeHandle(
      ref,
      () => ({
        setHistory(candles: Candle[]) {
          cachedHistoryRef.current = candles;
          const last = candles[candles.length - 1] ?? null;
          liveDataRef.current.latestCandle = last;
          const close = last?.close ?? 0;
          lastBarTimeRef.current = last?.time ?? 0;
          liveDataRef.current.currentPrice = close;
          targetPriceRef.current = close;
          smoothPriceRef.current = close;
          pendingTickRef.current = null;
          populateSeriesFromCache();
          if (chartRef.current) {
            rightScaleWidthRef.current = chartRef.current.priceScale('right').width() || 72;
            barSpacingRef.current = chartRef.current.timeScale().options().barSpacing || 11;
          }
          if (!isHoveringRef.current) {
            writeOhlcDom(last, liveDataRef.current.asset.decimals);
          }
        },
        pushTick(candle: Candle, price: number, latencyMs: number) {
          const cache = cachedHistoryRef.current;
          if (cache.length > 0 && candle.time < cache[cache.length - 1].time) {
            return;
          }

          // Snap eased price cleanly when a new candle opens so no fake wick is ever drawn
          if (lastBarTimeRef.current > 0 && candle.time > lastBarTimeRef.current) {
            smoothPriceRef.current = price;
          }
          lastBarTimeRef.current = candle.time;

          liveDataRef.current.latestCandle = candle;
          liveDataRef.current.currentPrice = price;
          targetPriceRef.current = price;
          if (smoothPriceRef.current <= 0) {
            smoothPriceRef.current = price;
          }

          // Keep cache tail synced so style/theme switches preserve live candles
          if (cache.length > 0 && cache[cache.length - 1].time === candle.time) {
            cache[cache.length - 1] = candle;
          } else {
            cache.push(candle);
            if (cache.length > 350) cache.shift();
          }

          // Queue for single 60fps frame-paced flush
          pendingTickRef.current = { candle, latencyMs };
        },
      }),
      []
    );

    // 1. Initialize Lightweight Chart once
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const chart = createChart(container, {
        width: container.clientWidth,
        height: container.clientHeight,
        layout: {
          background: { type: ColorType.Solid, color: theme.chartBg },
          textColor: theme.chartText,
          fontFamily: "'JetBrains Mono', 'Inter', monospace",
          fontSize: 11,
        },
        grid: {
          vertLines: { color: settings.showGrid ? theme.chartGrid : 'transparent' },
          horzLines: { color: settings.showGrid ? theme.chartGrid : 'transparent' },
        },
        crosshair: {
          mode: CrosshairMode.Normal,
          vertLine: {
            color: 'rgba(148, 163, 184, 0.25)',
            width: 1,
            style: 2,
            labelBackgroundColor: '#1E293B',
          },
          horzLine: {
            color: 'rgba(148, 163, 184, 0.25)',
            width: 1,
            style: 2,
            labelBackgroundColor: '#1E293B',
          },
        },
        rightPriceScale: {
          borderColor: theme.border,
          scaleMargins: {
            top: 0.14,
            bottom: settings.showVolume ? 0.2 : 0.12,
          },
        },
        timeScale: {
          borderColor: theme.border,
          timeVisible: true,
          secondsVisible: true,
          rightOffset: 16,
          barSpacing: 11,
          minBarSpacing: 4,
        },
        handleScroll: {
          mouseWheel: true,
          pressedMouseMove: true,
          horzTouchDrag: true,
          vertTouchDrag: false,
        },
        handleScale: {
          axisPressedMouseMove: true,
          mouseWheel: true,
          pinch: true,
        },
      });

      chartRef.current = chart;

      // Crosshair hover writes straight to DOM refs — zero React re-renders!
      chart.subscribeCrosshairMove((param) => {
        if (!param.time || !mainSeriesRef.current) {
          isHoveringRef.current = false;
          writeOhlcDom(liveDataRef.current.latestCandle, liveDataRef.current.asset.decimals);
          return;
        }
        const data = param.seriesData.get(mainSeriesRef.current);
        if (!data) {
          isHoveringRef.current = false;
          return;
        }
        isHoveringRef.current = true;
        if ('open' in data) {
          writeOhlcDom(
            {
              time: Number(param.time),
              open: data.open,
              high: data.high,
              low: data.low,
              close: data.close,
              volume: 0,
            },
            liveDataRef.current.asset.decimals
          );
        } else if ('value' in data) {
          writeOhlcDom(
            {
              time: Number(param.time),
              open: data.value,
              high: data.value,
              low: data.value,
              close: data.value,
              volume: 0,
            },
            liveDataRef.current.asset.decimals
          );
        }
      });

      const syncCanvasSize = (width: number, height: number) => {
        sizeRef.current = { width, height };
        rightScaleWidthRef.current = chart.priceScale('right').width() || 72;
        const canvas = overlayCanvasRef.current;
        if (!canvas) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const targetW = Math.floor(width * dpr);
        const targetH = Math.floor(height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        ctxRef.current = canvas.getContext('2d', { alpha: true });
      };

      // Cache barSpacing whenever user zooms/scrolls (avoids calling .options() every frame!)
      chart.timeScale().subscribeVisibleLogicalRangeChange(() => {
        barSpacingRef.current = chart.timeScale().options().barSpacing || 11;
      });

      syncCanvasSize(container.clientWidth, container.clientHeight);

      const resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          chart.applyOptions({ width, height });
          syncCanvasSize(width, height);
        }
      });
      resizeObserver.observe(container);

      return () => {
        resizeObserver.disconnect();
        chart.remove();
        chartRef.current = null;
        mainSeriesRef.current = null;
        volumeSeriesRef.current = null;
      };
    }, []);

    // 2. Sync Theme, Grid & Scale Options dynamically
    useEffect(() => {
      const chart = chartRef.current;
      if (!chart) return;
      chart.applyOptions({
        layout: {
          background: { type: ColorType.Solid, color: theme.chartBg },
          textColor: theme.chartText,
        },
        grid: {
          vertLines: { color: settings.showGrid ? theme.chartGrid : 'transparent' },
          horzLines: { color: settings.showGrid ? theme.chartGrid : 'transparent' },
        },
        crosshair: {
          vertLine: { labelBackgroundColor: theme.crosshairLabelBg },
          horzLine: { labelBackgroundColor: theme.crosshairLabelBg },
        },
        rightPriceScale: {
          borderColor: theme.border,
          scaleMargins: {
            top: 0.14,
            bottom: settings.showVolume ? 0.2 : 0.12,
          },
        },
        timeScale: {
          borderColor: theme.border,
          secondsVisible: timeframe === '5s' || timeframe === '15s' || timeframe === '30s',
        },
      });
    }, [theme, settings.showGrid, settings.showVolume, timeframe]);

    // 3. Rebuild Series only when ChartStyle, Asset precision, Theme, or Volume toggle changes
    useEffect(() => {
      const chart = chartRef.current;
      if (!chart) return;

      if (lastAssetIdRef.current !== asset.id) {
        lastAssetIdRef.current = asset.id;
        cachedHistoryRef.current = [];
        liveDataRef.current.latestCandle = null;
        liveDataRef.current.currentPrice = 0;
        targetPriceRef.current = 0;
        smoothPriceRef.current = 0;
        pendingTickRef.current = null;
      }

      if (mainSeriesRef.current) {
        try {
          chart.removeSeries(mainSeriesRef.current);
        } catch {
          // Already removed with previous chart instance
        }
        mainSeriesRef.current = null;
      }
      if (volumeSeriesRef.current) {
        try {
          chart.removeSeries(volumeSeriesRef.current);
        } catch {
          // Already removed with previous chart instance
        }
        volumeSeriesRef.current = null;
      }

      const minMove = Number((1 / Math.pow(10, asset.decimals)).toFixed(asset.decimals));
      const priceFormat = {
        type: 'price' as const,
        precision: asset.decimals,
        minMove,
      };

      if (settings.chartStyle === 'area') {
        mainSeriesRef.current = chart.addAreaSeries({
          lineColor: theme.accent,
          topColor: `${theme.accent}3D`,
          bottomColor: `${theme.accent}02`,
          lineWidth: 2,
          priceFormat,
          lastValueVisible: true,
          priceLineVisible: false,
        });
      } else {
        const isHollow = settings.chartStyle === 'hollow';
        mainSeriesRef.current = chart.addCandlestickSeries({
          upColor: isHollow ? 'transparent' : theme.upColor,
          downColor: theme.downColor,
          borderVisible: true,
          borderUpColor: theme.upColor,
          borderDownColor: theme.downColor,
          wickUpColor: theme.upColor,
          wickDownColor: theme.downColor,
          priceFormat,
          lastValueVisible: true,
          priceLineVisible: false,
        });
      }

      if (settings.showVolume) {
        const volSeries = chart.addHistogramSeries({
          priceFormat: { type: 'volume' },
          priceScaleId: 'volume',
          lastValueVisible: false,
          priceLineVisible: false,
        });
        chart.priceScale('volume').applyOptions({
          scaleMargins: { top: 0.85, bottom: 0 },
        });
        volumeSeriesRef.current = volSeries;
      }

      populateSeriesFromCache();
    }, [settings.chartStyle, settings.showVolume, theme, asset.id, asset.decimals]);

    // 4. True 60.0 FPS Bresenham Accumulator Loop
    // Prevents both 144Hz over-rendering AND the classic 144Hz->48fps VSync aliasing drop
    useEffect(() => {
      let rafId = 0;
      let renderedFrames = 0;
      let lastFpsSample = performance.now();
      let lastRafPerf = 0;
      let accumulator = 0;
      const FRAME_STEP_MS = 1000 / 60; // Exact 16.6667ms target cadence

      const renderOverlay = (nowPerf: number) => {
        rafId = window.requestAnimationFrame(renderOverlay);

        if (lastRafPerf === 0) {
          lastRafPerf = nowPerf;
        } else {
          const delta = Math.min(100, nowPerf - lastRafPerf);
          lastRafPerf = nowPerf;
          accumulator += delta;
        }

        // Bresenham fixed-step gate with 1.5ms VSync jitter tolerance -> rock-solid 60 FPS on 60Hz, 120Hz & 144Hz!
        if (accumulator < FRAME_STEP_MS - 1.5) {
          return;
        }
        const dtSec = Math.min(0.1, accumulator / 1000);
        accumulator = Math.max(0, accumulator - FRAME_STEP_MS);
        if (accumulator > FRAME_STEP_MS) {
          accumulator = accumulator % FRAME_STEP_MS;
        }

        // Measure actual rendered chart FPS every 500ms (zero React re-renders)
        renderedFrames++;
        if (nowPerf - lastFpsSample >= 500) {
          const measured = Math.min(
            60,
            Math.round((renderedFrames * 1000) / (nowPerf - lastFpsSample))
          );
          if (fpsRef.current) fpsRef.current.textContent = `${measured} FPS`;
          renderedFrames = 0;
          lastFpsSample = nowPerf;
        }

        const chart = chartRef.current;
        const series = mainSeriesRef.current;
        if (!chart || !series) return;

        // 4A. Time-independent 60fps close-price damping + once-per-frame Lightweight Charts flush
        const target = targetPriceRef.current;
        let eased = smoothPriceRef.current;
        const pending = pendingTickRef.current;
        let priceStepped = false;

        if (target > 0) {
          if (eased <= 0) {
            eased = target;
            priceStepped = true;
          } else {
            const diff = target - eased;
            const eps = Math.pow(10, -liveDataRef.current.asset.decimals) * 0.35;
            if (Math.abs(diff) > eps) {
              const alpha = 1 - Math.exp(-dtSec * 20);
              eased += diff * alpha;
              priceStepped = true;
            } else if (eased !== target) {
              eased = target;
              priceStepped = true;
            }
          }
          smoothPriceRef.current = eased;
        }

        if (pending || (priceStepped && liveDataRef.current.latestCandle)) {
          const curCandle = pending ? pending.candle : liveDataRef.current.latestCandle!;
          const renderClose = eased > 0 ? eased : curCandle.close;
          try {
            if (liveDataRef.current.chartStyle === 'area') {
              (series as ISeriesApi<'Area'>).update({
                time: curCandle.time as UTCTimestamp,
                value: renderClose,
              });
            } else {
              (series as ISeriesApi<'Candlestick'>).update({
                time: curCandle.time as UTCTimestamp,
                open: curCandle.open,
                high: Math.max(curCandle.high, renderClose),
                low: Math.min(curCandle.low, renderClose),
                close: renderClose,
              });
            }
            if (pending && volumeSeriesRef.current) {
              const curTheme = liveDataRef.current.theme;
              volumeSeriesRef.current.update({
                time: curCandle.time as UTCTimestamp,
                value: curCandle.volume,
                color:
                  curCandle.close >= curCandle.open
                    ? `${curTheme.upColor}2E`
                    : `${curTheme.downColor}2E`,
              });
            }
          } catch {
            // Ignore transient mismatch during series rebuild
          }

          if (pending) {
            if (!isHoveringRef.current) {
              writeOhlcDom(pending.candle, liveDataRef.current.asset.decimals);
            }
            if (latencyRef.current) {
              latencyRef.current.textContent = `${pending.latencyMs}ms`;
            }
            pendingTickRef.current = null;
          }
        }

        // 4B. Draw Synchronized Canvas Overlay using cached dimensions & zero allocations
        const canvas = overlayCanvasRef.current;
        const { width, height } = sizeRef.current;
        if (!canvas || width <= 0 || height <= 0) return;

        const ctx = ctxRef.current || canvas.getContext('2d', { alpha: true });
        if (!ctx) return;
        ctxRef.current = ctx;

        const dpr = Math.min(2, window.devicePixelRatio || 1);
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        const {
          timeframe: curTf,
          currentPrice: curPrice,
          latestCandle: curCandle,
          selectedDurationSec: selDur,
          theme: curTheme,
        } = liveDataRef.current;

        const displayPrice = eased > 0 ? eased : curPrice;
        const rightScaleW = rightScaleWidthRef.current;
        const plotW = Math.max(0, width - rightScaleW);
        const plotH = Math.max(0, height - 28);

        ctx.beginPath();
        ctx.rect(0, 0, plotW, plotH);
        ctx.clip();

        const timeScale = chart.timeScale();
        const tfSec = TIMEFRAME_SECONDS[curTf];
        const nowMs = Date.now();

        const lastCandleX = curCandle
          ? timeScale.timeToCoordinate(curCandle.time as UTCTimestamp)
          : null;
        const prevCandleX = curCandle
          ? timeScale.timeToCoordinate((curCandle.time - tfSec) as UTCTimestamp)
          : null;

        let pxPerBar = barSpacingRef.current;
        if (lastCandleX !== null && prevCandleX !== null && lastCandleX - prevCandleX > 1) {
          pxPerBar = lastCandleX - prevCandleX;
        }
        const pxPerSec = pxPerBar / tfSec;

        const projectTimeToX = (timestampMs: number): number | null => {
          if (!curCandle || lastCandleX === null) return null;
          const sec = timestampMs / 1000;
          const bucket = Math.floor(sec / tfSec) * tfSec;
          const exactCoord = timeScale.timeToCoordinate(bucket as UTCTimestamp);
          if (exactCoord !== null) {
            return exactCoord + (sec - bucket) * pxPerSec;
          }
          return lastCandleX + (sec - curCandle.time) * pxPerSec;
        };

        const livePriceY = displayPrice > 0 ? series.priceToCoordinate(displayPrice) : null;
        const assetTrades = assetTradesRef.current;

        // A. Subtle Target Expiration Guide Line (when idle)
        if (curCandle && lastCandleX !== null && assetTrades.length === 0) {
          const previewExpX = projectTimeToX(nowMs + selDur * 1000);
          if (previewExpX !== null && previewExpX > 16 && previewExpX < plotW - 16) {
            ctx.save();
            ctx.setLineDash([3, 5]);
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(previewExpX, 42);
            ctx.lineTo(previewExpX, plotH);
            ctx.stroke();

            const label = `+${formatDuration(selDur)}`;
            ctx.font = "600 9.5px 'JetBrains Mono', monospace";
            const bw = ctx.measureText(label).width + 14;
            const bx = Math.min(plotW - bw - 8, Math.max(8, previewExpX - bw / 2));
            drawRoundedRect(ctx, bx, 44, bw, 19, 4);
            ctx.fillStyle = curTheme.overlayPillBg;
            ctx.fill();
            ctx.strokeStyle = curTheme.border;
            ctx.setLineDash([]);
            ctx.stroke();
            ctx.fillStyle = curTheme.textSecondary;
            ctx.textBaseline = 'middle';
            ctx.fillText(label, bx + 7, 54);
            ctx.restore();
          }
        }

        // B. Live Price Dashed Ray + Pulsing Beacon
        if (livePriceY !== null && livePriceY >= 0 && livePriceY <= plotH) {
          ctx.save();
          ctx.setLineDash([2, 4]);
          ctx.strokeStyle = curTheme.isDark
            ? 'rgba(226, 232, 240, 0.2)'
            : 'rgba(15, 23, 42, 0.22)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, livePriceY);
          ctx.lineTo(plotW, livePriceY);
          ctx.stroke();
          ctx.restore();

          if (lastCandleX !== null && lastCandleX >= 0 && lastCandleX <= plotW) {
            const pulsePhase = (nowPerf % 1300) / 1300;
            const pulseRadius = 3.5 + pulsePhase * 11;
            const pulseAlpha = (1 - pulsePhase) * 0.5;
            const beaconColor =
              curCandle && curCandle.close >= curCandle.open ? curTheme.upColor : curTheme.downColor;

            ctx.save();
            ctx.beginPath();
            ctx.arc(lastCandleX, livePriceY, pulseRadius, 0, Math.PI * 2);
            ctx.fillStyle = beaconColor;
            ctx.globalAlpha = pulseAlpha * 0.35;
            ctx.fill();
            ctx.strokeStyle = beaconColor;
            ctx.globalAlpha = pulseAlpha;
            ctx.lineWidth = 1.25;
            ctx.stroke();

            ctx.globalAlpha = 1;
            ctx.beginPath();
            ctx.arc(lastCandleX, livePriceY, 3.5, 0, Math.PI * 2);
            ctx.fillStyle = beaconColor;
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = '#FFFFFF';
            ctx.stroke();
            ctx.restore();
          }
        }

        // C. Active Trade Overlays (Entry Line, Expiration Line, Floating Live P&L Tag)
        const placedBadgeYs: number[] = [];

        assetTrades.forEach((trade) => {
          const entryY = series.priceToCoordinate(trade.entryPrice);
          if (entryY === null) return;

          const isBuy = trade.direction === 'BUY';
          const isWinning = isBuy ? curPrice > trade.entryPrice : curPrice < trade.entryPrice;
          const isTie = curPrice === trade.entryPrice;
          const remainingSec = Math.max(0, (trade.expiryTime - nowMs) / 1000);

          const dirColor = isBuy ? curTheme.upColor : curTheme.downColor;
          const statusColor = isWinning ? curTheme.upColor : isTie ? '#F59E0B' : curTheme.downColor;

          const rawEntryX = projectTimeToX(trade.entryTime);
          const entryX = rawEntryX !== null ? Math.max(0, Math.min(plotW, rawEntryX)) : 0;
          const rawExpiryX = projectTimeToX(trade.expiryTime);
          const clampedY = Math.max(48, Math.min(plotH - 28, entryY));

          // Shaded profit/loss ribbon between entry and live price
          if (livePriceY !== null && rawExpiryX !== null) {
            const zoneStartX = Math.max(0, entryX);
            const zoneEndX = Math.min(plotW, Math.max(zoneStartX + 4, rawExpiryX));
            if (zoneEndX > zoneStartX) {
              ctx.save();
              ctx.fillStyle = statusColor;
              ctx.globalAlpha = 0.065;
              ctx.fillRect(
                zoneStartX,
                Math.min(entryY, livePriceY),
                zoneEndX - zoneStartX,
                Math.abs(livePriceY - entryY)
              );
              ctx.restore();
            }
          }

          // Vertical Expiration Line + Crisp Top Flag
          if (rawExpiryX !== null && rawExpiryX > 8 && rawExpiryX < plotW - 8) {
            ctx.save();
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = statusColor;
            ctx.globalAlpha = 0.72;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(rawExpiryX, 66);
            ctx.lineTo(rawExpiryX, plotH);
            ctx.stroke();

            const flagText = formatDuration(Math.ceil(remainingSec));
            ctx.setLineDash([]);
            ctx.globalAlpha = 1;
            ctx.font = "700 10px 'JetBrains Mono', monospace";
            const fw = ctx.measureText(flagText).width + 14;
            const fx = Math.min(plotW - fw - 8, Math.max(8, rawExpiryX - fw / 2));
            drawRoundedRect(ctx, fx, 44, fw, 21, 4);
            ctx.fillStyle = curTheme.overlayPillBg;
            ctx.fill();
            ctx.strokeStyle = statusColor;
            ctx.lineWidth = 1.2;
            ctx.stroke();

            ctx.fillStyle = curTheme.overlayText;
            ctx.textBaseline = 'middle';
            ctx.fillText(flagText, fx + 7, 55);
            ctx.restore();
          }

          // Horizontal Entry Price Line
          ctx.save();
          ctx.strokeStyle = dirColor;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 3]);
          ctx.beginPath();
          ctx.moveTo(entryX, entryY);
          ctx.lineTo(plotW, entryY);
          ctx.stroke();
          ctx.restore();

          // Entry Anchor Dot
          if (rawEntryX !== null && rawEntryX >= 0 && rawEntryX <= plotW) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(rawEntryX, entryY, 5, 0, Math.PI * 2);
            ctx.fillStyle = curTheme.chartBg;
            ctx.fill();
            ctx.lineWidth = 2.25;
            ctx.strokeStyle = dirColor;
            ctx.stroke();
            ctx.restore();
          }

          // Floating Trade Badge (stacked cleanly so badges never collide)
          let badgeY = clampedY;
          for (const existingY of placedBadgeYs) {
            if (Math.abs(badgeY - existingY) < 30) {
              badgeY = existingY + 32 <= plotH - 22 ? existingY + 32 : existingY - 32;
            }
          }
          placedBadgeYs.push(badgeY);

          const estPnl = isWinning
            ? trade.amount * (trade.payoutPct / 100)
            : isTie
            ? 0
            : -trade.amount;

          const leftPart = `${trade.direction} ${formatCurrency(trade.amount)}`;
          const midPart = formatDuration(Math.ceil(remainingSec));
          const rightPart = isWinning
            ? `+${formatCurrency(estPnl)}`
            : isTie
            ? '$0.00'
            : formatCurrency(estPnl);

          ctx.save();
          ctx.font = "700 10.5px 'JetBrains Mono', monospace";
          const wLeft = ctx.measureText(leftPart).width;
          const wMid = ctx.measureText(midPart).width;
          const wRight = ctx.measureText(rightPart).width;

          const pillW = wLeft + wMid + wRight + 40;
          const pillH = 25;
          const pillX = Math.max(
            12,
            Math.min(plotW - pillW - 14, Math.max(entryX + 12, plotW - pillW - 18))
          );
          const pillTop = badgeY - pillH / 2;

          drawRoundedRect(ctx, pillX, pillTop, pillW, pillH, 5);
          ctx.fillStyle = curTheme.overlayPillBg;
          ctx.fill();
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = statusColor;
          ctx.stroke();

          // Left Accent Strip
          drawRoundedRect(ctx, pillX + 1.5, pillTop + 1.5, 3.5, pillH - 3, 2);
          ctx.fillStyle = dirColor;
          ctx.fill();

          ctx.textBaseline = 'middle';
          const textY = pillTop + pillH / 2 + 0.5;

          ctx.fillStyle = curTheme.overlayText;
          ctx.fillText(leftPart, pillX + 11, textY);

          ctx.fillStyle = curTheme.textSecondary;
          ctx.fillText(midPart, pillX + 11 + wLeft + 11, textY);

          ctx.fillStyle = statusColor;
          ctx.fillText(rightPart, pillX + 11 + wLeft + 11 + wMid + 11, textY);

          ctx.restore();
        });

        ctx.restore();
      };

      rafId = window.requestAnimationFrame(renderOverlay);
      return () => window.cancelAnimationFrame(rafId);
    }, []);

    const handleZoom = (factor: number) => {
      const chart = chartRef.current;
      if (!chart) return;
      const currentSpacing = chart.timeScale().options().barSpacing || 11;
      chart.timeScale().applyOptions({
        barSpacing: Math.max(4, Math.min(36, currentSpacing * factor)),
      });
    };

    const handleSnapLive = () => {
      chartRef.current?.timeScale().scrollToPosition(16, true);
    };

    const feedLabel =
      feedSource === 'binance'
        ? 'BINANCE LIVE'
        : feedSource === 'binance-us'
        ? 'BINANCE US'
        : feedSource === 'kraken'
        ? 'KRAKEN LIVE'
        : feedSource === 'coinbase'
        ? 'COINBASE LIVE'
        : feedSource === 'error'
        ? 'OFFLINE'
        : 'CONNECTING';

    return (
      <div
        className="relative flex-1 h-full overflow-hidden"
        style={{ backgroundColor: theme.chartBg }}
      >
        {/* Lightweight Charts Canvas Mount */}
        <div ref={containerRef} className="w-full h-full" />

        {/* 60fps Synchronized Canvas Overlay */}
        <canvas
          ref={overlayCanvasRef}
          className="pointer-events-none absolute inset-0 w-full h-full z-10"
        />

        {/* Initial Historical Fetch Overlay */}
        {isLoadingHistory && (
          <div
            className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
            style={{ backgroundColor: theme.isDark ? 'rgba(9,12,18,0.6)' : 'rgba(255,255,255,0.65)' }}
          >
            <div
              className="flex items-center gap-2 px-3.5 py-2 rounded-md border text-xs font-mono"
              style={{
                backgroundColor: theme.surface,
                borderColor: theme.border,
                color: theme.textSecondary,
              }}
            >
              <Loader2 className="w-3.5 h-3.5 text-blue-500 animate-spin" />
              <span>Loading {asset.symbol}...</span>
            </div>
          </div>
        )}

        {/* Network Error Banner */}
        {feedError && (
          <div
            className="absolute top-14 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.downColor,
              color: theme.downColor,
            }}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{feedError}</span>
          </div>
        )}

        {/* Top HUD Strip: Minimal, Theme-Aware, Zero Noise */}
        {(settings.showOhlcHud || settings.showPerformanceHud) && (
          <div className="pointer-events-none absolute top-2.5 left-3 right-[80px] z-20 flex flex-wrap items-center justify-between gap-2">
            {settings.showOhlcHud ? (
              <div
                className="flex flex-wrap items-center gap-2.5 px-2.5 py-1 rounded-md border"
                style={{
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                }}
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-[11.5px] font-bold tracking-tight">{asset.symbol}</span>
                  <span
                    className="text-[10px] font-mono font-medium"
                    style={{ color: theme.textMuted }}
                  >
                    {timeframe}
                  </span>
                </div>

                <div
                  className="flex items-center gap-2.5 text-[11px] font-mono tabular-nums"
                  style={{ color: theme.textMuted }}
                >
                  <span>
                    O <span ref={oRef} style={{ color: theme.textPrimary }}>—</span>
                  </span>
                  <span>
                    H <span ref={hRef} style={{ color: theme.upColor }}>—</span>
                  </span>
                  <span>
                    L <span ref={lRef} style={{ color: theme.downColor }}>—</span>
                  </span>
                  <span>
                    C <span ref={cRef} style={{ color: theme.textPrimary }} className="font-semibold">—</span>
                  </span>
                  <span ref={deltaRef} className="px-1 rounded text-[10px] font-semibold">
                    0.000%
                  </span>
                </div>
              </div>
            ) : (
              <div />
            )}

            {settings.showPerformanceHud && (
              <div
                className="flex items-center gap-1.5 px-2 py-1 rounded-md border text-[10px] font-mono tabular-nums shrink-0 ml-auto"
                style={{
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  color: theme.textSecondary,
                }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{
                    backgroundColor:
                      feedSource === 'binance' ||
                      feedSource === 'binance-us' ||
                      feedSource === 'kraken' ||
                      feedSource === 'coinbase'
                        ? theme.upColor
                        : feedSource === 'error'
                        ? theme.downColor
                        : '#D97706',
                  }}
                />
                <span ref={fpsRef} className="font-semibold" style={{ color: theme.textPrimary }}>
                  60 FPS
                </span>
                <span ref={latencyRef} className="hidden">
                  —ms
                </span>
              </div>
            )}
          </div>
        )}

        {/* Settlement Toast */}
        {recentSettlement && (
          <div className="pointer-events-none absolute top-13 left-1/2 -translate-x-1/2 z-30 animate-bounce-once">
            <div
              className="flex items-center gap-2.5 px-3.5 py-2 rounded-md border shadow-lg"
              style={{
                backgroundColor: theme.surface,
                borderColor:
                  recentSettlement.outcome === 'WIN'
                    ? theme.upColor
                    : recentSettlement.outcome === 'TIE'
                    ? '#D97706'
                    : theme.downColor,
                color: theme.textPrimary,
              }}
            >
              {recentSettlement.outcome === 'WIN' ? (
                <Trophy className="w-4 h-4 shrink-0" style={{ color: theme.upColor }} />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" style={{ color: theme.downColor }} />
              )}
              <span className="text-xs font-bold font-mono tabular-nums">
                {recentSettlement.symbol} {recentSettlement.direction}{' '}
                <span
                  style={{
                    color:
                      recentSettlement.outcome === 'WIN'
                        ? theme.upColor
                        : recentSettlement.outcome === 'TIE'
                        ? '#D97706'
                        : theme.downColor,
                  }}
                >
                  {formatCurrency(recentSettlement.pnl, true)}
                </span>
              </span>
            </div>
          </div>
        )}

        {/* Bottom-Left Toolbar */}
        <div className="absolute bottom-9 left-3 z-20 flex items-center gap-1.5">
          <div
            className="flex items-center p-0.5 rounded-md border"
            style={{ backgroundColor: theme.surface, borderColor: theme.border }}
          >
            {TIMEFRAMES.map((tf) => {
              const active = tf === timeframe;
              return (
                <button
                  key={tf}
                  onClick={() => onTimeframeChange(tf)}
                  className="px-2 py-1 rounded text-[10.5px] font-mono font-semibold cursor-pointer"
                  style={{
                    backgroundColor: active ? theme.accent : 'transparent',
                    color: active ? '#FFFFFF' : theme.textSecondary,
                  }}
                >
                  {tf}
                </button>
              );
            })}
          </div>

          <div
            className="flex items-center p-0.5 rounded-md border"
            style={{ backgroundColor: theme.surface, borderColor: theme.border }}
          >
            <button
              onClick={() => onChartStyleChange('candles')}
              title="Candlesticks"
              className="p-1.5 rounded cursor-pointer"
              style={{
                backgroundColor:
                  settings.chartStyle === 'candles' ? theme.surfaceSubtle : 'transparent',
                color:
                  settings.chartStyle === 'candles' ? theme.textPrimary : theme.textSecondary,
              }}
            >
              <CandleIcon className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onChartStyleChange('hollow')}
              title="Hollow"
              className="p-1.5 rounded cursor-pointer"
              style={{
                backgroundColor:
                  settings.chartStyle === 'hollow' ? theme.surfaceSubtle : 'transparent',
                color:
                  settings.chartStyle === 'hollow' ? theme.textPrimary : theme.textSecondary,
              }}
            >
              <Layers className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onChartStyleChange('area')}
              title="Area"
              className="p-1.5 rounded cursor-pointer"
              style={{
                backgroundColor:
                  settings.chartStyle === 'area' ? theme.surfaceSubtle : 'transparent',
                color: settings.chartStyle === 'area' ? theme.textPrimary : theme.textSecondary,
              }}
            >
              <TrendingUp className="w-3.5 h-3.5" />
            </button>
          </div>

          <div
            className="flex items-center p-0.5 rounded-md border"
            style={{ backgroundColor: theme.surface, borderColor: theme.border }}
          >
            <button
              onClick={() => handleZoom(1.22)}
              title="Zoom In"
              className="p-1.5 rounded cursor-pointer"
              style={{ color: theme.textSecondary }}
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => handleZoom(0.82)}
              title="Zoom Out"
              className="p-1.5 rounded cursor-pointer"
              style={{ color: theme.textSecondary }}
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleSnapLive}
              title="Snap to Live"
              className="p-1.5 rounded cursor-pointer"
              style={{ color: theme.textSecondary }}
            >
              <LocateFixed className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  })
);
