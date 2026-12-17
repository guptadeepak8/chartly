import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActiveTrade,
  BlockchainSnapshot,
  ChartStyle,
  FeedSource,
  SessionSettings,
  SettledTrade,
  TickerSnapshot,
  Timeframe,
  TradeDirection,
  TradeOutcome,
} from './types/trading';
import { WindowState } from './types/electron';
import { ASSETS, DEFAULT_SETTINGS, resolveTheme } from './data/assets';
import { CryptoMultiTickerStream, LiveCryptoMarketFeed } from './services/marketFeed';
import { BitcoinBlockchainStream } from './services/blockchainFeed';
import { soundEngine } from './services/sound';
import { TopBar } from './components/TopBar';
import { CandlestickChart, CandlestickChartHandle } from './components/CandlestickChart';
import { TradePanel } from './components/TradePanel';
import { HistorySidebar } from './components/HistorySidebar';
import { SettingsModal } from './components/SettingsModal';

const STORAGE_KEYS = {
  balance: 'chartly_balance_v2',
  history: 'chartly_history_v2',
  settings: 'chartly_settings_v2',
  pinnedAssets: 'chartly_pinned_v2',
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const EMPTY_TICKERS: Record<string, TickerSnapshot> = {};

export default function App() {
  const isElectron = typeof window !== 'undefined' && Boolean(window.electronAPI);

  // Persistent Session State
  const [settings, setSettings] = useState<SessionSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadFromStorage<Partial<SessionSettings>>(STORAGE_KEYS.settings, {}),
  }));
  const [balance, setBalance] = useState<number>(() =>
    loadFromStorage<number>(STORAGE_KEYS.balance, DEFAULT_SETTINGS.startingBalance)
  );
  const [history, setHistory] = useState<SettledTrade[]>(() =>
    loadFromStorage<SettledTrade[]>(STORAGE_KEYS.history, [])
  );
  const [pinnedAssetIds, setPinnedAssetIds] = useState<string[]>(() => {
    const saved = loadFromStorage<string[]>(STORAGE_KEYS.pinnedAssets, [
      'BTCUSDT',
      'ETHUSDT',
      'SOLUSDT',
      'BNBUSDT',
    ]);
    const valid = saved.filter((id) => ASSETS.some((a) => a.id === id));
    return valid.length > 0 ? valid : ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'];
  });

  // Active Workspace State
  const [activeAssetId, setActiveAssetId] = useState<string>('BTCUSDT');
  const [timeframe, setTimeframe] = useState<Timeframe>('15s');
  const [tradeAmount, setTradeAmount] = useState<number>(100);
  const [durationSec, setDurationSec] = useState<number>(30);
  const [activeTrades, setActiveTrades] = useState<ActiveTrade[]>([]);

  // Market Feed UI Metadata (kept decoupled from high-frequency ticks!)
  const [feedSource, setFeedSource] = useState<FeedSource>('connecting');
  const [feedError, setFeedError] = useState<string | null>(null);
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(true);
  const [tickers, setTickers] = useState<Record<string, TickerSnapshot>>({});
  const [buyOrderFlowPct, setBuyOrderFlowPct] = useState<number>(52);
  const [blockchain, setBlockchain] = useState<BlockchainSnapshot>({
    blockHeight: 0,
    fastestFee: 0,
    mempoolTxCount: 0,
    connected: false,
  });

  // UI & Window State
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [sidebarTab, setSidebarTab] = useState<'active' | 'history'>('active');
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [balanceFlash, setBalanceFlash] = useState<'win' | 'loss' | null>(null);
  const [recentSettlement, setRecentSettlement] = useState<SettledTrade | null>(null);
  const [windowState, setWindowState] = useState<WindowState>({
    isMaximized: false,
    isFullScreen: false,
    isKiosk: false,
  });

  // Imperative High-Frequency Refs (ZERO React re-render per WebSocket tick!)
  const chartHandleRef = useRef<CandlestickChartHandle | null>(null);
  const livePricesRef = useRef<Record<string, number>>({});
  const pendingActivePriceRef = useRef<{ assetId: string; price: number } | null>(null);
  const orderFlowWindowRef = useRef<{ buys: number; sells: number }>({ buys: 5, sells: 5 });
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const activeAsset = useMemo(
    () => ASSETS.find((a) => a.id === activeAssetId) ?? ASSETS[0],
    [activeAssetId]
  );
  const activePayoutPct = settings.customPayoutPct ?? activeAsset.payoutPct;
  const theme = resolveTheme(settings.theme);

  // Local Persistence
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.balance, JSON.stringify(balance));
    } catch {
      // Ignore
    }
  }, [balance]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history.slice(0, 200)));
    } catch {
      // Ignore
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // Ignore
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.pinnedAssets, JSON.stringify(pinnedAssetIds));
    } catch {
      // Ignore
    }
  }, [pinnedAssetIds]);

  // Electron Window State Sync
  useEffect(() => {
    if (!window.electronAPI) return;
    window.electronAPI.getWindowState().then(setWindowState).catch(() => {});
    return window.electronAPI.onWindowStateChange(setWindowState);
  }, []);

  // Browser Fullscreen Sync
  useEffect(() => {
    if (isElectron) return;
    const onFsChange = () => {
      setWindowState((prev) => ({
        ...prev,
        isFullScreen: Boolean(document.fullscreenElement),
      }));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [isElectron]);

  // 1. Live Multi-Asset Free Binance 24h Ticker WebSocket (keeps ALL tabs 100% live)
  useEffect(() => {
    const multiStream = new CryptoMultiTickerStream();
    multiStream.start(ASSETS, (patch) => {
      Object.values(patch).forEach((snap) => {
        livePricesRef.current[snap.assetId] = snap.price;
      });
      setTickers((prev) => ({ ...prev, ...patch }));
    });
    return () => multiStream.stop();
  }, []);

  // 1B. Live Free Bitcoin Blockchain WebSocket (mempool.space)
  useEffect(() => {
    const chain = new BitcoinBlockchainStream();
    chain.start(setBlockchain);
    return () => chain.stop();
  }, []);

  // 2. Active Asset High-Frequency Live Trade Stream -> Direct Imperative Chart Updates (0 React re-renders per tick!)
  useEffect(() => {
    const feed = new LiveCryptoMarketFeed();
    setIsLoadingHistory(true);
    setFeedError(null);
    orderFlowWindowRef.current = { buys: 5, sells: 5 };

    feed.connect(
      activeAsset,
      timeframe,
      settings.feedProvider,
      (seedCandles, source) => {
        setIsLoadingHistory(false);
        setFeedSource(source);
        setFeedError(null);
        chartHandleRef.current?.setHistory(seedCandles);

        const last = seedCandles[seedCandles.length - 1];
        if (last) {
          livePricesRef.current[activeAsset.id] = last.close;
          pendingActivePriceRef.current = { assetId: activeAsset.id, price: last.close };
        }
      },
      (event) => {
        // Imperatively push straight to Lightweight Charts + Canvas at 60fps (no React setState!)
        livePricesRef.current[event.assetId] = event.price;
        pendingActivePriceRef.current = { assetId: event.assetId, price: event.price };
        chartHandleRef.current?.pushTick(event.candle, event.price, event.latencyMs, event.source);

        // Exponential decay real taker order flow ratio
        const flow = orderFlowWindowRef.current;
        const weight = Math.max(0.1, Math.min(5, event.quantity || 1));
        flow.buys = flow.buys * 0.96 + (event.isBuyOrder ? weight : 0);
        flow.sells = flow.sells * 0.96 + (event.isBuyOrder ? 0 : weight);
      },
      (status, message) => {
        setFeedSource(status);
        if (status === 'error') {
          setIsLoadingHistory(false);
          setFeedError(message ?? 'Connection lost');
        }
      }
    );

    return () => {
      feed.disconnect();
    };
  }, [activeAsset.id, timeframe, settings.feedProvider]);

  // 3. Lightweight 2Hz UI Flush for Active Price Readout & Real Order Flow Bar (minimizes React reconciliation!)
  useEffect(() => {
    const id = window.setInterval(() => {
      const pending = pendingActivePriceRef.current;
      if (pending) {
        pendingActivePriceRef.current = null;
        setTickers((prev) => {
          const existing = prev[pending.assetId];
          if (existing && existing.price === pending.price) return prev;
          return {
            ...prev,
            [pending.assetId]: {
              assetId: pending.assetId,
              price: pending.price,
              changePct24h: existing?.changePct24h ?? 0,
              high24h: Math.max(existing?.high24h ?? pending.price, pending.price),
              low24h:
                existing?.low24h && existing.low24h > 0
                  ? Math.min(existing.low24h, pending.price)
                  : pending.price,
              volume24h: existing?.volume24h ?? 0,
              updatedAt: Date.now(),
            },
          };
        });
      }

      const flow = orderFlowWindowRef.current;
      const total = flow.buys + flow.sells;
      if (total > 0) {
        const pct = Math.max(15, Math.min(85, Math.round((flow.buys / total) * 100)));
        setBuyOrderFlowPct((prev) => (prev === pct ? prev : pct));
      }
    }, 500);
    return () => window.clearInterval(id);
  }, []);

  // 4. Automatic Expiration & Settlement Engine
  useEffect(() => {
    if (activeTrades.length === 0) return;

    const timer = window.setInterval(() => {
      const now = Date.now();
      const due = activeTrades.filter((t) => t.expiryTime <= now);
      if (due.length === 0) return;

      setActiveTrades((prev) => prev.filter((t) => t.expiryTime > now));

      let totalReturnCredit = 0;
      const newlySettled: SettledTrade[] = [];

      due.forEach((trade) => {
        const closePrice = livePricesRef.current[trade.assetId] ?? trade.entryPrice;
        let outcome: TradeOutcome = 'LOSS';
        let returnAmount = 0;
        let pnl = -trade.amount;

        if (closePrice === trade.entryPrice) {
          outcome = 'TIE';
          returnAmount = trade.amount;
          pnl = 0;
        } else if (
          (trade.direction === 'BUY' && closePrice > trade.entryPrice) ||
          (trade.direction === 'SELL' && closePrice < trade.entryPrice)
        ) {
          outcome = 'WIN';
          pnl = Number((trade.amount * (trade.payoutPct / 100)).toFixed(2));
          returnAmount = Number((trade.amount + pnl).toFixed(2));
        }

        totalReturnCredit += returnAmount;
        newlySettled.push({
          ...trade,
          closePrice,
          outcome,
          pnl,
          returnAmount,
        });
      });

      if (totalReturnCredit > 0) {
        setBalance((prev) => Number((prev + totalReturnCredit).toFixed(2)));
      }

      setHistory((prev) => [...newlySettled, ...prev].slice(0, 200));

      const headline = newlySettled[0];
      if (headline) {
        setRecentSettlement(headline);
        setBalanceFlash(
          headline.outcome === 'WIN' ? 'win' : headline.outcome === 'LOSS' ? 'loss' : null
        );
        if (settingsRef.current.soundEnabled) {
          if (headline.outcome === 'WIN') soundEngine.playTradeWin();
          else if (headline.outcome === 'LOSS') soundEngine.playTradeLoss();
        }
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [activeTrades]);

  useEffect(() => {
    if (!recentSettlement) return;
    const id = window.setTimeout(() => setRecentSettlement(null), 3000);
    return () => window.clearTimeout(id);
  }, [recentSettlement]);

  useEffect(() => {
    if (!balanceFlash) return;
    const id = window.setTimeout(() => setBalanceFlash(null), 850);
    return () => window.clearTimeout(id);
  }, [balanceFlash]);

  const handlePlaceTrade = useCallback(
    (direction: TradeDirection) => {
      const entryPrice = livePricesRef.current[activeAsset.id];
      if (!entryPrice || entryPrice <= 0 || tradeAmount <= 0 || tradeAmount > balance) return;

      const now = Date.now();
      const newTrade: ActiveTrade = {
        id: `TRD-${now}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        assetId: activeAsset.id,
        symbol: activeAsset.symbol,
        direction,
        amount: tradeAmount,
        payoutPct: activePayoutPct,
        entryPrice,
        entryTime: now,
        expiryTime: now + durationSec * 1000,
        durationSec,
      };

      setBalance((prev) => Number(Math.max(0, prev - tradeAmount).toFixed(2)));
      setActiveTrades((prev) => [newTrade, ...prev]);

      if (settingsRef.current.soundEnabled) {
        soundEngine.playOrderPlaced(direction);
      }
    },
    [tradeAmount, balance, activeAsset, activePayoutPct, durationSec]
  );

  const handleToggleFullScreen = useCallback(async () => {
    if (window.electronAPI) {
      await window.electronAPI.toggleFullScreen();
    } else {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        await document.exitFullscreen?.().catch(() => {});
      }
    }
  }, []);

  const handleToggleKiosk = useCallback(async () => {
    if (window.electronAPI) {
      await window.electronAPI.toggleKiosk();
    } else {
      await handleToggleFullScreen();
    }
  }, [handleToggleFullScreen]);

  // Global Hotkeys
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'F11') {
        e.preventDefault();
        handleToggleFullScreen();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        handleToggleKiosk();
        return;
      }

      if (e.key === 'Escape') {
        if (settingsOpen) setSettingsOpen(false);
        else if (windowState.isKiosk || windowState.isFullScreen) {
          window.electronAPI?.exitKioskOrFullScreen();
        }
        return;
      }

      if (isTyping || settingsOpen) return;

      if (e.key.toLowerCase() === 'b') {
        e.preventDefault();
        handlePlaceTrade('BUY');
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        handlePlaceTrade('SELL');
      } else if (e.key === ',') {
        e.preventDefault();
        setSettingsOpen(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePlaceTrade, handleToggleFullScreen, handleToggleKiosk, settingsOpen, windowState]);

  const handleUpdateSettings = useCallback((patch: Partial<SessionSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleChartStyleChange = useCallback((chartStyle: ChartStyle) => {
    setSettings((prev) => ({ ...prev, chartStyle }));
  }, []);

  const handleResetSession = useCallback((newStartingBalance: number) => {
    setSettings((prev) => ({ ...prev, startingBalance: newStartingBalance }));
    setBalance(newStartingBalance);
    setActiveTrades([]);
    setHistory([]);
    setRecentSettlement(null);
  }, []);

  const handleTogglePinAsset = useCallback(
    (assetId: string) => {
      setPinnedAssetIds((prev) => {
        if (prev.includes(assetId)) {
          if (prev.length <= 1) return prev;
          const next = prev.filter((id) => id !== assetId);
          if (activeAssetId === assetId) setActiveAssetId(next[0]);
          return next;
        }
        return [...prev, assetId];
      });
    },
    [activeAssetId]
  );

  const handleQuickTopUp = useCallback(() => {
    setBalance(settingsRef.current.startingBalance);
  }, []);

  const handleToggleTheme = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      theme: prev.theme === 'light' ? 'dark' : 'light',
    }));
  }, []);

  const handleOpenSettings = useCallback(() => setSettingsOpen(true), []);
  const handleToggleSidebar = useCallback(() => setSidebarOpen((v) => !v), []);
  const handleToggleSound = useCallback(
    () => setSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled })),
    []
  );
  const handleClearHistory = useCallback(() => setHistory([]), []);

  const totalExposure = useMemo(
    () => activeTrades.reduce((sum, t) => sum + t.amount, 0),
    [activeTrades]
  );

  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden"
      style={{ backgroundColor: theme.appBg, color: theme.textPrimary }}
    >
      <TopBar
        assets={ASSETS}
        pinnedAssetIds={pinnedAssetIds}
        activeAssetId={activeAsset.id}
        onSelectAsset={setActiveAssetId}
        onTogglePinAsset={handleTogglePinAsset}
        tickers={tickers}
        balance={balance}
        balanceFlash={balanceFlash}
        onQuickTopUp={handleQuickTopUp}
        onToggleTheme={handleToggleTheme}
        onOpenSettings={handleOpenSettings}
        windowState={windowState}
        isElectron={isElectron}
        onToggleFullScreen={handleToggleFullScreen}
        onToggleKiosk={handleToggleKiosk}
        theme={theme}
      />

      <main className="flex-1 flex min-h-0 overflow-hidden">
        <HistorySidebar
          isOpen={sidebarOpen}
          onToggleOpen={handleToggleSidebar}
          activeTab={sidebarTab}
          onTabChange={setSidebarTab}
          activeTrades={activeTrades}
          history={history}
          assets={ASSETS}
          tickers={activeTrades.length > 0 ? tickers : EMPTY_TICKERS}
          soundEnabled={settings.soundEnabled}
          onToggleSound={handleToggleSound}
          onOpenSettings={handleOpenSettings}
          onClearHistory={handleClearHistory}
          onSelectAsset={setActiveAssetId}
          theme={theme}
        />

        <CandlestickChart
          ref={chartHandleRef}
          asset={activeAsset}
          timeframe={timeframe}
          onTimeframeChange={setTimeframe}
          activeTrades={activeTrades}
          recentSettlement={recentSettlement}
          selectedDurationSec={durationSec}
          settings={settings}
          onChartStyleChange={handleChartStyleChange}
          feedSource={feedSource}
          feedError={feedError}
          isLoadingHistory={isLoadingHistory}
        />

        <TradePanel
          asset={activeAsset}
          ticker={tickers[activeAsset.id]}
          balance={balance}
          amount={tradeAmount}
          onAmountChange={setTradeAmount}
          durationSec={durationSec}
          onDurationChange={setDurationSec}
          payoutPct={activePayoutPct}
          activeTradesCount={activeTrades.length}
          totalExposure={totalExposure}
          buyOrderFlowPct={buyOrderFlowPct}
          showSentimentBar={settings.showSentimentBar}
          showBlockchainBar={settings.showBlockchainBar}
          blockchain={blockchain}
          onPlaceTrade={handlePlaceTrade}
          theme={theme}
        />
      </main>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        feedSource={feedSource}
        onUpdateSettings={handleUpdateSettings}
        onResetSession={handleResetSession}
        onClearHistoryOnly={handleClearHistory}
        isElectron={isElectron}
        onToggleFullScreen={handleToggleFullScreen}
        onToggleKiosk={handleToggleKiosk}
        theme={theme}
      />
    </div>
  );
}
