"use client";

import { useEffect } from "react";
import { useTradingStore } from "../lib/store";
import { PriceChart } from "./price-chart";
import { TradingForm } from "./trading-form";

export function Dashboard() {
  const account = useTradingStore((state) => state.account);
  const price = useTradingStore((state) => state.price);
  const orders = useTradingStore((state) => state.orders);
  const error = useTradingStore((state) => state.error);
  const demoMode = useTradingStore((state) => state.demoMode);
  const closePosition = useTradingStore((state) => state.closePosition);
  const load = useTradingStore((state) => state.load);
  useEffect(() => { void load(); const timer = window.setInterval(() => void load(), 15000); return () => window.clearInterval(timer); }, [load]);

  return <main className="shell">
    <header className="topbar"><div className="brand"><span className="brand-mark">B</span><span>BLACKBOX</span></div><div className="status"><span className="status-dot" />{demoMode ? "Demo mode" : "Connected"}</div></header>
    <section className="hero"><div><p className="eyebrow">PAPER TRADING / BTC_USDC</p><h1>Trade with a memory.</h1><p className="muted">Practice the decision. Understand the outcome.</p></div><div className="hero-price"><span>Mark price</span><strong>${Number(price).toLocaleString()}</strong><small>Live simulation feed</small></div></section>
    {error && <div className="notice">{error}</div>}
    <section className="stats"><Stat label="Virtual balance" value={`$${Number(account.balance).toLocaleString()}`} /><Stat label="Realized P&L" value={`$${Number(account.realizedPnl).toLocaleString()}`} positive={Number(account.realizedPnl) >= 0} /><Stat label="Open exposure" value={account.position ? `${account.position.leverage}x ${account.position.side}` : "None"} /></section>
    <section className="workspace"><div className="panel chart-panel"><div className="panel-header"><div><h2>BTC / USDC</h2><p>Mark price history</p></div><span className="live-pill">● LIVE</span></div><PriceChart price={price} /></div><div className="panel"><div className="panel-header"><div><h2>Place trade</h2><p>Virtual execution</p></div></div><TradingForm /></div></section>
    <section className="lower-grid"><div className="panel"><div className="panel-header"><div><h2>Open position</h2><p>Current risk exposure</p></div>{account.position && <button className="text-button" onClick={() => void closePosition()}>Close position</button>}</div>{account.position ? <div className="position-card"><div className="position-top"><span className={account.position.side === "long" ? "badge long" : "badge short"}>{account.position.side.toUpperCase()}</span><strong>{account.position.leverage}x</strong></div><div className="position-grid"><Metric label="Entry" value={`$${Number(account.position.entryPrice).toLocaleString()}`} /><Metric label="Margin" value={`$${Number(account.position.margin).toLocaleString()}`} /><Metric label="Quantity" value={account.position.quantity} /><Metric label="Stop / target" value={`${account.position.stopLoss ?? "—"} / ${account.position.takeProfit ?? "—"}`} /></div></div> : <Empty text="No open position. Your next decision starts here." />}</div><div className="panel"><div className="panel-header"><div><h2>Event recorder</h2><p>Recent order decisions</p></div></div>{orders.length ? <div className="event-list">{orders.slice(-5).reverse().map((order) => <div className="event-row" key={order.orderId}><span className={order.accepted ? "event-icon success" : "event-icon failure"}>{order.accepted ? "✓" : "!"}</span><div><strong>{order.accepted ? "Order accepted" : "Order rejected"}</strong><small>{order.reason ?? "Position opened"}</small></div><code>{order.orderId.slice(0, 12)}</code></div>)}</div> : <Empty text="Your trade events will appear here." />}</div></section>
    <footer><span>Blackbox is a virtual-money simulator.</span><span>Every decision is recorded.</span></footer>
  </main>;
}

function Stat({ label, value, positive }: { label: string; value: string; positive?: boolean }) { return <div className="stat"><span>{label}</span><strong className={positive === undefined ? "" : positive ? "positive" : "negative"}>{value}</strong></div>; }
function Metric({ label, value }: { label: string; value: string }) { return <div><span>{label}</span><strong>{value}</strong></div>; }
function Empty({ text }: { text: string }) { return <div className="empty">{text}</div>; }
