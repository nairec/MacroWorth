import type { FundData } from "@/lib/fund-analysis";
import { formatFundSize } from "@/lib/fund-analysis";
import type { StockData } from "@/lib/stock-analysis";
import {
  formatMarketCap,
  formatMillions,
  parsePercent,
} from "@/lib/stock-analysis";

export interface FundamentalComparisonRow {
  label: string;
  description: string;
  values: [string, string];
  insight: MetricInsight | null;
}

export interface MetricInsight {
  higherIndex: 0 | 1;
  favoredIndex: 0 | 1 | null;
  deltaLabel: string;
  summary: string;
}

type Favorable = "lower" | "higher" | "neutral";

interface MetricConfig<T> {
  label: string;
  description: string;
  getRaw: (data: T) => number | null;
  format: (raw: number) => string;
  favorable: Favorable;
  deltaFormat: "percent" | "points";
  higherSummary: (higher: string, lower: string, delta: string) => string;
  lowerSummary: (lower: string, higher: string, delta: string) => string;
}

function parsePercentValue(value: string | null | undefined): number | null {
  if (!value || value === "—") return null;
  const parsed = parsePercent(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatDeltaPercent(higher: number, lower: number): string {
  if (lower === 0) return "—";
  const pct = ((higher - lower) / Math.abs(lower)) * 100;
  return `${pct.toFixed(1)}%`;
}

function formatDeltaPoints(higher: number, lower: number): string {
  const diff = higher - lower;
  return `${diff.toFixed(2)} pp`;
}

function buildInsight(
  rawA: number | null,
  rawB: number | null,
  nameA: string,
  nameB: string,
  config: Pick<
    MetricConfig<unknown>,
    "favorable" | "deltaFormat" | "higherSummary" | "lowerSummary"
  >,
): MetricInsight | null {
  if (rawA == null || rawB == null || rawA === rawB) return null;

  const higherIndex: 0 | 1 = rawB > rawA ? 1 : 0;
  const lowerIndex: 0 | 1 = higherIndex === 0 ? 1 : 0;
  const higherRaw = higherIndex === 0 ? rawA : rawB;
  const lowerRaw = lowerIndex === 0 ? rawA : rawB;

  const deltaLabel =
    config.deltaFormat === "points"
      ? formatDeltaPoints(higherRaw, lowerRaw)
      : formatDeltaPercent(higherRaw, lowerRaw);

  const favoredIndex: 0 | 1 | null =
    config.favorable === "neutral"
      ? null
      : config.favorable === "higher"
        ? higherIndex
        : lowerIndex;

  const summary =
    config.favorable === "lower"
      ? lowerIndex === 0
        ? config.lowerSummary(nameA, nameB, deltaLabel)
        : config.lowerSummary(nameB, nameA, deltaLabel)
      : higherIndex === 0
        ? config.higherSummary(nameA, nameB, deltaLabel)
        : config.higherSummary(nameB, nameA, deltaLabel);

  return {
    higherIndex,
    favoredIndex,
    deltaLabel,
    summary,
  };
}

function buildRows<T>(
  a: T,
  b: T,
  nameA: string,
  nameB: string,
  configs: MetricConfig<T>[],
): FundamentalComparisonRow[] {
  return configs.map((config) => {
    const rawA = config.getRaw(a);
    const rawB = config.getRaw(b);
    const displayA = rawA != null ? config.format(rawA) : "—";
    const displayB = rawB != null ? config.format(rawB) : "—";

    return {
      label: config.label,
      description: config.description,
      values: [displayA, displayB],
      insight: buildInsight(rawA, rawB, nameA, nameB, config),
    };
  });
}

const STOCK_METRICS: MetricConfig<StockData>[] = [
  {
    label: "Market cap",
    description: "Total market value of all outstanding shares.",
    getRaw: (s) => s.market_cap_millions,
    format: (v) => formatMarketCap(v),
    favorable: "neutral",
    deltaFormat: "percent",
    higherSummary: (higher, lower, delta) =>
      `${higher} has a larger market capitalization (${delta} higher than ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} is a smaller company by market cap (${delta} below ${higher}).`,
  },
  {
    label: "P / E",
    description: "Price divided by trailing twelve-month earnings per share.",
    getRaw: (s) => s.price_earnings_ratio,
    format: (v) => v.toFixed(2),
    favorable: "lower",
    deltaFormat: "percent",
    higherSummary: (higher, lower, delta) =>
      `${higher} trades at a richer valuation with a higher P/E (${delta} above ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} is cheaper relative to earnings with a lower P/E (${delta} below ${higher}).`,
  },
  {
    label: "Forward P / E",
    description: "Price divided by expected earnings over the next twelve months.",
    getRaw: (s) => s.forward_pe,
    format: (v) => v.toFixed(2),
    favorable: "lower",
    deltaFormat: "percent",
    higherSummary: (higher, lower, delta) =>
      `${higher} has a higher forward P/E (${delta} above ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} has a lower forward P/E (${delta} below ${higher}), suggesting a cheaper forward valuation.`,
  },
  {
    label: "P / B",
    description: "Price divided by book value per share.",
    getRaw: (s) => s.price_book_ratio,
    format: (v) => v.toFixed(2),
    favorable: "lower",
    deltaFormat: "percent",
    higherSummary: (higher, lower, delta) =>
      `${higher} trades at a higher price-to-book ratio (${delta} above ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} is cheaper relative to book value (${delta} lower P/B than ${higher}).`,
  },
  {
    label: "P / S",
    description: "Price divided by revenue per share over the last twelve months.",
    getRaw: (s) => s.price_to_sales,
    format: (v) => v.toFixed(2),
    favorable: "lower",
    deltaFormat: "percent",
    higherSummary: (higher, lower, delta) =>
      `${higher} has a higher price-to-sales ratio (${delta} above ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} is cheaper relative to revenue (${delta} lower P/S than ${higher}).`,
  },
  {
    label: "Div. yield",
    description: "Annual dividend as a percentage of the current share price.",
    getRaw: (s) => parsePercentValue(s.dividend_yield),
    format: (v) => `${v.toFixed(2)}%`,
    favorable: "higher",
    deltaFormat: "points",
    higherSummary: (higher, lower, delta) =>
      `${higher} offers a higher dividend yield (${delta} more than ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} pays a lower dividend yield (${delta} below ${higher}).`,
  },
  {
    label: "Beta",
    description: "Sensitivity of the stock's returns relative to the broader market.",
    getRaw: (s) => s.beta,
    format: (v) => v.toFixed(2),
    favorable: "neutral",
    deltaFormat: "percent",
    higherSummary: (higher, lower, delta) =>
      `${higher} is more sensitive to the market with higher beta (${delta} above ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} is less volatile relative to the market (${delta} lower beta than ${higher}).`,
  },
  {
    label: "EPS",
    description: "Net income attributable to common shareholders per share (TTM).",
    getRaw: (s) => s.eps,
    format: (v) => v.toFixed(2),
    favorable: "higher",
    deltaFormat: "percent",
    higherSummary: (higher, lower, delta) =>
      `${higher} generates more earnings per share (${delta} higher EPS than ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} has lower earnings per share (${delta} below ${higher}).`,
  },
  {
    label: "Revenue",
    description: "Total sales generated over the trailing twelve months.",
    getRaw: (s) => s.revenue_millions,
    format: (v) => formatMillions(v),
    favorable: "higher",
    deltaFormat: "percent",
    higherSummary: (higher, lower, delta) =>
      `${higher} reports higher revenue (${delta} above ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} has lower revenue (${delta} below ${higher}).`,
  },
  {
    label: "Net income",
    description: "Profit after all expenses, taxes, and interest (TTM).",
    getRaw: (s) => s.net_income_millions,
    format: (v) => formatMillions(v),
    favorable: "higher",
    deltaFormat: "percent",
    higherSummary: (higher, lower, delta) =>
      `${higher} is more profitable with higher net income (${delta} above ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} earns less net income (${delta} below ${higher}).`,
  },
  {
    label: "Profit margin",
    description: "Net income as a percentage of revenue.",
    getRaw: (s) => parsePercentValue(s.profit_margin),
    format: (v) => `${v.toFixed(2)}%`,
    favorable: "higher",
    deltaFormat: "points",
    higherSummary: (higher, lower, delta) =>
      `${higher} is more profitable with a higher profit margin (${delta} above ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} converts less revenue into profit (${delta} lower margin than ${higher}).`,
  },
  {
    label: "1Y return",
    description: "Total price return over the trailing twelve months.",
    getRaw: (s) => parsePercentValue(s.performance?.["1_year"]),
    format: (v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`,
    favorable: "higher",
    deltaFormat: "points",
    higherSummary: (higher, lower, delta) =>
      `${higher} delivered stronger 1-year performance (${delta} better than ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} underperformed over the past year (${delta} worse than ${higher}).`,
  },
  {
    label: "Volatility",
    description: "Annualized standard deviation of daily returns over one year.",
    getRaw: (s) => parsePercentValue(s.volatility),
    format: (v) => `${v.toFixed(2)}%`,
    favorable: "neutral",
    deltaFormat: "points",
    higherSummary: (higher, lower, delta) =>
      `${higher} has been more volatile (${delta} above ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} has shown lower price volatility (${delta} below ${higher}).`,
  },
];

const FUND_METRICS: MetricConfig<FundData>[] = [
  {
    label: "TER",
    description: "Total expense ratio: annual fund costs as a percentage of assets.",
    getRaw: (f) => parsePercentValue(f.management_fee),
    format: (v) => `${v.toFixed(2)}%`,
    favorable: "lower",
    deltaFormat: "points",
    higherSummary: (higher, lower, delta) =>
      `${higher} charges a higher total expense ratio (${delta} above ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} is cheaper to hold with a lower TER (${delta} below ${higher}).`,
  },
  {
    label: "ETF size",
    description: "Assets under management in the listed ETF share class.",
    getRaw: (f) => f.etf_size,
    format: (v) => formatFundSize(v),
    favorable: "higher",
    deltaFormat: "percent",
    higherSummary: (higher, lower, delta) =>
      `${higher} is a larger ETF by assets (${delta} above ${lower}), often implying greater liquidity.`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} manages fewer assets (${delta} below ${higher}).`,
  },
  {
    label: "Total fund size",
    description: "Total assets across all share classes of the fund.",
    getRaw: (f) => f.total_fund_size,
    format: (v) => formatFundSize(v),
    favorable: "higher",
    deltaFormat: "percent",
    higherSummary: (higher, lower, delta) =>
      `${higher} has greater total fund assets (${delta} above ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} is smaller by total fund size (${delta} below ${higher}).`,
  },
  {
    label: "Holdings",
    description: "Number of individual positions held by the fund.",
    getRaw: (f) => f.number_of_holdings,
    format: (v) => String(Math.round(v)),
    favorable: "higher",
    deltaFormat: "percent",
    higherSummary: (higher, lower, delta) =>
      `${higher} holds more positions (${delta} more than ${lower}), suggesting broader diversification.`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} is more concentrated with fewer holdings (${delta} below ${higher}).`,
  },
  {
    label: "Top 10 weight",
    description: "Combined weight of the ten largest portfolio holdings.",
    getRaw: (f) => parsePercentValue(f.top_10_weight),
    format: (v) => `${v.toFixed(2)}%`,
    favorable: "lower",
    deltaFormat: "points",
    higherSummary: (higher, lower, delta) =>
      `${higher} is more concentrated in its top 10 holdings (${delta} above ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} is more diversified with a lower top-10 weight (${delta} below ${higher}).`,
  },
  {
    label: "P / E",
    description: "Weighted average price-to-earnings ratio of underlying holdings.",
    getRaw: (f) => f.price_earnings_ratio,
    format: (v) => v.toFixed(2),
    favorable: "lower",
    deltaFormat: "percent",
    higherSummary: (higher, lower, delta) =>
      `${higher}'s portfolio trades at a higher aggregate P/E (${delta} above ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower}'s underlying holdings look cheaper on a P/E basis (${delta} below ${higher}).`,
  },
  {
    label: "P / B",
    description: "Weighted average price-to-book ratio of underlying holdings.",
    getRaw: (f) => f.price_book_ratio,
    format: (v) => v.toFixed(2),
    favorable: "lower",
    deltaFormat: "percent",
    higherSummary: (higher, lower, delta) =>
      `${higher} has a higher portfolio P/B (${delta} above ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} has a lower portfolio P/B (${delta} below ${higher}).`,
  },
  {
    label: "Beta",
    description: "Sensitivity of the fund's returns relative to its benchmark or market.",
    getRaw: (f) => f.beta,
    format: (v) => v.toFixed(2),
    favorable: "neutral",
    deltaFormat: "percent",
    higherSummary: (higher, lower, delta) =>
      `${higher} has higher market sensitivity (${delta} above ${lower} beta).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} is less sensitive to market moves (${delta} lower beta than ${higher}).`,
  },
  {
    label: "Volatility",
    description: "Annualized standard deviation of the fund's returns.",
    getRaw: (f) => parsePercentValue(f.volatility),
    format: (v) => `${v.toFixed(2)}%`,
    favorable: "neutral",
    deltaFormat: "points",
    higherSummary: (higher, lower, delta) =>
      `${higher} has exhibited higher volatility (${delta} above ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} has been less volatile (${delta} below ${higher}).`,
  },
  {
    label: "Div. yield",
    description: "Distributions paid over the last year as a percentage of NAV.",
    getRaw: (f) => parsePercentValue(f.dividend_yield),
    format: (v) => `${v.toFixed(2)}%`,
    favorable: "higher",
    deltaFormat: "points",
    higherSummary: (higher, lower, delta) =>
      `${higher} offers a higher distribution yield (${delta} above ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} pays a lower yield (${delta} below ${higher}).`,
  },
  {
    label: "1Y return",
    description: "Total return of the fund over the trailing twelve months.",
    getRaw: (f) => parsePercentValue(f.performance?.["1_year"]),
    format: (v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`,
    favorable: "higher",
    deltaFormat: "points",
    higherSummary: (higher, lower, delta) =>
      `${higher} outperformed over the past year (${delta} better than ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} lagged in 1-year returns (${delta} behind ${higher}).`,
  },
  {
    label: "Sharpe",
    description: "Risk-adjusted return: excess return per unit of volatility taken.",
    getRaw: (f) => f.sharpe_ratio,
    format: (v) => v.toFixed(2),
    favorable: "higher",
    deltaFormat: "percent",
    higherSummary: (higher, lower, delta) =>
      `${higher} achieved better risk-adjusted returns (${delta} higher Sharpe than ${lower}).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} has a lower Sharpe ratio (${delta} below ${higher}).`,
  },
  {
    label: "Tracking error",
    description: "Standard deviation of the fund's excess return versus its benchmark.",
    getRaw: (f) => parsePercentValue(f.tracking_error),
    format: (v) => `${v.toFixed(2)}%`,
    favorable: "lower",
    deltaFormat: "points",
    higherSummary: (higher, lower, delta) =>
      `${higher} deviates more from its benchmark (${delta} above ${lower} tracking error).`,
    lowerSummary: (lower, higher, delta) =>
      `${lower} tracks its benchmark more closely (${delta} lower tracking error than ${higher}).`,
  },
];

export function stockFundamentalComparisonRows(
  a: StockData,
  b: StockData,
  nameA: string,
  nameB: string,
): FundamentalComparisonRow[] {
  return buildRows(a, b, nameA, nameB, STOCK_METRICS);
}

export function fundFundamentalComparisonRows(
  a: FundData,
  b: FundData,
  nameA: string,
  nameB: string,
): FundamentalComparisonRow[] {
  return buildRows(a, b, nameA, nameB, FUND_METRICS);
}

export function insightDeltaPrefix(
  insight: MetricInsight,
  labels: [string, string],
): string {
  const higherName = labels[insight.higherIndex];
  const lowerName = labels[insight.higherIndex === 0 ? 1 : 0];
  return `${higherName} is ${insight.deltaLabel} higher · ${lowerName} is lower`;
}
