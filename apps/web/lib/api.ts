export interface AccountResponse { accountId: string; balance: string; realizedPnl: string; position: PositionResponse | null; }
export interface PositionResponse { id: string; market: string; side: "long" | "short"; quantity: string; entryPrice: string; leverage: string; margin: string; stopLoss: string | null; takeProfit: string | null; }
export interface OrderResponse { accepted: boolean; reason?: string; orderId: string; }
export interface ApiOrderInput { market: string; side: "long" | "short"; quantity: string; leverage: string; stopLoss?: string; takeProfit?: string; }

const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, { ...init, credentials: "include", headers: { "content-type": "application/json", ...init?.headers } });
  if (!response.ok) throw new Error((await response.json().catch(() => ({ error: "request_failed" }))).error ?? "request_failed");
  return response.json() as Promise<T>;
}

export const api = {
  account: () => request<AccountResponse>("/v1/account"),
  price: (market: string) => request<{ market: string; markPrice: string }>(`/v1/market/${market}/price`),
  positions: () => request<{ positions: PositionResponse[] }>("/v1/positions"),
  orders: () => request<{ orders: OrderResponse[] }>("/v1/orders"),
  submitOrder: (input: ApiOrderInput) => request<OrderResponse>("/v1/orders", { method: "POST", headers: { "idempotency-key": crypto.randomUUID() }, body: JSON.stringify(input) }),
  closePosition: (positionId: string) => request<{ closed: boolean }>(`/v1/positions/${positionId}/close`, { method: "POST" })
};
