export interface Performance {
  "1_month"?: string;
  "3_month"?: string;
  "1_year"?: string;
  "3_year"?: string;
  "5_year"?: string;
  "10_year"?: string;
}

export interface PeriodRiskMetrics {
  price_earnings_ratio?: number;
  price_book_ratio?: number;
  volatility?: string;
}

export type PeriodMetricMap<T> = Partial<Record<keyof Performance, T>>;

export type PriceHistoryPeriod = keyof Performance | "max";

export interface PriceHistory {
  dates: string[];
  closes: number[];
  currency?: string;
  symbol?: string;
}

export interface StockCharts {
  price_history?: PriceHistory;
}

export interface MarketCitation {
  id: number;
  url: string;
  title: string;
  publisher?: string;
  date?: string | null;
  source_type?: "news" | "market";
}

export interface MarketResearch {
  queries?: string[];
  news_queries?: string[];
  market_queries?: string[];
  citations?: MarketCitation[];
  news?: MarketCitation[];
  context_text?: string;
  news_context_text?: string;
  market_context_text?: string;
  retrieved_at?: string;
}

const PERIOD_DAYS: Record<Exclude<PriceHistoryPeriod, "max">, number> = {
  "1_month": 30,
  "3_month": 90,
  "1_year": 365,
  "3_year": 365 * 3,
  "5_year": 365 * 5,
  "10_year": 365 * 10,
};

export function filterPriceHistory(
  history: PriceHistory,
  period: PriceHistoryPeriod,
): PriceHistory {
  if (period === "max" || history.dates.length === 0) {
    return history;
  }

  const lastDate = history.dates[history.dates.length - 1];
  const cutoff = new Date(lastDate);
  cutoff.setDate(cutoff.getDate() - PERIOD_DAYS[period]);
  const cutoffStr = cutoff.toISOString().slice(0, 10);

  const startIdx = history.dates.findIndex((date) => date >= cutoffStr);
  if (startIdx <= 0) return history;

  return {
    ...history,
    dates: history.dates.slice(startIdx),
    closes: history.closes.slice(startIdx),
  };
}

export interface StockData {
  company_name: string | null;
  ticker: string | null;
  symbol: string | null;
  exchange: string | null;
  sector: string | null;
  industry: string | null;
  country: string | null;
  currency: string | null;
  website: string | null;
  market_cap_millions: number | null;
  price_earnings_ratio: number | null;
  forward_pe: number | null;
  price_book_ratio: number | null;
  price_to_sales: number | null;
  dividend_yield: string | null;
  beta: number | null;
  fifty_two_week_high: number | null;
  fifty_two_week_low: number | null;
  revenue_millions: number | null;
  net_income_millions: number | null;
  gross_margin: string | null;
  operating_margin: string | null;
  profit_margin: string | null;
  eps: number | null;
  free_cash_flow_millions: number | null;
  performance: Performance | null;
  risk_metrics_by_period?: PeriodMetricMap<PeriodRiskMetrics> | null;
  price_earnings_ratio_by_period?: PeriodMetricMap<number> | null;
  price_book_ratio_by_period?: PeriodMetricMap<string> | null;
  volatility_by_period?: PeriodMetricMap<string> | null;
  volatility: string | null;
}

export interface FieldMeta {
  source?: string;
  as_of_date?: string | null;
  confidence?: "high" | "medium" | "low";
}

export interface AnalyzeStockResponse {
  status: boolean;
  structured_data: StockData;
  field_metadata: Record<string, FieldMeta>;
  charts: StockCharts;
  market_research: MarketResearch;
  validation_errors: string[];
  sources: string[];
  from_cache: boolean;
  final_report: string;
}

export function normalizeAnalyzeStockResponse(
  raw: unknown,
): AnalyzeStockResponse {
  const data = (raw ?? {}) as Partial<AnalyzeStockResponse>;

  return {
    status: Boolean(data.status),
    structured_data: (data.structured_data ?? {}) as StockData,
    field_metadata: data.field_metadata ?? {},
    charts: (data.charts ?? {}) as StockCharts,
    market_research: (data.market_research ?? {}) as MarketResearch,
    validation_errors: Array.isArray(data.validation_errors)
      ? data.validation_errors
      : [],
    sources: Array.isArray(data.sources) ? data.sources : [],
    from_cache: Boolean(data.from_cache),
    final_report: data.final_report ?? "",
  };
}

export function formatMarketCap(millions: number | null | undefined): string {
  if (millions == null) return "—";
  if (millions >= 1_000_000) return `$${(millions / 1_000_000).toFixed(2)}T`;
  if (millions >= 1_000) return `$${(millions / 1_000).toFixed(1)}B`;
  return `$${Math.round(millions).toLocaleString()}M`;
}

export function formatMillions(millions: number | null | undefined): string {
  if (millions == null) return "—";
  if (Math.abs(millions) >= 1_000) return `$${(millions / 1_000).toFixed(1)}B`;
  return `$${Math.round(millions).toLocaleString()}M`;
}

export function parsePercent(value: string | null | undefined): number {
  if (!value) return 0;
  return parseFloat(value.replace("%", "").replace("+", "")) || 0;
}
