import { BlockchainSnapshot } from '../types/trading';

/**
 * Free Real-Time Bitcoin Blockchain WebSocket (mempool.space — zero API key, CORS enabled).
 * Streams live Bitcoin block height, recommended fee rate (sat/vB), and unconfirmed mempool count.
 */
export class BitcoinBlockchainStream {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private feePollTimer: number | null = null;
  private destroyed = false;
  private state: BlockchainSnapshot = {
    blockHeight: 0,
    fastestFee: 0,
    mempoolTxCount: 0,
    connected: false,
  };

  start(onUpdate: (snap: BlockchainSnapshot) => void): void {
    this.stop();
    this.destroyed = false;

    // 1. Instant REST snapshot so telemetry appears immediately
    (async () => {
      try {
        const [heightRes, feeRes, mempoolRes] = await Promise.all([
          fetch('https://mempool.space/api/blocks/tip/height'),
          fetch('https://mempool.space/api/v1/fees/recommended'),
          fetch('https://mempool.space/api/mempool'),
        ]);
        if (this.destroyed) return;
        const height = heightRes.ok ? Number(await heightRes.text()) : 0;
        const fees = feeRes.ok ? ((await feeRes.json()) as { fastestFee?: number }) : {};
        const mempool = mempoolRes.ok ? ((await mempoolRes.json()) as { count?: number }) : {};

        this.state = {
          blockHeight: Number.isFinite(height) ? height : this.state.blockHeight,
          fastestFee: fees.fastestFee ?? this.state.fastestFee,
          mempoolTxCount: mempool.count ?? this.state.mempoolTxCount,
          connected: true,
        };
        onUpdate({ ...this.state });
      } catch {
        // Ignore initial REST failure; WS below will retry
      }
    })();

    // 2. Live Mempool Blockchain WebSocket (blocks only — avoids giant stats payloads on main thread)
    this.openWs(onUpdate);

    // 3. Lightweight 30s fee + mempool count refresh
    this.feePollTimer = window.setInterval(async () => {
      if (this.destroyed) return;
      try {
        const [feeRes, mempoolRes] = await Promise.all([
          fetch('https://mempool.space/api/v1/fees/recommended'),
          fetch('https://mempool.space/api/mempool'),
        ]);
        if (this.destroyed) return;
        const fees = feeRes.ok ? ((await feeRes.json()) as { fastestFee?: number }) : {};
        const mempool = mempoolRes.ok ? ((await mempoolRes.json()) as { count?: number }) : {};
        this.state.fastestFee = fees.fastestFee ?? this.state.fastestFee;
        this.state.mempoolTxCount = mempool.count ?? this.state.mempoolTxCount;
        onUpdate({ ...this.state });
      } catch {
        // Ignore
      }
    }, 30000);
  }

  private openWs(onUpdate: (snap: BlockchainSnapshot) => void): void {
    if (this.destroyed) return;
    try {
      const ws = new WebSocket('wss://mempool.space/api/v1/ws');
      this.ws = ws;

      ws.onopen = () => {
        if (this.destroyed) return;
        this.state.connected = true;
        ws.send(JSON.stringify({ action: 'want', data: ['blocks'] }));
        onUpdate({ ...this.state });
      };

      ws.onmessage = (evt) => {
        if (this.destroyed) return;
        try {
          const msg = JSON.parse(evt.data as string) as {
            block?: { height?: number };
            blocks?: Array<{ height?: number }>;
            fees?: { fastestFee?: number };
            mempoolInfo?: { size?: number };
          };

          let changed = false;
          if (msg.block?.height) {
            this.state.blockHeight = msg.block.height;
            changed = true;
          } else if (msg.blocks && msg.blocks.length > 0 && msg.blocks[0]?.height) {
            this.state.blockHeight = Math.max(this.state.blockHeight, msg.blocks[0].height);
            changed = true;
          }
          if (msg.fees?.fastestFee !== undefined) {
            this.state.fastestFee = msg.fees.fastestFee;
            changed = true;
          }
          if (msg.mempoolInfo?.size !== undefined) {
            this.state.mempoolTxCount = msg.mempoolInfo.size;
            changed = true;
          }
          if (changed) {
            onUpdate({ ...this.state });
          }
        } catch {
          // Ignore
        }
      };

      ws.onclose = () => {
        if (this.destroyed) return;
        this.state.connected = false;
        onUpdate({ ...this.state });
        this.reconnectTimer = window.setTimeout(() => {
          if (!this.destroyed) this.openWs(onUpdate);
        }, 5000);
      };
    } catch {
      // Ignore
    }
  }

  stop(): void {
    this.destroyed = true;
    if (this.feePollTimer !== null) {
      window.clearInterval(this.feePollTimer);
      this.feePollTimer = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
  }
}
