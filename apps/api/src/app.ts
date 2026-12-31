import { cors } from "@elysiajs/cors";
import { Elysia, t } from "elysia";
import { PaperTradingService } from "./trading-service.ts";
import type { ApiOrderInput } from "./trading-service.ts";

export interface ApiSession { user: { id: string; email?: string; name?: string }; session: { id: string } }
export interface ApiDependencies { service?: PaperTradingService; resolveSession?: (headers: Headers) => Promise<ApiSession | null>; ready?: () => Promise<boolean>; }

const orderBody = t.Object({
  market: t.String({ minLength: 3, maxLength: 30 }), side: t.Union([t.Literal("long"), t.Literal("short")]),
  quantity: t.String({ pattern: "^[1-9][0-9]*$" }), leverage: t.String({ pattern: "^[1-9][0-9]*$" }),
  stopLoss: t.Optional(t.String({ pattern: "^[0-9]+(\\.[0-9]{1,6})?$" })), takeProfit: t.Optional(t.String({ pattern: "^[0-9]+(\\.[0-9]{1,6})?$" }))
});

const unauthorized = () => new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { "content-type": "application/json" } });

export function createApi(dependencies: ApiDependencies = {}) {
  const service = dependencies.service ?? new PaperTradingService();
  const resolveSession = dependencies.resolveSession ?? (async () => null);
  const getSession = async (headers: Headers) => resolveSession(headers);

  return new Elysia({ name: "blackbox-api" })
    .use(cors({ origin: true, credentials: true }))
    .get("/health", () => ({ status: "ok", service: "blackbox-api" }))
    .get("/ready", async ({ set }) => {
      const ready = dependencies.ready ? await dependencies.ready() : true;
      if (!ready) { set.status = 503; return { status: "not_ready" }; }
      return { status: "ready" };
    })
    .get("/v1/me", async ({ request }) => {
      const session = await getSession(request.headers);
      return session ? session.user : unauthorized();
    })
    .get("/v1/account", async ({ request }) => {
      const session = await getSession(request.headers);
      if (!session) return unauthorized();
      const state = service.getState(session.user.id);
      return { accountId: state.accountId, balance: state.balance.toString(), realizedPnl: state.realizedPnl.toString(), position: state.position ? serializePosition(state.position) : null };
    })
    .get("/v1/positions", async ({ request }) => {
      const session = await getSession(request.headers);
      if (!session) return unauthorized();
      const position = service.getPosition(session.user.id);
      return { positions: position ? [serializePosition(position)] : [] };
    })
    .get("/v1/market/:market/price", ({ params, set }) => {
      const price = service.getPrice(params.market);
      if (!price) { set.status = 404; return { error: "market_price_unavailable" }; }
      return { market: params.market, markPrice: price.toString() };
    }, { params: t.Object({ market: t.String({ minLength: 3, maxLength: 30 }) }) })
    .get("/v1/orders", async ({ request }) => {
      const session = await getSession(request.headers);
      if (!session) return unauthorized();
      return { orders: service.getOrders(session.user.id).map((order) => ({ accepted: order.accepted, reason: order.reason, orderId: order.orderId })) };
    })
    .post("/v1/orders", async ({ request, body, set }) => {
      const session = await getSession(request.headers);
      if (!session) return unauthorized();
      const idempotencyKey = request.headers.get("idempotency-key");
      if (!idempotencyKey) { set.status = 400; return { error: "idempotency_key_required" }; }
      const result = service.submitOrder(session.user.id, idempotencyKey, body as ApiOrderInput);
      if (!result.accepted) { set.status = 422; return { error: result.reason, orderId: result.orderId }; }
      set.status = 202;
      return { accepted: true, orderId: result.orderId };
    }, { body: orderBody })
    .post("/v1/positions/:positionId/close", async ({ request, params, set }) => {
      const session = await getSession(request.headers);
      if (!session) return unauthorized();
      const current = service.getPosition(session.user.id);
      if (!current || current.id !== params.positionId) { set.status = 404; return { error: "position_not_found" }; }
      const result = service.closePosition(session.user.id);
      if (!result.closed) { set.status = 422; return { error: result.reason }; }
      return { closed: true, positionId: params.positionId };
    }, { params: t.Object({ positionId: t.String({ minLength: 1 }) }) });
}

function serializePosition(position: NonNullable<ReturnType<PaperTradingService["getState"]>["position"]>) {
  return { id: position.id, market: position.market, side: position.side, quantity: position.quantity.toString(), entryPrice: position.entryPrice.toString(), leverage: position.leverage.toString(), margin: position.margin.toString(), stopLoss: position.stopLoss?.toString() ?? null, takeProfit: position.takeProfit?.toString() ?? null };
}

