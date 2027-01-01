import { create } from "zustand";
import { api, type AccountResponse, type ApiOrderInput, type OrderResponse } from "./api";

interface TradingStore {
  account: AccountResponse;
  price: string;
  orders: OrderResponse[];
  loading: boolean;
  error: string | null;
  demoMode: boolean;
  load: () => Promise<void>;
  submitOrder: (input: ApiOrderInput) => Promise<void>;
  closePosition: () => Promise<void>;
}

const demoAccount: AccountResponse = { accountId: "demo-trader", balance: "10000", realizedPnl: "0", position: null };

export const useTradingStore = create<TradingStore>()((set, get) => ({
  account: demoAccount,
  price: "100000",
  orders: [],
  loading: false,
  error: null,
  demoMode: true,
  async load() {
    set({ loading: true, error: null });
    try {
      const [account, price, orders] = await Promise.all([api.account(), api.price("BTC_USDC"), api.orders()]);
      set({ account, price: price.markPrice, orders: orders.orders, loading: false, demoMode: false });
    } catch {
      set({ loading: false, demoMode: true, error: "API unavailable — showing demo account" });
    }
  },
  async submitOrder(input) {
    set({ loading: true, error: null });
    try {
      const order = await api.submitOrder(input);
      set({ orders: [...get().orders, order], loading: false, demoMode: false });
      await get().load();
    } catch {
      if (get().demoMode) {
        const price = Number(get().price);
        const quantity = Number(input.quantity);
        const leverage = Number(input.leverage);
        const margin = price * quantity / leverage;
        if (margin > Number(get().account.balance)) { set({ loading: false, error: "Insufficient demo margin" }); return; }
        set({ loading: false, account: { ...get().account, balance: String(Number(get().account.balance) - margin), position: { id: `demo-${Date.now()}`, market: input.market, side: input.side, quantity: input.quantity, entryPrice: get().price, leverage: input.leverage, margin: String(margin), stopLoss: input.stopLoss ?? null, takeProfit: input.takeProfit ?? null } }, orders: [...get().orders, { accepted: true, orderId: `demo-${Date.now()}` }] });
      } else set({ loading: false, error: "Order submission failed" });
    }
  },
  async closePosition() {
    const position = get().account.position;
    if (!position) return;
    set({ loading: true, error: null });
    try {
      await api.closePosition(position.id);
      await get().load();
    } catch {
      if (get().demoMode) set({ loading: false, account: { ...get().account, position: null } });
      else set({ loading: false, error: "Position close failed" });
    }
  }
}));
