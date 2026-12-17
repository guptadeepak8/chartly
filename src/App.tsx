import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BlockchainSnapshot,
  ChartStyle,
  ClosedTrade,
  FeedSource,
  Position,
  SessionSettings,
  TickerSnapshot,
  Timeframe,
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
  balance: 'chartly_spot_balance_v1',
  positions: 'chartly_spot_positions_v1',
  history: 'chartly_spot_history_v1',
  settings: 'chartly_spot_settings_v1',
  pinnedAssets: 'chartly_pinned_v2',
};

const EMPTY_TICKERS: Record<string, TickerSnapshot> = {};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const isElectron = typeof window !== 'undefined' && Boolean(window.electronAPI);

  const [settings, setSettings] = useState<SessionSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadFromStorage<Partial<SessionSettings>>(STORAGE_KEYS.settings, {}),
  }));
  const [balance, setBalance] = useState<number>(() =>
    loadFromStorage<number>(STORAGE_KEYS.balance, DEFAULT_SETTINGS.startingBalance)
  );
  const [positions, setPositions] = useState<Position[]>(() =>
    loadFromStorage<Position[]>(STORAGE_KEYS.positions, [])
  );
  const [history, setHistory] = useState<ClosedTrade[]>(() =>
    loadFromStorage<ClosedTrade[]>(STORAGE_KEYS.history, [])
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

  const [activeAssetId, setActiveAssetId] = useState<string>('BTCUSDT');
  const [timeframe, setTimeframe] = useState<Timeframe>('15s');
  const [qty, setQty] = useState<number>(ASSETS[0].defaultQty);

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

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [sidebarTab, setSidebarTab] = useState<'active' | 'history'>('active');
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [balanceFlash, setBalanceFlash] = useState<'win' | 'loss' | null>(null);
  const [recentClose, setRecentClose] = useState<ClosedTrade | null>(null);
  const [windowState, setWindowState] = useState<WindowState>({
    isMaximized: false,
    isFullScreen: false,
    isKiosk: false,
  });

  const chartHandleRef = useRef<CandlestickChartHandle | null>(null);
  const livePricesRef = useRef<Record<string, number>>({});
  const pendingActivePriceRef = useRef<{ assetId: string; price: number } | null>(null);
  const orderFlowWindowRef = useRef<{ buys: number; sells: number }>({ buys: 5, sells: 5 });
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const balanceRef = useRef(balance);
  balanceRef.current = balance;
  const positionsRef = useRef(positions);
  positionsRef.current = positions;

  const activeAsset = useMemo(
    () => ASSETS.find((a) => a.id === activeAssetId) ?? ASSETS[0],
    [activeAssetId]
  );
  const activePosition = useMemo(
    () => positions.find((p) => p.assetId === activeAsset.id),
    [positions, activeAsset.id]
  );
  const theme = resolveTheme(settings.theme);

  // Update default quantity when switching assets
  const handleSelectAsset = useCallback((assetId: string) => {
    setActiveAssetId(assetId);
    const nextAsset = ASSETS.find((a) => a.id === assetId);
    if (nextAsset) {
      const held = positionsRef.current.find((p) => p.assetId === assetId);
      setQty(held ? held.qty : nextAsset.defaultQty);
    }
  }, []);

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
      localStorage.setItem(STORAGE_KEYS.positions, JSON.stringify(positions));
    } catch {
      // Ignore
    }
  }, [positions]);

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

  // Window state sync
  useEffect(() => {
    if (!window.electronAPI) return;
    window.electronAPI.getWindowState().then(setWindowState).catch(() => {});
    return window.electronAPI.onWindowStateChange(setWindowState);
  }, []);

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

  // 1. Live Multi-Asset Ticker Stream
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

  // 1B. Live Bitcoin Blockchain Stream
  useEffect(() => {
    const chain = new BitcoinBlockchainStream();
    chain.start(setBlockchain);
    return () => chain.stop();
  }, []);

  // 2. Active Asset High-Frequency Trade Stream -> Imperative 60fps Chart Updates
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
        livePricesRef.current[event.assetId] = event.price;
        pendingActivePriceRef.current = { assetId: event.assetId, price: event.price };
        chartHandleRef.current?.pushTick(event.candle, event.price, event.latencyMs, event.source);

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

    return () => feed.disconnect();
  }, [activeAsset.id, timeframe, settings.feedProvider]);

  // 3. Lightweight 2Hz UI Flush for Side Panel Price & Flow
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

  useEffect(() => {
    if (!recentClose) return;
    const id = window.setTimeout(() => setRecentClose(null), 2800);
    return () => window.clearTimeout(id);
  }, [recentClose]);

  useEffect(() => {
    if (!balanceFlash) return;
    const id = window.setTimeout(() => setBalanceFlash(null), 850);
    return () => window.clearTimeout(id);
  }, [balanceFlash]);

  // BUY: Purchase Qty at live price -> opens or adds to position with weighted avg entry
  const handleBuy = useCallback(
    (buyQty: number) => {
      const price = livePricesRef.current[activeAsset.id];
      if (!price || price <= 0 || buyQty <= 0) return;
      const cost = buyQty * price;
      if (cost > balanceRef.current + 0.001) return;

      setBalance((prev) => Number(Math.max(0, prev - cost).toFixed(2)));

      setPositions((prev) => {
        const existing = prev.find((p) => p.assetId === activeAsset.id);
        if (!existing) {
          return [
            {
              assetId: activeAsset.id,
              symbol: activeAsset.symbol,
              baseSymbol: activeAsset.baseSymbol,
              qty: buyQty,
              avgEntryPrice: price,
              openedAt: Date.now(),
            },
            ...prev,
          ];
        }
        const totalQty = existing.qty + buyQty;
        const avgEntry = (existing.qty * existing.avgEntryPrice + buyQty * price) / totalQty;
        return prev.map((p) =>
          p.assetId === activeAsset.id
            ? { ...p, qty: Number(totalQty.toFixed(8)), avgEntryPrice: avgEntry }
            : p
        );
      });

      if (settingsRef.current.soundEnabled) {
        soundEngine.playOrderPlaced('BUY');
      }
    },
    [activeAsset]
  );

  // SELL: Close partial or full held position at live price -> credit proceeds & log realized P&L
  const handleSellAsset = useCallback((assetId: string, requestedQty: number) => {
    const pos = positionsRef.current.find((p) => p.assetId === assetId);
    if (!pos || pos.qty <= 0 || requestedQty <= 0) return;

    const sellPrice = livePricesRef.current[assetId] ?? pos.avgEntryPrice;
    if (!sellPrice || sellPrice <= 0) return;

    const sellQty = Math.min(pos.qty, requestedQty);
    const proceeds = sellQty * sellPrice;
    const pnl = Number(((sellPrice - pos.avgEntryPrice) * sellQty).toFixed(2));
    const pnlPct =
      pos.avgEntryPrice > 0 ? ((sellPrice - pos.avgEntryPrice) / pos.avgEntryPrice) * 100 : 0;

    setBalance((prev) => Number((prev + proceeds).toFixed(2)));

    const remaining = Number((pos.qty - sellQty).toFixed(8));
    setPositions((prev) =>
      remaining <= 1e-8
        ? prev.filter((p) => p.assetId !== assetId)
        : prev.map((p) => (p.assetId === assetId ? { ...p, qty: remaining } : p))
    );

    const closed: ClosedTrade = {
      id: `CLS-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      assetId: pos.assetId,
      symbol: pos.symbol,
      baseSymbol: pos.baseSymbol,
      qty: sellQty,
      buyPrice: pos.avgEntryPrice,
      sellPrice,
      pnl,
      pnlPct,
      closedAt: Date.now(),
    };

    setHistory((prev) => [closed, ...prev].slice(0, 200));
    setRecentClose(closed);
    setBalanceFlash(pnl >= 0 ? 'win' : 'loss');

    if (settingsRef.current.soundEnabled) {
      if (pnl >= 0) soundEngine.playTradeWin();
      else soundEngine.playTradeLoss();
    }
  }, []);

  const handleSellActive = useCallback(
    (sellQty: number) => handleSellAsset(activeAsset.id, sellQty),
    [activeAsset.id, handleSellAsset]
  );

  const handleToggleFullScreen = useCallback(async () => {
    if (window.electronAPI) {
      await window.electronAPI.toggleFullScreen();
    } else if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      await document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleToggleKiosk = useCallback(async () => {
    if (window.electronAPI) {
      await window.electronAPI.toggleKiosk();
    } else {
      await handleToggleFullScreen();
    }
  }, [handleToggleFullScreen]);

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
        handleBuy(qty);
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSellActive(qty);
      } else if (e.key === ',') {
        e.preventDefault();
        setSettingsOpen(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBuy, handleSellActive, qty, handleToggleFullScreen, handleToggleKiosk, settingsOpen, windowState]);

  const handleUpdateSettings = useCallback((patch: Partial<SessionSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleChartStyleChange = useCallback((chartStyle: ChartStyle) => {
    setSettings((prev) => ({ ...prev, chartStyle }));
  }, []);

  const handleResetSession = useCallback((newStartingBalance: number) => {
    setSettings((prev) => ({ ...prev, startingBalance: newStartingBalance }));
    setBalance(newStartingBalance);
    setPositions([]);
    setHistory([]);
    setRecentClose(null);
  }, []);

  const handleTogglePinAsset = useCallback(
    (assetId: string) => {
      setPinnedAssetIds((prev) => {
        if (prev.includes(assetId)) {
          if (prev.length <= 1) return prev;
          const next = prev.filter((id) => id !== assetId);
          if (activeAssetId === assetId) handleSelectAsset(next[0]);
          return next;
        }
        return [...prev, assetId];
      });
    },
    [activeAssetId, handleSelectAsset]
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

  const totalPositionsValue = useMemo(
    () =>
      positions.reduce((sum, p) => {
        const px = tickers[p.assetId]?.price ?? p.avgEntryPrice;
        return sum + p.qty * px;
      }, 0),
    [positions, tickers]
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
        onSelectAsset={handleSelectAsset}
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
          positions={positions}
          history={history}
          assets={ASSETS}
          tickers={positions.length > 0 ? tickers : EMPTY_TICKERS}
          soundEnabled={settings.soundEnabled}
          onToggleSound={handleToggleSound}
          onOpenSettings={handleOpenSettings}
          onClearHistory={handleClearHistory}
          onSelectAsset={handleSelectAsset}
          onSellPosition={handleSellAsset}
          theme={theme}
        />

        <CandlestickChart
          ref={chartHandleRef}
          asset={activeAsset}
          timeframe={timeframe}
          onTimeframeChange={setTimeframe}
          position={activePosition}
          recentClose={recentClose}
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
          qty={qty}
          onQtyChange={setQty}
          position={activePosition}
          totalPositionsValue={totalPositionsValue}
          openCount={positions.length}
          buyOrderFlowPct={buyOrderFlowPct}
          showSentimentBar={settings.showSentimentBar}
          showBlockchainBar={settings.showBlockchainBar}
          blockchain={blockchain}
          onBuy={handleBuy}
          onSell={handleSellActive}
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
