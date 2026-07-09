export type MarketQuote = {
  symbol: string;
  name: string | null;
  asset_type: string;
  currency: string | null;
  price: number | null;
  change: number | null;
  change_pct: number | null;
  previous_close: number | null;
  sparkline: number[];
  updated_at: string;
  market_state: string | null;
  error?: string | null;
};

export type GroupSource = "auto" | "manual";

export type WatchlistGroup = {
  id: string;
  slug: string;
  name: string;
  position: number;
  is_system: boolean;
  created_at: string;
};

export type WatchlistItem = {
  id: string;
  symbol: string;
  asset_type: string;
  display_name: string | null;
  position: number;
  group_id: string | null;
  group_source: GroupSource;
  detected_sector: string | null;
  quote: MarketQuote | null;
};

export type WatchlistResponse = {
  groups: WatchlistGroup[];
  items: WatchlistItem[];
  updated_at: string;
};

export function formatQuotePrice(
  value: number | null | undefined,
  currency?: string | null,
): string {
  if (value == null) {
    return "—";
  }
  if (currency && currency !== "USD") {
    return `${value.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} ${currency}`;
  }
  return `$${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatChangePct(value: number | null | undefined): string {
  if (value == null) {
    return "—";
  }
  const sign = value >= 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

export function getAnalyzeHref(item: WatchlistItem): string {
  if (item.asset_type === "ETF") {
    return `/analizar/fondo?isin_or_name=${encodeURIComponent(item.symbol)}`;
  }
  return `/analizar/accion?ticker=${encodeURIComponent(item.symbol)}`;
}

export function getAnalyzeLabel(item: WatchlistItem): string {
  return item.asset_type === "ETF" ? "Analyze fund" : "Analyze stock";
}

export function timeAgo(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const seconds = Math.max(0, Math.floor(diffMs / 1000));
  if (seconds < 60) {
    return `${seconds}s ago`;
  }
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ago`;
}

export function filterWatchlistItems(
  items: WatchlistItem[],
  selectedGroupId: string | "all",
): WatchlistItem[] {
  if (selectedGroupId === "all") {
    return items;
  }
  return items.filter((item) => item.group_id === selectedGroupId);
}
