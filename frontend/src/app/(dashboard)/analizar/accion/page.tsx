"use client";

import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";

import Report from "@/app/(dashboard)/_components/report";
import StockPriceChart from "@/app/(dashboard)/_components/stock-price-chart";
import InfoRoundButton from "@/app/(dashboard)/_components/info-round-button";
import {
  type AnalyzeStockResponse,
  type Performance,
  type StockData,
  formatMarketCap,
  formatMillions,
  normalizeAnalyzeStockResponse,
} from "@/lib/stock-analysis";

const PERFORMANCE_PERIODS = [
  ["1M", "1_month"],
  ["3M", "3_month"],
  ["1Y", "1_year"],
  ["3Y", "3_year"],
  ["5Y", "5_year"],
  ["10Y", "10_year"],
] as const;

function Divider() {
  return <hr className="border-white/[0.06]" />;
}

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="text-[11px] font-medium uppercase tracking-widest text-white/40">
      {children}
    </h3>
  );
}

function MetricList({
  title,
  items,
}: {
  title: string;
  items: [string, ReactNode, string][];
}) {
  return (
    <div className="space-y-2">
      <SectionTitle>{title}</SectionTitle>
      <dl className="space-y-1.5">
        {items.map(([label, value, tooltip]) => (
          <div key={label} className="flex items-center justify-between gap-3 text-sm">
            <dt className="shrink-0 text-white/45">{label}</dt>
            <dd className="flex items-center gap-1.5 font-medium text-white/90">
              <span>{value ?? "—"}</span>
              <InfoRoundButton
                tooltip={tooltip}
                className="h-3.5 w-3.5 shrink-0 text-white/30 transition hover:text-white/55"
              />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function PerformanceReturns({ performance }: { performance: Performance | null }) {
  if (!performance) return null;

  const rows = PERFORMANCE_PERIODS.filter(([_, key]) => performance[key]);
  if (rows.length === 0) return null;

  return (
    <div className="space-y-2 border-t border-white/[0.06] pt-4">
      <SectionTitle>Returns</SectionTitle>
      <div className="flex flex-row flex-wrap gap-3 justify-between">
        {rows.map(([label, key]) => {
          const value = performance[key];
          return (
            <div key={key} className="flex-col flex gap-3 text-sm">
              <div>
                <h4 className="text-sm font-medium text-white/90">{label}</h4>
                <p className="text-xs text-white/45">{value ?? "—"}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BlockedAnalysis({ result }: { result: AnalyzeStockResponse }) {
  const message = result.validation_errors[0] ?? "Analysis could not be completed";

  return (
    <div className="space-y-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-4">
      <p className="text-sm font-medium text-amber-300">{message}</p>
      {result.structured_data.ticker && (
        <p className="text-xs text-white/40">Ticker: {result.structured_data.ticker}</p>
      )}
    </div>
  );
}

function StockResults({
  stock,
  result,
}: {
  stock: StockData;
  result: AnalyzeStockResponse;
}) {
  const priceHistory = result.charts.price_history;
  const hasChart = Boolean(priceHistory?.dates.length);
  const hasPerformance = PERFORMANCE_PERIODS.some(
    ([_, key]) => stock.performance?.[key],
  );
  const showLeftColumn = hasChart || hasPerformance;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <p className="text-lg font-semibold text-white">
            {stock.company_name || stock.ticker || "Unknown Stock"}
          </p>
          <p className="mt-0.5 text-sm text-white/40">
            {[stock.ticker, stock.sector, stock.industry]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </div>

      <div
        className={
          showLeftColumn
            ? "grid gap-8 lg:grid-cols-[minmax(0,1fr)_260px] xl:grid-cols-[minmax(0,1fr)_280px]"
            : "max-w-sm"
        }
      >
        {showLeftColumn && (
          <div className="min-w-0 space-y-5">
            {hasPerformance && (
                <PerformanceReturns performance={stock.performance} />
            )}
            {hasChart && priceHistory && (
              <div>
                <SectionTitle>Price &amp; Performance</SectionTitle>
                <div className="mt-3">
                  <StockPriceChart history={priceHistory} />
                </div>
              </div>
            )}
          </div>
        )}

        <aside className="min-w-0 space-y-5 lg:border-l lg:border-white/[0.06] lg:pl-8">
          <MetricList
            title="Valuation"
            items={[
              [
                "Market cap",
                formatMarketCap(stock.market_cap_millions),
                "Total market value of all outstanding shares.",
              ],
              [
                "P / E",
                stock.price_earnings_ratio?.toFixed(2),
                "Price divided by trailing twelve-month earnings per share.",
              ],
              [
                "Forward P / E",
                stock.forward_pe?.toFixed(2),
                "Price divided by expected earnings over the next twelve months.",
              ],
              [
                "P / B",
                stock.price_book_ratio?.toFixed(2),
                "Price divided by book value per share.",
              ],
              [
                "P / S",
                stock.price_to_sales?.toFixed(2),
                "Price divided by revenue per share over the last twelve months.",
              ],
              [
                "Div. yield",
                stock.dividend_yield,
                "Annual dividend as a percentage of the current share price.",
              ],
              [
                "Beta",
                stock.beta?.toFixed(2),
                "Sensitivity of the stock’s returns relative to the broader market.",
              ],
              [
                "EPS",
                stock.eps?.toFixed(2),
                "Net income attributable to common shareholders per share (TTM).",
              ],
            ]}
          />

          <MetricList
            title="Fundamentals"
            items={[
              [
                "Revenue",
                formatMillions(stock.revenue_millions),
                "Total sales generated over the trailing twelve months.",
              ],
              [
                "Net income",
                formatMillions(stock.net_income_millions),
                "Profit after all expenses, taxes, and interest (TTM).",
              ],
              [
                "Gross margin",
                stock.gross_margin,
                "Revenue minus cost of goods sold, as a percentage of revenue.",
              ],
              [
                "Op. margin",
                stock.operating_margin,
                "Operating income as a percentage of revenue.",
              ],
              [
                "Profit margin",
                stock.profit_margin,
                "Net income as a percentage of revenue.",
              ],
              [
                "FCF",
                formatMillions(stock.free_cash_flow_millions),
                "Cash generated by operations minus capital expenditures.",
              ],
            ]}
          />

          {(stock.fifty_two_week_high != null || stock.fifty_two_week_low != null) && (
            <MetricList
              title="Range"
              items={[
                [
                  "52w high",
                  stock.fifty_two_week_high?.toLocaleString(undefined, {
                    maximumFractionDigits: 2,
                  }),
                  "Highest closing price over the last 52 weeks.",
                ],
                [
                  "52w low",
                  stock.fifty_two_week_low?.toLocaleString(undefined, {
                    maximumFractionDigits: 2,
                  }),
                  "Lowest closing price over the last 52 weeks.",
                ],
                [
                  "Volatility (1y)",
                  stock.volatility,
                  "Annualized standard deviation of daily returns over one year.",
                ],
              ]}
            />
          )}
        </aside>
      </div>

      {result.final_report && <Report report={result.final_report} />}
    </div>
  );
}

function AnalyzeStockContent() {
  const searchParams = useSearchParams();
  const autoRunRef = useRef<string | null>(null);
  const historyLoadedRef = useRef<string | null>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzeStockResponse | null>(null);
  const [viewingHistory, setViewingHistory] = useState(false);

  const runAnalysis = useCallback(async (symbol: string) => {
    const trimmed = symbol.trim();
    if (!trimmed) return;

    setViewingHistory(false);
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch(
        `/api/analyze_stock?ticker=${encodeURIComponent(trimmed)}`,
      );
      const raw = await response.json();

      if (!response.ok) {
        throw new Error(raw?.error ?? `Server error (${response.status})`);
      }

      setResult(normalizeAnalyzeStockResponse(raw));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze stock");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadFromHistory = useCallback(async (historyId: string) => {
    setLoading(true);
    setError(null);
    setResult(null);
    setViewingHistory(true);

    try {
      const response = await fetch(`/api/analyses/${historyId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Could not load saved analysis");
      }

      setQuery(data.input_key);
      setResult(normalizeAnalyzeStockResponse(data.payload));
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

    const ticker = searchParams.get("ticker")?.trim();
    if (!ticker || autoRunRef.current === ticker) {
      return;
    }
    autoRunRef.current = ticker;
    setQuery(ticker);
    void runAnalysis(ticker);
  }, [searchParams, runAnalysis, loadFromHistory]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    await runAnalysis(query);
  }

  const stock = result?.status ? result.structured_data : null;

  return (
    <section className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white/90">Analyze Stock</h1>
        <p className="mt-1 text-sm text-white/40">
          {viewingHistory
            ? "Viewing a saved analysis from your history"
            : "Search for a stock by ticker and get an AI-powered analysis"}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ticker symbol (e.g. AAPL, NVDA)"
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

      <Divider />

      {loading && (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-4 w-full animate-pulse rounded bg-white/5" />
          ))}
        </div>
      )}

      {error && <p className="text-sm text-red-400">{error}</p>}
      {result && !result.status && <BlockedAnalysis result={result} />}
      {stock && result && <StockResults stock={stock} result={result} />}
    </section>
  );
}

export default function AnalyzeStockPage() {
  return (
    <Suspense
      fallback={
        <section className="space-y-8">
          <div className="h-8 w-48 animate-pulse rounded bg-white/5" />
          <div className="h-10 w-full animate-pulse rounded bg-white/5" />
        </section>
      }
    >
      <AnalyzeStockContent />
    </Suspense>
  );
}
