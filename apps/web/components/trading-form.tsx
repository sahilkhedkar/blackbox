"use client";

import { useState } from "react";
import { useTradingStore } from "../lib/store";

export function TradingForm() {
  const submitOrder = useTradingStore((state) => state.submitOrder);
  const loading = useTradingStore((state) => state.loading);
  const [side, setSide] = useState<"long" | "short">("long");
  const [quantity, setQuantity] = useState("1");
  const [leverage, setLeverage] = useState("5");
  const [stopLoss, setStopLoss] = useState("");
  const [takeProfit, setTakeProfit] = useState("");

  return <form className="trade-form" onSubmit={(event) => { event.preventDefault(); void submitOrder({ market: "BTC_USDC", side, quantity, leverage, ...(stopLoss ? { stopLoss } : {}), ...(takeProfit ? { takeProfit } : {}) }); }}>
    <div className="segmented"><button type="button" className={side === "long" ? "active long" : ""} onClick={() => setSide("long")}>Long</button><button type="button" className={side === "short" ? "active short" : ""} onClick={() => setSide("short")}>Short</button></div>
    <label>Quantity<input inputMode="numeric" value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>
    <label>Leverage<input inputMode="numeric" value={leverage} onChange={(event) => setLeverage(event.target.value)} /></label>
    <label>Stop-loss <span>optional</span><input placeholder="e.g. 95000" value={stopLoss} onChange={(event) => setStopLoss(event.target.value)} /></label>
    <label>Take-profit <span>optional</span><input placeholder="e.g. 110000" value={takeProfit} onChange={(event) => setTakeProfit(event.target.value)} /></label>
    <button className="primary" disabled={loading} type="submit">{loading ? "Processing…" : `Open ${side} position`}</button>
  </form>;
}
