"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  formatAnalysisDate,
  getAnalysisHref,
  getAnalysisTypeLabel,
  type AnalysisListResponse,
  type AnalysisSummary,
  type AnalysisType,
} from "@/lib/analysis-history";

const FILTERS: Array<{ label: string; value: AnalysisType | "ALL" }> = [
  { label: "All", value: "ALL" },
  { label: "Stocks", value: "STOCK" },
  { label: "Funds", value: "FUND" },
  { label: "Comparisons", value: "COMPARISON" },
];

export default function HistorialPage() {
  const [filter, setFilter] = useState<AnalysisType | "ALL">("ALL");
  const [items, setItems] = useState<AnalysisSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadHistory() {
      setIsLoading(true);
      try {
        const params = new URLSearchParams({ limit: "100" });
        if (filter !== "ALL") {
          params.set("analysis_type", filter);
        }

        const response = await fetch(`/api/analyses?${params.toString()}`);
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
  }, [filter]);

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white/90">Analysis history</h1>
        <p className="mt-1 text-sm text-white/40">
          Browse and reopen your saved analyses
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((option) => {
          const active = filter === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setFilter(option.value)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "bg-white/15 text-white"
                  : "bg-white/[0.04] text-white/45 hover:bg-white/[0.08] hover:text-white/70"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {error ? (
        <p className="text-sm text-red-300/90" role="alert">
          {error}
        </p>
      ) : null}

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="h-16 animate-pulse rounded-2xl bg-white/[0.05]"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-8 text-center backdrop-blur-xl">
          <p className="text-sm text-white/40">
            No analyses saved in this category yet.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.03] backdrop-blur-xl">
          <ul className="divide-y divide-white/[0.05]">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  href={getAnalysisHref(item)}
                  className="flex flex-col gap-2 px-5 py-4 transition hover:bg-white/[0.04] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-base font-medium text-white/90">
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs text-white/35">
                      {getAnalysisTypeLabel(item.analysis_type)} ·{" "}
                      {item.input_key} · Updated {formatAnalysisDate(item.updated_at)}
                    </p>
                  </div>
                  <span
                    className={`w-fit shrink-0 rounded-full px-2.5 py-1 text-[10px] font-medium uppercase tracking-wide ${
                      item.status
                        ? "bg-emerald-500/10 text-emerald-300"
                        : "bg-amber-500/10 text-amber-300"
                    }`}
                  >
                    {item.status ? "Complete" : "Partial"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!isLoading ? (
        <p className="text-xs text-white/30">{total} saved analyses</p>
      ) : null}
    </section>
  );
}
