import type { FundData } from "@/lib/fund-analysis";
import type { Performance, PriceHistory, PriceHistoryPeriod } from "@/lib/stock-analysis";
import { filterPriceHistory } from "@/lib/stock-analysis";
import type { StockData } from "@/lib/stock-analysis";

export type AssetType = "stock" | "fund" | "unknown";

export interface ComparisonElement {
  input: string;
  label: string;
  ticker?: string | null;
  isin?: string | null;
  structured_data: StockData | FundData;
  price_history?: PriceHistory | null;
}

export interface ComparisonSeries {
  id: string;
  label: string;
  ticker?: string | null;
  color: string;
  values: number[];
  period_return?: string | null;
  currency?: string | null;
}

export type ComparisonChartMode = "normalized" | "absolute";

export interface PriceComparisonChart {
  dates: string[];
  normalized: boolean;
  base_value: number;
  period: string;
  series: ComparisonSeries[];
  period_returns: Record<string, string | null>;
}

export interface ComparisonCharts {
  price_comparison?: PriceComparisonChart;
}

export interface CompareResponse {
  status: boolean;
  asset_type: AssetType;
  elements: ComparisonElement[];
  charts: ComparisonCharts;
  validation_errors: string[];
  from_cache: boolean;
}

const SERIES_COLORS = ["#00d4ff", "#c084fc"] as const;

export function normalizeCompareResponse(raw: unknown): CompareResponse {
  const data = (raw ?? {}) as Partial<CompareResponse>;

  return {
    status: Boolean(data.status),
    asset_type: (data.asset_type as AssetType) ?? "unknown",
    elements: Array.isArray(data.elements) ? data.elements : [],
    charts: (data.charts ?? {}) as ComparisonCharts,
    validation_errors: Array.isArray(data.validation_errors)
      ? data.validation_errors
      : [],
    from_cache: Boolean(data.from_cache),
  };
}

function normalizeSeries(closes: number[]): number[] {
  if (!closes.length) return [];
  const base = closes[0];
  if (!base || base <= 0) return closes;
  return closes.map((value) => Math.round((value / base) * 10000) / 100);
}

function periodReturn(closes: number[]): string | null {
  if (closes.length < 2 || closes[0] <= 0) return null;
  const change = (closes[closes.length - 1] / closes[0] - 1) * 100;
  return `${change >= 0 ? "+" : ""}${change.toFixed(2)}%`;
}

export function buildClientPriceComparison(
  elements: ComparisonElement[],
  period: PriceHistoryPeriod,
  mode: ComparisonChartMode = "normalized",
): PriceComparisonChart | null {
  const histories = elements
    .map((element, index) => {
      const history = element.price_history;
      if (!history?.dates?.length) return null;
      const filtered = filterPriceHistory(history, period);
      if (filtered.dates.length < 2) return null;
      return {
        id: `asset_${index}`,
        label: element.label,
        ticker: element.ticker,
        color: SERIES_COLORS[index % SERIES_COLORS.length],
        currency: history.currency,
        dates: filtered.dates,
        closes: filtered.closes,
      };
    })
    .filter(Boolean) as Array<{
    id: string;
    label: string;
    ticker?: string | null;
    color: string;
    currency?: string | null;
    dates: string[];
    closes: number[];
  }>;

  if (histories.length < 2) return null;

  let commonDates = new Set(histories[0].dates);
  for (const item of histories.slice(1)) {
    commonDates = new Set(item.dates.filter((date) => commonDates.has(date)));
  }
  const sortedDates = [...commonDates].sort();
  if (sortedDates.length < 2) return null;

  const series: ComparisonSeries[] = [];
  const period_returns: Record<string, string | null> = {};

  for (const item of histories) {
    const dateToClose = new Map(item.dates.map((date, i) => [date, item.closes[i]]));
    const aligned = sortedDates.map((date) => dateToClose.get(date)!);
    if (aligned.some((value) => value == null)) return null;

    const displayValues = mode === "normalized" ? normalizeSeries(aligned) : aligned;
    series.push({
      id: item.id,
      label: item.label,
      ticker: item.ticker,
      color: item.color,
      values: displayValues,
      period_return: periodReturn(aligned),
      currency: item.currency,
    });
    period_returns[item.id] = periodReturn(aligned);
  }

  return {
    dates: sortedDates,
    normalized: mode === "normalized",
    base_value: mode === "normalized" ? 100 : 0,
    period,
    series,
    period_returns,
  };
}

export function formatComparisonPrice(
  value: number,
  currency?: string | null,
): string {
  const symbol = currency === "USD" || !currency ? "$" : `${currency} `;
  return `${symbol}${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function performanceForElement(
  data: StockData | FundData,
): Performance | null {
  return data.performance ?? null;
}
