"use client";

import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import WorldMap from "@/app/(dashboard)/_components/world-map";
import ResponsiveDataView from "@/app/(dashboard)/_components/responsive-data-view";
import {
  type AnalyzeFundResponse,
  type FundData,
  formatFundSize,
  isValidIsin,
  latestAsOfDate,
  looksLikeIsin,
  normalizeAnalyzeFundResponse,
  parsePercent,
  sourceHostname,
} from "@/lib/fund-analysis";

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="text-sm font-semibold tracking-wide text-white/70">
      {children}
    </h3>
  );
}

function Divider() {
  return <hr className="border-white/[0.06]" />;
}

function AsOfBadge({ date }: { date: string | null }) {
  if (!date) return null;
  return (
    <span className="text-[10px] uppercase tracking-wider text-white/30">
      As of {date}
    </span>
  );
}

function StatGrid({ items }: { items: [string, ReactNode][] }) {
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-6">
      {items.map(([label, value]) => (
        <div key={label}>
          <p className="text-[11px] font-medium uppercase tracking-widest text-white/40">
            {label}
          </p>
          <p className="mt-0.5 text-lg font-semibold text-white">{value ?? "—"}</p>
        </div>
      ))}
    </div>
  );
}

function IncompleteAnalysis({ result }: { result: AnalyzeFundResponse }) {
  const { validation_errors: errors, sources, from_cache: cached } = result;

  return (
    <div className="space-y-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-4">
      <p className="text-sm font-medium text-amber-300">
        Could not extract complete fund data
      </p>
      {errors.length > 0 && (
        <p className="text-sm text-amber-400/80">Missing: {errors.join(", ")}</p>
      )}
      {sources.length > 0 && (
        <p className="text-xs text-white/40">
          Sources consulted: {sources.length}
          {cached ? " (cached)" : ""}
        </p>
      )}
    </div>
  );
}

