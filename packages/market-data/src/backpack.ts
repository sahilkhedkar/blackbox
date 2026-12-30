import type { PriceTick } from "@blackbox/contracts";
import { normalizePriceTick, type MarketDataProvider } from "./provider.ts";

export interface BackpackTicker {
  symbol?: string;
  lastPrice?: string;
  price?: string;
  markPrice?: string;
}

export interface BackpackStreamEnvelope {
  stream?: string;
  data?: Record<string, unknown>;
}

export interface BackpackClientOptions {
  market?: string;
  restBaseUrl?: string;
  websocketUrl?: string;
  fetcher?: typeof fetch;
  socketFactory?: (url: string) => WebSocket;
  now?: () => number;
}

export class BackpackMarketData implements MarketDataProvider {
  readonly name = "backpack";
  readonly market: string;
  private readonly restBaseUrl: string;
  private readonly websocketUrl: string;
  private readonly fetcher: typeof fetch;
  private readonly socketFactory: (url: string) => WebSocket;
  private readonly now: () => number;
  private socket: WebSocket | undefined;
  private sequence = 0;

  constructor(options: BackpackClientOptions = {}) {
    this.market = options.market ?? "BTC_USDC";
    this.restBaseUrl = options.restBaseUrl ?? "https://api.backpack.exchange";
    this.websocketUrl = options.websocketUrl ?? "wss://ws.backpack.exchange";
    this.fetcher = options.fetcher ?? fetch;
    this.socketFactory = options.socketFactory ?? ((url) => new WebSocket(url));
    this.now = options.now ?? Date.now;
  }

  async latest(): Promise<PriceTick> {
    const response = await this.fetcher(`${this.restBaseUrl}/api/v1/ticker?symbol=${encodeURIComponent(this.market)}`);
    if (!response.ok) throw new Error(`backpack_ticker_http_${response.status}`);
    const ticker = await response.json() as BackpackTicker;
    const markPrice = ticker.lastPrice ?? ticker.markPrice ?? ticker.price;
    if (!markPrice) throw new Error("backpack_ticker_missing_price");
    return normalizePriceTick({ market: ticker.symbol ?? this.market, markPrice, provider: this.name, observedAt: this.now(), sequence: ++this.sequence });
  }

  async connect(onTick: (tick: PriceTick) => void, onError?: (error: Error) => void): Promise<void> {
    const socket = this.socketFactory(this.websocketUrl);
    this.socket = socket;
    await new Promise<void>((resolve, reject) => {
      socket.onopen = () => {
        socket.send(JSON.stringify({ method: "SUBSCRIBE", params: [`trade.${this.market}`] }));
        resolve();
      };
      socket.onerror = () => {
        const error = new Error("backpack_websocket_error");
        onError?.(error);
        reject(error);
      };
      socket.onmessage = (message) => {
        try {
          const envelope = JSON.parse(String(message.data)) as BackpackStreamEnvelope;
          const data = envelope.data ?? envelope as unknown as Record<string, unknown>;
          const markPrice = findPrice(data);
          if (!markPrice) return;
          const market = String(data.symbol ?? this.market);
          onTick(normalizePriceTick({ market, markPrice, provider: this.name, observedAt: this.now(), sequence: ++this.sequence }));
        } catch (error) {
          onError?.(error instanceof Error ? error : new Error("backpack_message_parse_error"));
        }
      };
    });
  }

  close(): void {
    this.socket?.close();
    this.socket = undefined;
  }
}

function findPrice(data: Record<string, unknown>): string | undefined {
  for (const key of ["price", "lastPrice", "markPrice", "p", "P"]) {
    const value = data[key];
    if (typeof value === "string" && value.length > 0) return value;
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return undefined;
}
