"use client";

import AddSymbolForm from "@/app/(dashboard)/_components/add-symbol-form";
import AnalysisHistoryPreview from "@/app/(dashboard)/_components/analysis-history-preview";
import WatchlistGroupFilter from "@/app/(dashboard)/_components/watchlist-group-filter";
import WatchlistTable from "@/app/(dashboard)/_components/watchlist-table";
import WatchlistTableSkeleton from "@/app/(dashboard)/_components/watchlist-table-skeleton";
import { useWatchlistQuotes } from "@/hooks/use-watchlist-quotes";
import { timeAgo } from "@/lib/watchlist";

export default function DashboardHomePage() {
  const {
    data,
    groups,
    filteredItems,
    selectedGroupId,
    setSelectedGroupId,
    isLoading,
    isRefreshing,
    error,
    isAdding,
    removingId,
    movingId,
    isCreatingGroup,
    addSymbol,
    removeItem,
    moveItemToGroup,
    createGroup,
    deleteGroup,
  } = useWatchlistQuotes();

  const hasItems = (data?.items.length ?? 0) > 0;
  const emptyMessage =
    hasItems && filteredItems.length === 0
      ? "No symbols in this group."
      : "Your watchlist is empty. Add a symbol to get started.";

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white/95">
            Dashboard
          </h1>
          <p className="mt-1.5 text-sm text-white/40">
            Live watchlist for stocks and ETFs
          </p>
        </div>
        {data?.updated_at ? (
          <p className="text-xs tracking-wide text-white/30">
            Updated {timeAgo(data.updated_at)}
            {isRefreshing ? " · refreshing..." : ""}
          </p>
        ) : null}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2 lg:gap-8">
        <div className="min-w-0 space-y-4">
          <h2 className="text-sm font-medium tracking-wide text-white/85">
            Watchlist
          </h2>
          <AddSymbolForm compact onAdd={addSymbol} isSubmitting={isAdding} />
          {!isLoading && groups.length > 0 ? (
            <WatchlistGroupFilter
              groups={groups}
              selectedGroupId={selectedGroupId}
              onSelect={setSelectedGroupId}
              onCreateGroup={createGroup}
              isCreating={isCreatingGroup}
              onDeleteGroup={deleteGroup}
            />
          ) : null}
          {error ? (
            <p className="text-sm text-red-300/90" role="alert">
              {error}
            </p>
          ) : null}
          {isLoading ? (
            <WatchlistTableSkeleton compact rows={6} />
          ) : (
            <WatchlistTable
              compact
              items={filteredItems}
              groups={groups}
              onRemove={removeItem}
              onMoveToGroup={moveItemToGroup}
              removingId={removingId}
              movingId={movingId}
              emptyMessage={emptyMessage}
            />
          )}
        </div>

        <div className="min-w-0">
          <AnalysisHistoryPreview compact limit={8} />
        </div>
      </div>
    </section>
  );
}
