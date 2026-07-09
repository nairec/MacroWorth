"use client";

import { FormEvent, useState } from "react";

import type { WatchlistGroup } from "@/lib/watchlist";

type WatchlistGroupFilterProps = {
  groups: WatchlistGroup[];
  selectedGroupId: string | "all";
  onSelect: (groupId: string | "all") => void;
  onCreateGroup: (name: string) => Promise<WatchlistGroup | void>;
  isCreating?: boolean;
  onDeleteGroup?: (groupId: string) => Promise<void>;
};

export default function WatchlistGroupFilter({
  groups,
  selectedGroupId,
  onSelect,
  onCreateGroup,
  isCreating = false,
  onDeleteGroup,
}: WatchlistGroupFilterProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = newGroupName.trim();
    if (!trimmed) {
      return;
    }

    setError(null);
    try {
      await onCreateGroup(trimmed);
      setNewGroupName("");
      setIsAdding(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create group");
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onSelect("all")}
          className={`rounded-full px-3 py-1 text-xs font-medium transition ${
            selectedGroupId === "all"
              ? "bg-white/15 text-white"
              : "bg-white/[0.04] text-white/45 hover:bg-white/[0.08] hover:text-white/70"
          }`}
        >
          All
        </button>
        {groups.map((group) => (
          <div key={group.id} className="group/chip relative">
            <button
              type="button"
              onClick={() => onSelect(group.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                selectedGroupId === group.id
                  ? "bg-white/15 text-white"
                  : "bg-white/[0.04] text-white/45 hover:bg-white/[0.08] hover:text-white/70"
              }`}
            >
              {group.name}
            </button>
            {!group.is_system && onDeleteGroup ? (
              <button
                type="button"
                onClick={() => void onDeleteGroup(group.id)}
                aria-label={`Delete ${group.name}`}
                className="absolute -right-1 -top-1 hidden h-4 w-4 items-center justify-center rounded-full bg-white/20 text-[10px] text-white/70 group-hover/chip:flex"
              >
                ×
              </button>
            ) : null}
          </div>
        ))}
        {!isAdding ? (
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="rounded-full px-3 py-1 text-xs font-medium text-white/40 transition hover:bg-white/[0.06] hover:text-white/70"
          >
            + New group
          </button>
        ) : (
          <form onSubmit={(event) => void handleSubmit(event)} className="flex items-center gap-2">
            <input
              type="text"
              value={newGroupName}
              onChange={(event) => setNewGroupName(event.target.value)}
              placeholder="Group name"
              autoFocus
              className="w-28 rounded-lg bg-white/[0.04] px-2.5 py-1 text-xs text-white/90 placeholder-white/30 outline-none focus:bg-white/[0.07]"
            />
            <button
              type="submit"
              disabled={isCreating || !newGroupName.trim()}
              className="rounded-lg bg-white/[0.08] px-2.5 py-1 text-xs text-white/80 disabled:opacity-40"
            >
              {isCreating ? "…" : "Add"}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsAdding(false);
                setNewGroupName("");
                setError(null);
              }}
              className="text-xs text-white/35 hover:text-white/60"
            >
              Cancel
            </button>
          </form>
        )}
      </div>
      {error ? (
        <p className="text-xs text-red-300/90" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
