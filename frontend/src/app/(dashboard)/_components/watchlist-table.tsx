"use client";

import Link from "next/link";

import { DashboardPanel } from "@/app/(dashboard)/_components/dashboard-panel";
import WatchlistGroupSelect from "@/app/(dashboard)/_components/watchlist-group-select";
import QuoteSparkline from "@/app/(dashboard)/_components/quote-sparkline";
import {
  formatChangePct,
  formatQuotePrice,
  getAnalyzeHref,
  getAnalyzeLabel,
  type WatchlistGroup,
  type WatchlistItem,
} from "@/lib/watchlist";

function AnalyzeIconLink({ item }: { item: WatchlistItem }) {
  return (
    <Link
      href={getAnalyzeHref(item)}
      aria-label={getAnalyzeLabel(item)}
      title={getAnalyzeLabel(item)}
      className="inline-flex shrink-0 items-center justify-center rounded-lg bg-white/[0.06] p-1.5 text-white/55 transition hover:bg-white/[0.1] hover:text-white"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden
        className="h-3.5 w-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
    </Link>
  );
}

type WatchlistTableProps = {
  items: WatchlistItem[];
  groups?: WatchlistGroup[];
  onRemove: (itemId: string) => Promise<void>;
  onMoveToGroup?: (itemId: string, groupId: string) => Promise<void>;
  removingId?: string | null;
  movingId?: string | null;
  compact?: boolean;
  emptyMessage?: string;
};

export default function WatchlistTable({
  items,
  groups = [],
  onRemove,
  onMoveToGroup,
  removingId = null,
  movingId = null,
  compact = false,
  emptyMessage = "Your watchlist is empty. Add a symbol to get started.",
}: WatchlistTableProps) {
  if (items.length === 0) {
    return (
      <DashboardPanel compact={compact} className="text-center">
        <p className="text-sm text-white/40">{emptyMessage}</p>
      </DashboardPanel>
    );
  }

  if (compact) {
    return (
      <ul className="space-y-2">
        {items.map((item) => {
          const quote = item.quote;
          const changePct = quote?.change_pct ?? null;
          const isPositive = changePct == null ? true : changePct >= 0;
          const changeClass =
            changePct == null
              ? "text-white/40"
              : isPositive
                ? "text-emerald-400"
                : "text-red-400";

          return (
            <li key={item.id} className="flex items-center gap-2">
              <DashboardPanel
                flush
                compact
                className="min-w-0 flex-1 overflow-hidden transition-colors hover:bg-white/[0.03]"
              >
                <div className="flex items-center gap-2 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-white/90">
                        {item.symbol}
                      </span>
                      {item.group_source === "auto" ? (
                        <span
                          className="text-[9px] uppercase tracking-wider text-white/25"
                          title={
                            item.detected_sector
                              ? `Auto-classified (${item.detected_sector})`
                              : "Auto-classified"
                          }
                        >
                          auto
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-0.5 flex items-baseline gap-2 text-xs tabular-nums">
                      <span className="text-white/70">
                        {formatQuotePrice(quote?.price, quote?.currency)}
                      </span>
                      <span className={changeClass}>{formatChangePct(changePct)}</span>
                    </div>
                  </div>
                  {onMoveToGroup && groups.length > 0 ? (
                    <WatchlistGroupSelect
                      groups={groups}
                      value={item.group_id}
                      disabled={movingId === item.id}
                      ariaLabel={`Move ${item.symbol} to group`}
                      onChange={(groupId) => void onMoveToGroup(item.id, groupId)}
                    />
                  ) : null}
                  <QuoteSparkline
                    compact
                    values={quote?.sparkline ?? []}
                    positive={isPositive}
                  />
                </div>
              </DashboardPanel>
              <div className="flex shrink-0 items-center gap-1">
                <AnalyzeIconLink item={item} />
                <button
                  type="button"
                  onClick={() => void onRemove(item.id)}
                  disabled={removingId === item.id}
                  aria-label={`Remove ${item.symbol}`}
                  className="px-1.5 text-sm text-white/30 transition hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {removingId === item.id ? "…" : "×"}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <DashboardPanel flush className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="text-[11px] uppercase tracking-[0.15em] text-white/35">
            <tr>
              <th className="px-6 py-4 font-medium sm:px-8">Symbol</th>
              <th className="px-6 py-4 font-medium sm:px-8">Name</th>
              <th className="px-6 py-4 font-medium sm:px-8">Price</th>
              <th className="px-6 py-4 font-medium sm:px-8">Today</th>
              <th className="px-6 py-4 font-medium sm:px-8">5D</th>
              <th className="px-6 py-4 font-medium sm:px-8" />
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05]">
            {items.map((item) => {
              const quote = item.quote;
              const changePct = quote?.change_pct ?? null;
              const isPositive = changePct == null ? true : changePct >= 0;
              const changeClass =
                changePct == null
                  ? "text-white/40"
                  : isPositive
                    ? "text-emerald-400"
                    : "text-red-400";

              return (
                <tr
                  key={item.id}
                  className="transition-colors hover:bg-white/[0.02]"
                >
                  <td className="px-6 py-5 sm:px-8">
                    <p className="font-medium text-white/90">{item.symbol}</p>
                    <p className="mt-1 text-[10px] uppercase tracking-[0.12em] text-white/30">
                      {item.asset_type}
                    </p>
                  </td>
                  <td className="max-w-[180px] truncate px-6 py-5 text-white/55 sm:px-8">
                    {quote?.name ?? item.display_name ?? "—"}
                  </td>
                  <td className="px-6 py-5 font-medium tabular-nums text-white/90 sm:px-8">
                    {formatQuotePrice(quote?.price, quote?.currency)}
                  </td>
                  <td className={`px-6 py-5 font-medium tabular-nums sm:px-8 ${changeClass}`}>
                    {formatChangePct(changePct)}
                  </td>
                  <td className="px-6 py-5 sm:px-8">
                    <QuoteSparkline
                      values={quote?.sparkline ?? []}
                      positive={isPositive}
                    />
                  </td>
                  <td className="px-6 py-5 text-right sm:px-8">
                    <div className="flex items-center justify-end gap-2">
                      <AnalyzeIconLink item={item} />
                      <button
                        type="button"
                        onClick={() => void onRemove(item.id)}
                        disabled={removingId === item.id}
                        className="px-2 py-1.5 text-xs text-white/35 transition hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {removingId === item.id ? "Removing..." : "Remove"}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </DashboardPanel>
  );
}
