"use client";

import InfoRoundButton from "@/app/(dashboard)/_components/info-round-button";
import {
  type FundamentalComparisonRow,
  insightDeltaPrefix,
} from "@/lib/comparison-insights";

function valueClassName(index: 0 | 1, row: FundamentalComparisonRow): string {
  if (!row.insight) return "font-medium text-white/90";

  if (row.insight.favoredIndex === index) {
    return "font-medium text-emerald-400";
  }
  if (row.insight.higherIndex === index && row.insight.favoredIndex === null) {
    return "font-medium text-white/90";
  }
  if (row.insight.higherIndex !== index && row.insight.favoredIndex !== index) {
    return "font-medium text-white/55";
  }
  return "font-medium text-white/90";
}

interface CompareFundamentalsCardsProps {
  rows: FundamentalComparisonRow[];
  labels: [string, string];
}

export default function CompareFundamentalsCards({
  rows,
  labels,
}: CompareFundamentalsCardsProps) {
  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <article
          key={row.label}
          className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4"
        >
          <div className="flex items-center gap-1.5">
            <h4 className="text-sm font-medium text-white/70">{row.label}</h4>
            <InfoRoundButton
              tooltip={row.description}
              className="h-3.5 w-3.5 shrink-0 text-white/30 transition hover:text-white/55"
            />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div className="min-w-0">
              <p className="truncate text-[11px] uppercase tracking-widest text-white/35">
                {labels[0]}
              </p>
              <p className={`mt-1 ${valueClassName(0, row)}`}>{row.values[0]}</p>
            </div>
            <div className="min-w-0">
              <p className="truncate text-[11px] uppercase tracking-widest text-white/35">
                {labels[1]}
              </p>
              <p className={`mt-1 ${valueClassName(1, row)}`}>{row.values[1]}</p>
            </div>
          </div>

          {row.insight ? (
            <div className="mt-3 space-y-1 border-t border-white/[0.06] pt-3">
              <p className="text-xs font-medium text-white/75">
                {insightDeltaPrefix(row.insight, labels)}
              </p>
              <p className="text-xs leading-snug text-white/45">{row.insight.summary}</p>
            </div>
          ) : null}
        </article>
      ))}
    </div>
  );
}
