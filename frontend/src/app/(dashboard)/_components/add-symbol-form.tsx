"use client";

import { FormEvent, useState } from "react";

type AddSymbolFormProps = {
  onAdd: (symbol: string) => Promise<void>;
  isSubmitting?: boolean;
  compact?: boolean;
};

export default function AddSymbolForm({
  onAdd,
  isSubmitting = false,
  compact = false,
}: AddSymbolFormProps) {
  const [symbol, setSymbol] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = symbol.trim().toUpperCase();
    if (!trimmed) {
      return;
    }

    setError(null);
    try {
      await onAdd(trimmed);
      setSymbol("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add symbol");
    }
  }

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      className={
        compact
          ? "flex flex-row items-center gap-2"
          : "flex flex-col gap-4 sm:flex-row sm:items-end"
      }
    >
      {compact ? (
        <input
          type="text"
          value={symbol}
          onChange={(event) => setSymbol(event.target.value.toUpperCase())}
          placeholder="AAPL, SPY, VWCE.DE"
          aria-label="Add symbol"
          className="min-w-0 flex-1 rounded-xl bg-white/[0.04] px-3 py-2 text-sm text-white/90 placeholder-white/25 outline-none transition focus:bg-white/[0.07] focus:ring-1 focus:ring-white/10"
        />
      ) : (
        <label className="flex min-w-0 flex-1 flex-col gap-2 sm:max-w-sm">
          <span className="text-[11px] font-medium uppercase tracking-[0.15em] text-white/35">
            Symbol
          </span>
          <input
            type="text"
            value={symbol}
            onChange={(event) => setSymbol(event.target.value.toUpperCase())}
            placeholder="AAPL, SPY, VWCE.DE"
            className="rounded-xl bg-white/[0.04] px-4 py-2.5 text-sm text-white/90 placeholder-white/25 outline-none transition focus:bg-white/[0.07] focus:ring-1 focus:ring-white/10"
          />
        </label>
      )}
      <button
        type="submit"
        disabled={isSubmitting || !symbol.trim()}
        className={`shrink-0 rounded-xl bg-white/[0.08] font-medium text-white/85 transition hover:bg-white/[0.12] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 ${
          compact ? "px-3 py-2 text-xs" : "px-5 py-2.5 text-sm"
        }`}
      >
        {isSubmitting ? "Adding..." : compact ? "Add" : "Add to watchlist"}
      </button>
      {error ? (
        <p className="text-sm text-red-300/90" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
