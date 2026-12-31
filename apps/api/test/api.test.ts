import { describe, expect, test } from "bun:test";
import { createApi } from "../src/app.ts";
import { PaperTradingService } from "../src/trading-service.ts";

const session = { user: { id: "user-1", email: "trader@example.com", name: "Trader" }, session: { id: "session-1" } };

describe("Blackbox API", () => {
  test("serves health and readiness without authentication", async () => {
    const app = createApi();
    expect((await app.handle(new Request("http://localhost/health"))).status).toBe(200);
    expect((await app.handle(new Request("http://localhost/ready"))).status).toBe(200);
  });

  test("protects account routes and returns the virtual balance for a session", async () => {
    const service = new PaperTradingService();
    const app = createApi({ service, resolveSession: async () => session });
    expect((await app.handle(new Request("http://localhost/v1/account"))).status).toBe(200);
    expect(await (await app.handle(new Request("http://localhost/v1/account"))).json()).toHaveProperty("balance", "10000");
  });

  test("rejects protected requests without a session", async () => {
    const app = createApi({ resolveSession: async () => null });
    expect((await app.handle(new Request("http://localhost/v1/account"))).status).toBe(401);
  });

  test("requires idempotency and accepts a valid paper order", async () => {
    const service = new PaperTradingService();
    service.setPrice("BTC_USDC", "10000");
    const app = createApi({ service, resolveSession: async () => session });
    const missing = await app.handle(new Request("http://localhost/v1/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ market: "BTC_USDC", side: "long", quantity: "1", leverage: "5" }) }));
    expect(missing.status).toBe(400);
    const accepted = await app.handle(new Request("http://localhost/v1/orders", { method: "POST", headers: { "content-type": "application/json", "idempotency-key": "order-1" }, body: JSON.stringify({ market: "BTC_USDC", side: "long", quantity: "1", leverage: "5" }) }));
    expect(accepted.status).toBe(202);
    expect((await app.handle(new Request("http://localhost/v1/positions"))).status).toBe(200);
    const account = await (await app.handle(new Request("http://localhost/v1/account"))).json();
    const closed = await app.handle(new Request(`http://localhost/v1/positions/${account.position.id}/close`, { method: "POST" }));
    expect(closed.status).toBe(200);
  });
});
