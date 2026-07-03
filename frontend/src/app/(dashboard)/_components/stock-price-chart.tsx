"use client";

import { useMemo, useState } from "react";
import ReactECharts from "echarts-for-react";

import {
  type PriceHistory,
  type PriceHistoryPeriod,
  filterPriceHistory,
} from "@/lib/stock-analysis";
import { useMediaQuery } from "@/hooks/use-media-query";

const PERIOD_OPTIONS: { label: string; value: PriceHistoryPeriod }[] = [
  { label: "1M", value: "1_month" },
  { label: "3M", value: "3_month" },
  { label: "1Y", value: "1_year" },
  { label: "3Y", value: "3_year" },
  { label: "5Y", value: "5_year" },
  { label: "10Y", value: "10_year" },
  { label: "Max", value: "max" },
];

interface StockPriceChartProps {
  history: PriceHistory;
  ticker?: string | null;
  compact?: boolean;
}

function formatPrice(value: number, currency?: string): string {
  const symbol = currency === "USD" || !currency ? "$" : `${currency} `;
  return `${symbol}${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function StockPriceChart({
  history,
  ticker,
  compact = false,
}: StockPriceChartProps) {
  const [period, setPeriod] = useState<PriceHistoryPeriod>("1_year");
  const isWide = useMediaQuery("(min-width: 640px)");

  const filtered = useMemo(
    () => filterPriceHistory(history, period),
    [history, period],
  );

  const changePct = useMemo(() => {
    if (filtered.closes.length < 2) return null;
    const start = filtered.closes[0];
    const end = filtered.closes[filtered.closes.length - 1];
    if (!start) return null;
    return ((end / start - 1) * 100).toFixed(2);
  }, [filtered]);

  const option = useMemo(
    () => ({
      animation: true,
      grid: { left: isWide ? 48 : 36, right: isWide ? 16 : 8, top: 16, bottom: 28 },
      tooltip: {
        trigger: "axis" as const,
        backgroundColor: "rgba(10, 14, 23, 0.95)",
        borderColor: "rgba(255, 255, 255, 0.08)",
        borderWidth: 1,
        textStyle: { color: "#ccc", fontSize: 12 },
        formatter: (params: { axisValue: string; data: number }[]) => {
          const point = params[0];
          if (!point) return "";
          return `${point.axisValue}<br/><strong>${formatPrice(point.data, history.currency)}</strong>`;
        },
      },
      xAxis: {
        type: "category" as const,
        data: filtered.dates,
        boundaryGap: false,
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.08)" } },
        axisLabel: {
          color: "rgba(255,255,255,0.35)",
          fontSize: 10,
          formatter: (value: string) => value.slice(0, 7),
        },
        axisTick: { show: false },
      },
      yAxis: {
        type: "value" as const,
        scale: true,
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.05)" } },
        axisLabel: {
          color: "rgba(255,255,255,0.35)",
          fontSize: 10,
          formatter: (value: number) =>
            value >= 1000 ? `${(value / 1000).toFixed(1)}k` : value.toFixed(0),
        },
      },
      series: [
        {
          type: "line" as const,
          data: filtered.closes,
          showSymbol: false,
          smooth: 0.15,
          lineStyle: { width: 2, color: "#00d4ff" },
          areaStyle: {
            color: {
              type: "linear" as const,
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: "rgba(0, 212, 255, 0.25)" },
                { offset: 1, color: "rgba(0, 212, 255, 0)" },
              ],
            },
          },
        },
      ],
      backgroundColor: "transparent",
    }),
    [filtered, history.currency, isWide],
  );

  if (!history.dates.length) return null;

  return (
    <div className={compact ? "space-y-3" : "space-y-4"}>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div>
          {!compact && (
            <p className="text-[11px] font-medium uppercase tracking-widest text-white/40">
              Price evolution{ticker ? ` · ${ticker}` : ""}
            </p>
          )}
          {changePct != null && (
            <p
              className={`${compact ? "" : "mt-1"} text-sm font-medium ${
                parseFloat(changePct) >= 0 ? "text-emerald-400" : "text-red-400"
              }`}
            >
              {parseFloat(changePct) >= 0 ? "+" : ""}
              {changePct}% in selected period
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-1">
          {PERIOD_OPTIONS.map(({ label, value }) => {
            const active = period === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setPeriod(value)}
                className={`cursor-pointer px-2 py-1 text-xs font-medium transition ${
                  active
                    ? "border-b border-white/50 text-white/90"
                    : "border-b border-transparent text-white/35 hover:text-white/60"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
      <ReactECharts
        option={option}
        style={{ height: compact ? "clamp(220px, 45vw, 260px)" : "clamp(220px, 45vw, 320px)", width: "100%" }}
        notMerge
        lazyUpdate
      />
    </div>
  );
}