function FundResults({
  fund,
  result,
}: {
  fund: FundData;
  result: AnalyzeFundResponse;
}) {
  const metadata = result.field_metadata;
  const sectorAsOf = latestAsOfDate(metadata, ["sector_allocation"]);
  const marketAsOf = latestAsOfDate(metadata, ["market_allocation"]);
  const perfAsOf = latestAsOfDate(metadata, ["performance"]);

  const isEtf = fund.fund_type === "ETF";

  const performancePeriods = [
    ["1 Month", "1_month"],
    ["3 Months", "3_month"],
    ["1 Year", "1_year"],
    ["3 Years", "3_year"],
    ["5 Years", "5_year"],
    ["10 Years", "10_year"],
  ] as const;

  const hasRiskMetrics =
    fund.risk_rating ||
    fund.volatility ||
    fund.rating ||
    fund.sharpe_ratio != null ||
    fund.beta != null ||
    fund.tracking_error ||
    Boolean(fund.risk_metrics_by_period && Object.keys(fund.risk_metrics_by_period).length > 0);

  const hasPeriodRiskTable = performancePeriods.some(([_, key]) => {
    const risk = fund.risk_metrics_by_period?.[key];
    return (
      risk?.price_earnings_ratio != null ||
      risk?.price_book_ratio != null ||
      risk?.volatility != null ||
      fund.price_earnings_ratio_by_period?.[key] != null ||
      fund.price_book_ratio_by_period?.[key] != null ||
      fund.volatility_by_period?.[key] != null
    );
  });

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-xl font-semibold text-white">
            {fund.fund_name || "Unknown Fund"}
          </p>
          <div className="mt-1 flex flex-wrap gap-x-6 gap-y-1 text-sm text-white/40">
            {fund.isin && <span>ISIN: {fund.isin}</span>}
            {result.from_cache && <span className="text-white/30">Cached result</span>}
            {fund.inception_date && <span>Incepted: {fund.inception_date}</span>}
            {fund.income_distribution && (
              <span>Distribution: {fund.income_distribution}</span>
            )}
          </div>
        </div>

        {result.sources.length > 0 && (
          <div className="shrink-0 sm:text-right">
            <p className="text-[11px] font-medium uppercase tracking-widest text-white/30">
              Sources
            </p>
            <div className="mt-1 flex flex-wrap justify-end gap-x-2 gap-y-1">
              {result.sources.map((url) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-white/40 underline underline-offset-4 decoration-white/20 transition hover:text-white/70 hover:decoration-white/50"
                >
                  {sourceHostname(url)}
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      <Divider />

      <StatGrid
        items={[
          ["Type", fund.fund_type],
          ["Mgmt Fee", fund.management_fee],
          [
            isEtf ? "ETF Size" : "Fund Size",
            formatFundSize(isEtf ? fund.etf_size : fund.total_fund_size),
          ],
          ["Holdings", fund.number_of_holdings?.toLocaleString()],
          ["Div. Yield", fund.dividend_yield],
          ["Top 10 Weight", fund.top_10_weight],
        ]}
      />

      <Divider />

      <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-widest text-white/40">
            Price / Earnings
          </p>
          <p className="mt-0.5 text-lg font-semibold text-white">
            {fund.price_earnings_ratio != null
              ? fund.price_earnings_ratio.toFixed(2)
              : "—"}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-widest text-white/40">
            Price / Book
          </p>
          <p className="mt-0.5 text-lg font-semibold text-white">
            {fund.price_book_ratio != null ? fund.price_book_ratio.toFixed(2) : "—"}
          </p>
        </div>
      </div>

      {hasRiskMetrics && (
        <>
          <StatGrid
            items={[
              ["Risk Rating", fund.risk_rating],
              ["Volatility", fund.volatility],
              ["Rating", fund.rating],
              [
                "Sharpe Ratio",
                fund.sharpe_ratio != null ? fund.sharpe_ratio.toFixed(2) : null,
              ],
              ["Beta", fund.beta != null ? fund.beta.toFixed(2) : null],
              ["Tracking Error", fund.tracking_error],
            ]}
          />
          <Divider />
        </>
      )}

      <div className="grid gap-8 lg:grid-cols-2">
        {fund.performance && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <SectionTitle>Performance</SectionTitle>
              <AsOfBadge date={perfAsOf} />
            </div>
            {performancePeriods.map(([label, key]) => {
              const value = fund.performance![key];
              const percent = parsePercent(value);
              return (
                <div key={key}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-white/50">{label}</span>
                    <span className={percent < 0 ? "text-red-400" : "text-emerald-400"}>
                      {value}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
                    <div
                      className={`h-full rounded-full ${
                        percent < 0 ? "bg-red-400/50" : "bg-emerald-400/50"
                      }`}
                      style={{ width: `${Math.min(Math.abs(percent) * 3, 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {fund.sector_allocation && fund.sector_allocation.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <SectionTitle>Sector Allocation</SectionTitle>
              <AsOfBadge date={sectorAsOf} />
            </div>
            {fund.sector_allocation.map((row) => (
              <div key={row.sector} className="flex items-center gap-3">
                <span className="w-24 shrink-0 truncate text-xs text-white/50">
                  {row.sector}
                </span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/5">
                  <div
                    className="h-full rounded-full bg-cyan-400/50"
                    style={{ width: `${Math.max(row.weight, 1)}%` }}
                  />
                </div>
                <span className="w-10 shrink-0 text-right text-xs text-white/70">
                  {row.weight}%
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {hasPeriodRiskTable && (
        <>
          <Divider />
          <div className="space-y-4">
            <SectionTitle>Valuation &amp; Volatility by Period</SectionTitle>
            <ResponsiveDataView
              mobile={
                <div className="space-y-3">
                  {performancePeriods.map(([label, key]) => {
                    const risk = fund.risk_metrics_by_period?.[key];
                    const pe =
                      risk?.price_earnings_ratio ??
                      fund.price_earnings_ratio_by_period?.[key];
                    const pb =
                      risk?.price_book_ratio ?? fund.price_book_ratio_by_period?.[key];
                    const vol = risk?.volatility ?? fund.volatility_by_period?.[key];
                    if (pe == null && pb == null && !vol) return null;
                    return (
                      <article
                        key={key}
                        className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4"
                      >
                        <h4 className="text-sm font-medium text-white/70">{label}</h4>
                        <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
                          <div>
                            <dt className="text-[11px] uppercase tracking-widest text-white/35">P/E</dt>
                            <dd className="mt-1 font-medium text-white/90">
                              {pe != null ? pe.toFixed(2) : "—"}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[11px] uppercase tracking-widest text-white/35">P/B</dt>
                            <dd className="mt-1 font-medium text-white/90">
                              {pb != null ? pb.toFixed(2) : "—"}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[11px] uppercase tracking-widest text-white/35">Vol.</dt>
                            <dd className="mt-1 font-medium text-white/90">{vol ?? "—"}</dd>
                          </div>
                        </dl>
                      </article>
                    );
                  })}
                </div>
              }
              desktop={
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[32rem] text-left text-sm">
                    <thead>
                      <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-widest text-white/40">
                        <th className="py-2 pr-4 font-medium">Period</th>
                        <th className="py-2 pr-4 font-medium">P/E</th>
                        <th className="py-2 pr-4 font-medium">P/B</th>
                        <th className="py-2 font-medium">Volatility</th>
                      </tr>
                    </thead>
                    <tbody>
                      {performancePeriods.map(([label, key]) => {
                        const risk = fund.risk_metrics_by_period?.[key];
                        const pe =
                          risk?.price_earnings_ratio ??
                          fund.price_earnings_ratio_by_period?.[key];
                        const pb =
                          risk?.price_book_ratio ?? fund.price_book_ratio_by_period?.[key];
                        const vol = risk?.volatility ?? fund.volatility_by_period?.[key];
                        if (pe == null && pb == null && !vol) return null;
                        return (
                          <tr key={key} className="border-b border-white/[0.04] text-white/70">
                            <td className="py-2.5 pr-4 text-white/50">{label}</td>
                            <td className="py-2.5 pr-4">{pe != null ? pe.toFixed(2) : "—"}</td>
                            <td className="py-2.5 pr-4">{pb != null ? pb.toFixed(2) : "—"}</td>
                            <td className="py-2.5">{vol ?? "—"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              }
            />
          </div>
        </>
      )}

      <Divider />

      <div className="grid gap-8 lg:grid-cols-2">
        {fund.market_allocation && fund.market_allocation.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <SectionTitle>Geographic Allocation</SectionTitle>
              <AsOfBadge date={marketAsOf} />
            </div>
            <WorldMap data={fund.market_allocation} />
          </div>
        )}

        {fund.top_10_holdings && fund.top_10_holdings.length > 0 && (
          <div className="space-y-4">
            <SectionTitle>Top 10 Holdings</SectionTitle>
            <ol className="space-y-2">
              {fund.top_10_holdings.map((name, index) => (
                <li key={`${name}-${index}`} className="flex items-center gap-3 text-sm">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/[0.04] text-xs text-white/40">
                    {index + 1}
                  </span>
                  <span className="text-white/70">{name}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

      {result.final_report && (
        <>
          <Divider />
          <div className="space-y-4">
            <SectionTitle>Investment Report</SectionTitle>
            <div className="whitespace-pre-line text-sm leading-relaxed text-white/60">
              {result.final_report}
            </div>
          </div>
        </>
      )}
    </>
  );
}

function AnalyzeFundContent() {
  const searchParams = useSearchParams();
  const autoRunRef = useRef<string | null>(null);
  const historyLoadedRef = useRef<string | null>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inputWarning, setInputWarning] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzeFundResponse | null>(null);
  const [viewingHistory, setViewingHistory] = useState(false);

  const runAnalysis = useCallback(async (symbol: string) => {
    const trimmed = symbol.trim();
    if (!trimmed) return;

    if (looksLikeIsin(trimmed) && !isValidIsin(trimmed)) {
      setInputWarning("Invalid ISIN checksum — searching by name instead.");
    } else {
      setInputWarning(null);
    }

    setViewingHistory(false);
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch(
        `/api/analyze_fund?isin_or_name=${encodeURIComponent(trimmed)}`,
      );
      const raw = await response.json();

      if (!response.ok) {
        throw new Error(raw?.error ?? `Server error (${response.status})`);
      }

      setResult(normalizeAnalyzeFundResponse(raw));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze fund");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadFromHistory = useCallback(async (historyId: string) => {
    setLoading(true);
    setError(null);
    setResult(null);
    setInputWarning(null);
    setViewingHistory(true);

    try {
      const response = await fetch(`/api/analyses/${historyId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Could not load saved analysis");
      }

      setQuery(data.input_key);
      setResult(normalizeAnalyzeFundResponse(data.payload));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load saved analysis");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const historyId = searchParams.get("history_id")?.trim();
    if (historyId) {
      if (historyLoadedRef.current !== historyId) {
        historyLoadedRef.current = historyId;
        void loadFromHistory(historyId);
      }
      return;
    }

    const isinOrName = searchParams.get("isin_or_name")?.trim();
    if (!isinOrName || autoRunRef.current === isinOrName) {
      return;
    }
    autoRunRef.current = isinOrName;
    setQuery(isinOrName);
    void runAnalysis(isinOrName);
  }, [searchParams, runAnalysis, loadFromHistory]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    await runAnalysis(query);
  }

  const fund = result?.status ? result.structured_data : null;

  return (
    <section className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white/90">Analyze Fund</h1>
        <p className="mt-1 text-sm text-white/40">
          {viewingHistory
            ? "Viewing a saved analysis from your history"
            : "Search for a fund by ISIN or name and get an AI-powered analysis"}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ISIN or fund name (e.g. AU000000VGS8)"
          className="flex-1 border-b border-white/10 bg-transparent px-1 py-2.5 text-sm text-white/90 placeholder-white/30 outline-none transition focus:border-white/30"
        />
        <button
          type="submit"
          disabled={loading}
          className="cursor-pointer border-b border-transparent px-1 py-2.5 text-sm font-medium text-white/60 transition hover:text-white/90 disabled:opacity-50"
        >
          {loading ? "Analyzing..." : "Analyze"}
        </button>
      </form>

      {inputWarning && <p className="text-sm text-amber-400">{inputWarning}</p>}

      <Divider />

      {loading && (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-4 w-full animate-pulse rounded bg-white/5" />
          ))}
        </div>
      )}

      {error && <p className="text-sm text-red-400">{error}</p>}
      {result && !result.status && <IncompleteAnalysis result={result} />}
      {fund && result && <FundResults fund={fund} result={result} />}
    </section>
  );
}

export default function AnalyzeFundPage() {
  return (
    <Suspense
      fallback={
        <section className="space-y-8">
          <div className="h-8 w-48 animate-pulse rounded bg-white/5" />
          <div className="h-10 w-full animate-pulse rounded bg-white/5" />
        </section>
      }
    >
      <AnalyzeFundContent />
    </Suspense>
  );
}
