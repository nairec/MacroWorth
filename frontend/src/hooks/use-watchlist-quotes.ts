"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  filterWatchlistItems,
  type WatchlistGroup,
  type WatchlistResponse,
} from "@/lib/watchlist";

const POLL_INTERVAL_MS = 30_000;

export function useWatchlistQuotes() {
  const [data, setData] = useState<WatchlistResponse | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string | "all">("all");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);
  const intervalRef = useRef<number | null>(null);

  const fetchWatchlist = useCallback(async (background = false) => {
    if (!background) {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }

    try {
      const response = await fetch("/api/watchlist", { cache: "no-store" });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error ?? "Could not load watchlist");
      }

      setData(payload as WatchlistResponse);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load watchlist");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchWatchlist();

    function startPolling() {
      if (intervalRef.current != null) {
        window.clearInterval(intervalRef.current);
      }
      intervalRef.current = window.setInterval(() => {
        if (document.visibilityState === "visible") {
          void fetchWatchlist(true);
        }
      }, POLL_INTERVAL_MS);
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void fetchWatchlist(true);
        startPolling();
      } else if (intervalRef.current != null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    startPolling();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      if (intervalRef.current != null) {
        window.clearInterval(intervalRef.current);
      }
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [fetchWatchlist]);

  const groups = data?.groups ?? [];

  const filteredItems = useMemo(
    () => filterWatchlistItems(data?.items ?? [], selectedGroupId),
    [data?.items, selectedGroupId],
  );

  const addSymbol = useCallback(
    async (symbol: string) => {
      setIsAdding(true);
      try {
        const response = await fetch("/api/watchlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ symbol }),
        });
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error ?? "Could not add symbol");
        }
        await fetchWatchlist(true);
      } finally {
        setIsAdding(false);
      }
    },
    [fetchWatchlist],
  );

  const removeItem = useCallback(
    async (itemId: string) => {
      setRemovingId(itemId);
      try {
        const response = await fetch(`/api/watchlist/${itemId}`, {
          method: "DELETE",
        });
        if (!response.ok && response.status !== 204) {
          const payload = await response.json();
          throw new Error(payload.error ?? "Could not remove symbol");
        }
        await fetchWatchlist(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not remove symbol");
      } finally {
        setRemovingId(null);
      }
    },
    [fetchWatchlist],
  );

  const moveItemToGroup = useCallback(
    async (itemId: string, groupId: string) => {
      setMovingId(itemId);
      try {
        const response = await fetch(`/api/watchlist/${itemId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ group_id: groupId }),
        });
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error ?? "Could not move symbol");
        }
        await fetchWatchlist(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not move symbol");
      } finally {
        setMovingId(null);
      }
    },
    [fetchWatchlist],
  );

  const createGroup = useCallback(
    async (name: string) => {
      setIsCreatingGroup(true);
      try {
        const response = await fetch("/api/watchlist/groups", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        });
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error ?? "Could not create group");
        }
        await fetchWatchlist(true);
        setSelectedGroupId((payload as WatchlistGroup).id);
        return payload as WatchlistGroup;
      } catch (err) {
        throw err;
      } finally {
        setIsCreatingGroup(false);
      }
    },
    [fetchWatchlist],
  );

  const deleteGroup = useCallback(
    async (groupId: string) => {
      const response = await fetch(`/api/watchlist/groups/${groupId}`, {
        method: "DELETE",
      });
      if (!response.ok && response.status !== 204) {
        const payload = await response.json();
        throw new Error(payload.error ?? "Could not delete group");
      }
      if (selectedGroupId === groupId) {
        setSelectedGroupId("all");
      }
      await fetchWatchlist(true);
    },
    [fetchWatchlist, selectedGroupId],
  );

  return {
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
    refresh: () => fetchWatchlist(true),
  };
}
