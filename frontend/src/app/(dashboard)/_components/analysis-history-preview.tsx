"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  DashboardPanel,
  DashboardSectionHeader,
} from "@/app/(dashboard)/_components/dashboard-panel";
import {
  formatAnalysisDate,
  getAnalysisHref,
  getAnalysisTypeLabel,
  type AnalysisListResponse,
  type AnalysisSummary,
} from "@/lib/analysis-history";

type AnalysisHistoryPreviewProps = {
  limit?: number;
  compact?: boolean;
};

export default function AnalysisHistoryPreview({
  limit = 5,
  compact = false,
}: AnalysisHistoryPreviewProps) {
  const [items, setItems] = useState<AnalysisSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadHistory() {
      try {
        const response = await fetch(`/api/analyses?limit=${limit}`);
        const data = (await response.json()) as AnalysisListResponse & {
          error?: string;
        };

        if (!response.ok) {
          throw new Error(data.error ?? "Could not load analysis history");
        }

        if (!cancelled) {
          setItems(data.items);
          setTotal(data.total);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load history");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadHistory();
    return () => {
      cancelled = true;
    };
  }, [limit]);

  return (
    <DashboardPanel compact={compact}>
      <DashboardSectionHeader
        compact={compact}
        title="Analysis history"
        description={
          compact ? undefined : "Revisit your saved stock, fund and comparison analyses."
        }
        action={
          <Link
            href="/historial"
            className="shrink-0 text-xs font-medium tracking-wide text-white/45 transition hover:text-white/80"
          >
            View all
          </Link>
        }
      />

      {error ? (
        <p className="text-sm text-red-300/90" role="alert">
          {error}
        </p>
      ) : null}

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: limit }).map((_, index) => (
            <div
              key={index}
              className={`animate-pulse rounded-lg bg-white/[0.04] ${compact ? "h-11" : "h-14"}`}
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="py-1 text-sm text-white/35">
          No saved analyses yet. Run an analysis to see it here.
        </p>
      ) : (
        <ul className="space-y-1">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={getAnalysisHref(item)}
                className={`flex items-center justify-between gap-3 rounded-lg transition hover:bg-white/[0.04] ${
                  compact ? "px-2 py-2" : "px-4 py-3.5"
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-white/85">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-white/35">
                    {getAnalysisTypeLabel(item.analysis_type)} ·{" "}
                    {formatAnalysisDate(item.updated_at)}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.1em] ${
                    item.status
                      ? "bg-emerald-500/10 text-emerald-300/90"
                      : "bg-amber-500/10 text-amber-300/90"
                  }`}
                >
                  {item.status ? "OK" : "Partial"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {!isLoading && total > limit ? (
        <p className={`text-xs text-white/30 ${compact ? "mt-3" : "mt-5"}`}>
          Showing {items.length} of {total} saved analyses.
        </p>
      ) : null}
    </DashboardPanel>
  );
}
