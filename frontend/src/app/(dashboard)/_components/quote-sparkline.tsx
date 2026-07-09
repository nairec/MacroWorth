"use client";

import { useMemo } from "react";
import ReactECharts from "echarts-for-react";

type QuoteSparklineProps = {
  values: number[];
  positive?: boolean;
  compact?: boolean;
};

export default function QuoteSparkline({
  values,
  positive = true,
  compact = false,
}: QuoteSparklineProps) {
  const option = useMemo(() => {
    const color = positive ? "#34d399" : "#f87171";
    return {
      animation: false,
      grid: { left: 0, right: 0, top: 4, bottom: 4 },
      xAxis: { type: "category", show: false, data: values.map((_, i) => i) },
      yAxis: { type: "value", show: false, scale: true },
      series: [
        {
          type: "line",
          data: values,
          showSymbol: false,
          smooth: 0.2,
          lineStyle: { width: 1.5, color },
          areaStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: positive ? "rgba(52,211,153,0.25)" : "rgba(248,113,113,0.25)" },
                { offset: 1, color: "rgba(0,0,0,0)" },
              ],
            },
          },
        },
      ],
      backgroundColor: "transparent",
    };
  }, [positive, values]);

  if (values.length < 2) {
    return (
      <div
        className={`rounded bg-white/[0.03] ${compact ? "h-7 w-14" : "h-10 w-24"}`}
      />
    );
  }

  return (
    <ReactECharts
      option={option}
      style={{
        height: compact ? 28 : 40,
        width: compact ? 56 : 96,
      }}
      notMerge
      lazyUpdate
      opts={{ renderer: "svg" }}
    />
  );
}
