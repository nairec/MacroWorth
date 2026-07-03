"use client";

import CompareFundamentalsCards from "@/app/(dashboard)/_components/compare-fundamentals-cards";
import InfoRoundButton from "@/app/(dashboard)/_components/info-round-button";
import ResponsiveDataView from "@/app/(dashboard)/_components/responsive-data-view";
import SectionTitle from "@/app/(dashboard)/_components/section-title";
import { type CompareResponse } from "@/lib/comparison";
import {
  type FundamentalComparisonRow,
  fundFundamentalComparisonRows,
  insightDeltaPrefix,
  stockFundamentalComparisonRows,
} from "@/lib/comparison-insights";
import type { FundData } from "@/lib/fund-analysis";
import type { StockData } from "@/lib/stock-analysis";

function valueClassName(
  index: 0 | 1,
  row: FundamentalComparisonRow,
): string {
  const base = "py-2.5 font-medium";
  if (!row.insight) return `${base} text-white/90`;

  if (row.insight.favoredIndex === index) {
    return `${base} text-emerald-400`;
  }
  if (row.insight.higherIndex === index && row.insight.favoredIndex === null) {
    return `${base} text-white/90`;
  }
  if (row.insight.higherIndex !== index && row.insight.favoredIndex !== index) {
    return `${base} text-white/55`;
  }
  return `${base} text-white/90`;
}

function FundamentalsTable({
  rows,
  labels,
}: {
  rows: FundamentalComparisonRow[];
  labels: [string, string];
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] text-left text-sm">
        <thead>
          <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-widest text-white/40">
            <th className="py-2 pr-4 font-medium">Metric</th>
            <th className="py-2 pr-4 font-medium">{labels[0]}</th>
            <th className="py-2 pr-4 font-medium">{labels[1]}</th>
            <th className="py-2 font-medium">Comparison</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-b border-white/[0.04] align-top text-white/70">
              <td className="py-2.5 pr-4">
                <div className="flex items-center gap-1.5">
                  <span className="text-white/45">{row.label}</span>
                  <InfoRoundButton
                    tooltip={row.description}
                    className="h-3.5 w-3.5 shrink-0 text-white/30 transition hover:text-white/55"
                  />
                </div>
              </td>
              <td className={`pr-4 ${valueClassName(0, row)}`}>{row.values[0]}</td>
              <td className={`pr-4 ${valueClassName(1, row)}`}>{row.values[1]}</td>
              <td className="py-2.5">
                {row.insight ? (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-white/75">
                      {insightDeltaPrefix(row.insight, labels)}
                    </p>
                    <p className="text-xs leading-snug text-white/45">{row.insight.summary}</p>
                  </div>
                ) : (
                  <span className="text-xs text-white/30">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface CompareFundamentalsProps {
  result: CompareResponse;
}

export default function CompareFundamentals({ result }: CompareFundamentalsProps) {
  const [left, right] = result.elements;
  if (!left || !right) return null;

  const labels: [string, string] = [left.label, right.label];
  let rows: FundamentalComparisonRow[] = [];

  if (result.asset_type === "stock") {
    rows = stockFundamentalComparisonRows(
      left.structured_data as StockData,
      right.structured_data as StockData,
      labels[0],
      labels[1],
    );
  } else if (result.asset_type === "fund") {
    rows = fundFundamentalComparisonRows(
      left.structured_data as FundData,
      right.structured_data as FundData,
      labels[0],
      labels[1],
    );
  }

  if (!rows.length) return null;

  return (
    <div className="space-y-3">
      <SectionTitle>Fundamentals</SectionTitle>
      <ResponsiveDataView
        mobile={<CompareFundamentalsCards rows={rows} labels={labels} />}
        desktop={<FundamentalsTable rows={rows} labels={labels} />}
      />
    </div>
  );
}
