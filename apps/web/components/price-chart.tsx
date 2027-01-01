"use client";

import { useEffect, useRef } from "react";
import { createChart, LineSeries, type IChartApi, type ISeriesApi, type Time } from "lightweight-charts";

export function PriceChart({ price }: { price: string }) {
  const container = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<"Line"> | null>(null);
  const points = useRef<Array<{ time: Time; value: number }>>([]);

  useEffect(() => {
    if (!container.current) return;
    const instance = createChart(container.current, { layout: { background: { color: "#10151b" }, textColor: "#94a3b8" }, grid: { vertLines: { color: "#1d2833" }, horzLines: { color: "#1d2833" } }, width: container.current.clientWidth, height: 360 });
    chart.current = instance;
    series.current = instance.addSeries(LineSeries, { color: "#47d7ac", lineWidth: 2 });
    const resize = () => instance.applyOptions({ width: container.current?.clientWidth ?? 0 });
    window.addEventListener("resize", resize);
    return () => { window.removeEventListener("resize", resize); instance.remove(); chart.current = null; series.current = null; };
  }, []);

  useEffect(() => {
    const value = Number(price);
    if (!series.current || !Number.isFinite(value)) return;
    const point = { time: Math.floor(Date.now() / 1000) as Time, value };
    points.current = [...points.current.slice(-60), point];
    series.current.setData(points.current);
    chart.current?.timeScale().fitContent();
  }, [price]);

  return <div ref={container} className="chart" aria-label="BTC USDC price chart" />;
}
