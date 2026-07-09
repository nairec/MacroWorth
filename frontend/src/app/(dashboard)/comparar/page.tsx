"use client";

import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";

import CompareFundamentals from "@/app/(dashboard)/_components/compare-fundamentals";
import ComparePriceChart from "@/app/(dashboard)/_components/compare-price-chart";
import {
  type CompareResponse,
  normalizeCompareResponse,
} from "@/lib/comparison";

const ASSETS = ["Asset A", "Asset B"] as const;

function Divider() {
  return <hr className="border-white/[0.06]" />;
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-[11px] font-medium uppercase tracking-widest text-white/40">
      {children}
    </h3>
  );
}

function ComparisonHeader({ result }: { result: CompareResponse }) {
  const [left, right] = result.elements;
  if (!left || !right) return null;

  const typeLabel = result.asset_type === "fund" ? "Funds" : "Stocks";

  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
      <div>
        <p className="text-base font-semibold text-white sm:text-lg">
          <span className="block sm:inline">{left.label}</span>
          <span className="my-1 block text-center text-white/30 sm:mx-2 sm:my-0 sm:inline">vs</span>
          <span className="block sm:inline">{right.label}</span>
        </p>
        <p className="mt-0.5 text-sm text-white/40">
          {typeLabel}
          {result.from_cache ? " · cached" : ""}
        </p>
      </div>
    </div>
  );
}

function BlockedComparison({ result }: { result: CompareResponse }) {
  const message =
    result.validation_errors[0] ?? "Comparison could not be completed";

  return (
    <div className="space-y-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-4">
      <p className="text-sm font-medium text-amber-300">{message}</p>
      {result.validation_errors.length > 1 && (
        <ul className="list-inside list-disc space-y-1 text-xs text-white/45">
          {result.validation_errors.slice(1).map((err) => (
            <li key={err}>{err}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <section className="space-y-8">
          <div className="h-8 w-48 animate-pulse rounded bg-white/5" />
          <div className="h-10 w-full animate-pulse rounded bg-white/5" />
        </section>
      }
    >
      <CompareContent />
    </Suspense>
  );
}

function CompareContent() {
  const searchParams = useSearchParams();
  const historyLoadedRef = useRef<string | null>(null);
  const [queries, setQueries] = useState<Record<string, string>>({
    "Asset A": "",
    "Asset B": "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CompareResponse | null>(null);
  const [viewingHistory, setViewingHistory] = useState(false);

  function updateQuery(asset: string, value: string) {
    setQueries((prev) => ({ ...prev, [asset]: value }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const inputA = queries["Asset A"].trim();
    const inputB = queries["Asset B"].trim();
    if (!inputA || !inputB) return;

    setViewingHistory(false);
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const params = new URLSearchParams({ input_a: inputA, input_b: inputB });
      const response = await fetch(`/api/compare?${params.toString()}`);
      const raw = await response.json();

      if (!response.ok) {
        setError(typeof raw?.error === "string" ? raw.error : "Comparison failed");
        return;
      }

      setResult(normalizeCompareResponse(raw));
    } catch {
      setError("Failed to connect to the server");
    } finally {
      setLoading(false);
    }
  }

  const loadFromHistory = useCallback(async (historyId: string) => {
    setLoading(true);
    setError(null);
    setResult(null);
    setViewingHistory(true);

    try {
      const response = await fetch(`/api/analyses/${historyId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Could not load saved comparison");
      }

      const [left, right] = (data.input_key as string).split("|");
      setQueries({
        "Asset A": left ?? "",
        "Asset B": right ?? "",
      });
      setResult(normalizeCompareResponse(data.payload));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load saved comparison");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const historyId = searchParams.get("history_id")?.trim();
    if (!historyId || historyLoadedRef.current === historyId) {
      return;
    }
    historyLoadedRef.current = historyId;
    void loadFromHistory(historyId);
  }, [searchParams, loadFromHistory]);

  const canCompare = ASSETS.every((asset) => queries[asset].trim());

  return (
    <section className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white/90">Compare</h1>
        <p className="mt-1 text-sm text-white/40">
          {viewingHistory
            ? "Viewing a saved comparison from your history"
            : "Compare two stocks or two funds side by side"}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
          {ASSETS.map((asset) => (
            <div key={asset} className="space-y-2">
              <SectionTitle>{asset}</SectionTitle>
              <input
                type="text"
                value={queries[asset]}
                onChange={(e) => updateQuery(asset, e.target.value)}
                placeholder="ISIN, ticker or name"
                className="w-full border-b border-white/10 bg-transparent px-1 py-2.5 text-sm text-white/90 placeholder-white/30 outline-none transition focus:border-white/30"
              />
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={loading || !canCompare}
          className="cursor-pointer border-b border-transparent px-1 py-2.5 text-sm font-medium text-white/60 transition hover:text-white/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Comparing..." : "Compare"}
        </button>
      </form>

      <Divider />

      {loading && (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-4 w-full animate-pulse rounded bg-white/5" />
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {result && !loading && (
        <div className="space-y-8">
          {!result.status ? (
            <BlockedComparison result={result} />
          ) : (
            <>
              <ComparisonHeader result={result} />
              <ComparePriceChart elements={result.elements} />
              <Divider />
              <CompareFundamentals result={result} />
            </>
          )}
        </div>
      )}
    </section>
  );
}
