"use client";

import { useMemo, useState } from "react";
import ReactECharts from "echarts-for-react";

import InfoRoundButton from "@/app/(dashboard)/_components/info-round-button";
import {
  type ComparisonChartMode,
  type ComparisonElement,
  buildClientPriceComparison,
  formatComparisonPrice,
} from "@/lib/comparison";
import type { PriceHistoryPeriod } from "@/lib/stock-analysis";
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

const VIEW_OPTIONS: {
  label: string;
  value: ComparisonChartMode;
  title: string;
  tooltip: string;
}[] = [
  {
    label: "Normalized",
    value: "normalized",
    title: "Normalized evolution (base 100)",
    tooltip:
      "Each asset is rebased to 100 at the start of the selected period. " +
      "Use this view to compare relative performance regardless of price level.",
  },
  {
    label: "Absolute",
    value: "absolute",
    title: "Absolute price",
    tooltip:
      "Shows the actual market price over time. Each asset uses its own " +
      "price scale (left and right axis) so both lines remain readable.",
  },
];

interface ComparePriceChartProps {
  elements: ComparisonElement[];
}

export default function ComparePriceChart({ elements }: ComparePriceChartProps) {
  const [period, setPeriod] = useState<PriceHistoryPeriod>("1_year");
  const [mode, setMode] = useState<ComparisonChartMode>("normalized");
  const isWide = useMediaQuery("(min-width: 640px)");
  const isLarge = useMediaQuery("(min-width: 1024px)");

  const chart = useMemo(
    () => buildClientPriceComparison(elements, period, mode),
    [elements, period, mode],
  );

  const activeView = VIEW_OPTIONS.find((option) => option.value === mode) ?? VIEW_OPTIONS[0];

  const option = useMemo(() => {
    if (!chart) return null;

    const isAbsolute = mode === "absolute";
    const useDualAxis = isAbsolute && isLarge;
    const gridLeft = isWide ? 52 : 36;
    const gridRight = useDualAxis ? 52 : isWide ? 16 : 8;

    return {
      animation: true,
      legend: {
        data: chart.series.map((s) => s.label),
        bottom: 0,
        textStyle: { color: "rgba(255,255,255,0.55)", fontSize: 11 },
        icon: "roundRect",
        itemWidth: 12,
        itemHeight: 3,
      },
      grid: { left: gridLeft, right: gridRight, top: 16, bottom: 44 },
      tooltip: {
        trigger: "axis" as const,
        backgroundColor: "rgba(10, 14, 23, 0.95)",
        borderColor: "rgba(255, 255, 255, 0.08)",
        borderWidth: 1,
        textStyle: { color: "#ccc", fontSize: 12 },
        formatter: (
          params: Array<{ axisValue?: string; seriesName: string; data: number; color: string }>,
        ) => {
          if (!params.length) return "";
          const header = params[0]?.axisValue ?? "";
          const lines = params.map((point) => {
            const series = chart.series.find((s) => s.label === point.seriesName);
            const formatted = isAbsolute
              ? formatComparisonPrice(point.data, series?.currency)
              : point.data?.toFixed(2);
            const suffix = isAbsolute ? "" : " (base 100)";
            return `<span style="color:${point.color}">●</span> ${point.seriesName}: <strong>${formatted}</strong>${suffix}`;
          });
          return `${header}<br/>${lines.join("<br/>")}`;
        },
      },
      xAxis: {
        type: "category" as const,
        data: chart.dates,
        boundaryGap: false,
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.08)" } },
        axisLabel: {
          color: "rgba(255,255,255,0.35)",
          fontSize: 10,
          formatter: (value: string) => value.slice(0, 7),
        },
        axisTick: { show: false },
      },
      yAxis: useDualAxis
        ? chart.series.map((s, index) => ({
            type: "value" as const,
            scale: true,
            position: (index === 0 ? "left" : "right") as "left" | "right",
            alignTicks: true,
            splitLine: {
              show: index === 0,
              lineStyle: { color: "rgba(255,255,255,0.05)" },
            },
            axisLine: { show: true, lineStyle: { color: s.color, opacity: 0.35 } },
            axisLabel: {
              color: s.color,
              fontSize: 10,
              formatter: (value: number) =>
                value >= 1000 ? `${(value / 1000).toFixed(1)}k` : value.toFixed(0),
            },
          }))
        : {
            type: "value" as const,
            scale: true,
            splitLine: { lineStyle: { color: "rgba(255,255,255,0.05)" } },
            axisLabel: {
              color: "rgba(255,255,255,0.35)",
              fontSize: 10,
              formatter: (value: number) => value.toFixed(0),
            },
          },
      series: chart.series.map((s, index) => ({
        name: s.label,
        type: "line" as const,
        data: s.values,
        yAxisIndex: useDualAxis ? index : 0,
        showSymbol: false,
        smooth: 0.15,
        lineStyle: { width: 2, color: s.color },
        itemStyle: { color: s.color },
      })),
      backgroundColor: "transparent",
    };
  }, [chart, mode, isWide, isLarge]);

  if (!chart || !option) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="text-[11px] font-medium uppercase tracking-widest text-white/40">
              {activeView.title}
            </p>
            <InfoRoundButton
              tooltip={activeView.tooltip}
              className="h-3.5 w-3.5 shrink-0 text-white/30 transition hover:text-white/55"
            />
          </div>
          <div className="mt-2 flex flex-wrap gap-4">
            {chart.series.map((s) => (
              <p key={s.id} className="text-sm font-medium" style={{ color: s.color }}>
                {s.label}
                {s.period_return ? (
                  <span className="ml-2 text-white/50">{s.period_return}</span>
                ) : null}
              </p>
            ))}
          </div>
        </div>
        <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:items-end">
          <div className="flex flex-wrap gap-1">
            {VIEW_OPTIONS.map(({ label, value }) => {
              const active = mode === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setMode(value)}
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
      </div>
      <ReactECharts
        option={option}
        style={{ height: "clamp(220px, 45vw, 320px)", width: "100%" }}
        notMerge
        lazyUpdate
      />
    </div>
  );
}
