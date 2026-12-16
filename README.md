# Chartly — Local Trading Dashboard & 60fps Candlestick Terminal

A standalone **React + TypeScript + Tailwind CSS + Electron** desktop trading terminal built for high-precision UI prototyping, real-time candlestick visualization, and local fixed-time trade simulation (zero live brokerage accounts or real order execution).

## Highlights

- **60fps Real-Time Japanese Candlestick Chart:** Powered by **TradingView Lightweight Charts** paired with a synchronized 60fps HTML5 Canvas overlay for live pulsing price beacons, horizontal entry lines, gliding vertical expiration lines, and floating live ITM/OTM P&L countdown pills.
- **Pluggable Market Data Feed (`MarketFeedAdapter`):** Streams real tick-by-tick live crypto trades via Binance public WebSocket (`BTC/USD`, `ETH/USD`, `SOL/USD`) with automatic seamless fallback to a 12Hz synthetic tick engine for Forex/Gold (`EUR/USD`, `GBP/USD`, `XAU/USD`) and offline sessions.
- **Interactive Mock Trade Execution:** Place timed **BUY / SELL** positions (`5s` – `5m`), watch live entry lines & countdown timers on the chart, and automatically settle mock balance + local session history (with CSV export) on expiration.
- **Borderless Electron Desktop App:** Frameless custom chrome, native **Full-Screen (`F11`)**, **Kiosk Mode (`Ctrl+Shift+K`)**, and pre-configured `electron-builder` targets for Windows (`.exe` / portable) and macOS (`.dmg` universal arm64/x64).
- **Local Session Settings Panel:** Customize starting mock balance, reset history, override payouts, switch chart styles (`Candles`, `Hollow`, `Area`), toggle grid/volume/HUDs, and switch token-driven theme skins.

## Commands

```bash
# Install dependencies
npm install

# Run in Electron desktop dev mode (Vite HMR + Electron)
npm run electron:dev

# Run web preview only (for browser testing or static hosting)
npm run dev

# Build and launch standalone Electron app locally
npm run electron:start

# Package standalone installers
npm run package:win   # Windows NSIS installer + Portable .exe
npm run package:mac   # macOS .dmg (arm64 + x64)
```

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `B` | Place BUY / Higher mock trade |
| `S` | Place SELL / Lower mock trade |
| `F11` | Toggle Borderless Full-Screen |
| `Ctrl+Shift+K` | Toggle Electron Kiosk Mode |
| `,` | Open Local Session Settings |
| `Esc` | Close Modal / Exit Kiosk or Full-Screen |
