export interface MarketAllocation {
  country: string;
  weight: number;
}

export interface SectorAllocation {
  sector: string;
  weight: number;
}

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

export interface FundData {
  fund_name: string | null;
  isin: string | null;
  fund_type: string | null;
  management_fee: string | null;
  inception_date: string | null;
  income_distribution: string | null;
  etf_size: number | null;
  total_fund_size: number | null;
  number_of_holdings: number | null;
  top_10_holdings: string[] | null;
  top_10_weight: string | null;
  market_allocation: MarketAllocation[] | null;
  sector_allocation: SectorAllocation[] | null;
  performance: Performance | null;
  risk_metrics_by_period?: PeriodMetricMap<PeriodRiskMetrics> | null;
  price_earnings_ratio_by_period?: PeriodMetricMap<number> | null;
  price_book_ratio_by_period?: PeriodMetricMap<number> | null;
  volatility_by_period?: PeriodMetricMap<string> | null;
  dividend_yield: string | null;
  price_earnings_ratio: number | null;
  price_book_ratio: number | null;
  risk_rating: string | null;
  volatility: string | null;
  rating: string | null;
  sharpe_ratio: number | null;
  beta: number | null;
  tracking_error: string | null;
}

export interface FieldMeta {
  source?: string;
  as_of_date?: string | null;
  confidence?: "high" | "medium" | "low";
}

export interface AnalyzeFundResponse {
  status: boolean;
  structured_data: FundData;
  field_metadata: Record<string, FieldMeta>;
  validation_errors: string[];
  sources: string[];
  from_cache: boolean;
  final_report: string;
}

const ISIN_PATTERN = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/;

function charToDigit(char: string): string {
  return /\d/.test(char) ? char : String(char.toUpperCase().charCodeAt(0) - 55);
}

export function isValidIsin(value: string): boolean {
  const isin = value.trim().toUpperCase();
  if (!ISIN_PATTERN.test(isin)) return false;

  const digits = isin
    .slice(0, 11)
    .split("")
    .map(charToDigit)
    .join("");

  let total = 0;
  for (let i = 0; i < digits.length; i++) {
    let n = parseInt(digits[digits.length - 1 - i], 10);
    if (i % 2 === 0) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    total += n;
  }

  const checkDigit = (10 - (total % 10)) % 10;
  return checkDigit === parseInt(isin.at(-1)!, 10);
}

export function looksLikeIsin(value: string): boolean {
  return ISIN_PATTERN.test(value.trim().toUpperCase());
}

export function normalizeAnalyzeFundResponse(
  raw: unknown,
): AnalyzeFundResponse {
  const data = (raw ?? {}) as Partial<AnalyzeFundResponse>;

  return {
    status: Boolean(data.status),
    structured_data: (data.structured_data ?? {}) as FundData,
    field_metadata: data.field_metadata ?? {},
    validation_errors: Array.isArray(data.validation_errors)
      ? data.validation_errors
      : [],
    sources: Array.isArray(data.sources) ? data.sources : [],
    from_cache: Boolean(data.from_cache),
    final_report: data.final_report ?? "",
  };
}

export function formatAsOfDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function latestAsOfDate(
  metadata: Record<string, FieldMeta>,
  fields: string[],
): string | null {
  let latest: string | null = null;

  for (const field of fields) {
    const asOf = metadata[field]?.as_of_date;
    if (asOf && (!latest || asOf > latest)) latest = asOf;
  }

  return formatAsOfDate(latest);
}

export function parsePercent(value: string | null | undefined): number {
  if (!value) return 0;
  return parseFloat(value.replace("%", "")) || 0;
}

export function formatFundSize(millions: number | null | undefined): string {
  if (millions == null) return "—";
  if (millions >= 1000) return `$${(millions / 1000).toFixed(1)}B`;
  return `$${Math.round(millions).toLocaleString()}M`;
}

export function sourceHostname(url: string): string {
  try {
    return new URL(url).hostname.replace("www.", "");
  } catch {
    return url;
  }
}
