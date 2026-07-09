"""Lightweight market quotes and sparklines via yfinance."""

from __future__ import annotations

import asyncio
import time
from datetime import UTC, datetime
from typing import Any

from services.fund_data_providers import _yfinance_has_data
from services.ticker_resolver import normalize_ticker

_CACHE_TTL_SECONDS = 60
_quote_cache: dict[str, tuple[float, dict[str, Any]]] = {}


def _cache_get(symbol: str) -> dict[str, Any] | None:
    entry = _quote_cache.get(symbol.upper())
    if entry and time.time() - entry[0] < _CACHE_TTL_SECONDS:
        return entry[1]
    return None


def _cache_set(symbol: str, payload: dict[str, Any]) -> None:
    _quote_cache[symbol.upper()] = (time.time(), payload)


def _unique_symbols(symbols: list[str]) -> list[str]:
    seen: set[str] = set()
    unique: list[str] = []
    for symbol in symbols:
        normalized = normalize_ticker(symbol)
        if normalized and normalized not in seen:
            seen.add(normalized)
            unique.append(normalized)
    return unique


def _yahoo_symbol_for_quote(symbol: str) -> str:
    return normalize_ticker(symbol)


def _build_sparkline(closes: Any, *, limit: int = 24) -> list[float]:
    if closes is None or getattr(closes, "empty", True):
        return []
    values = [round(float(value), 4) for value in closes.dropna().tolist()]
    return values[-limit:]


def _extract_sparkline(history: Any, yahoo_symbol: str, *, multi_ticker: bool) -> list[float]:
    if history is None or getattr(history, "empty", True):
        return []

    try:
        if multi_ticker:
            if yahoo_symbol not in history.columns.get_level_values(0):
                return []
            closes = history[yahoo_symbol]["Close"]
        else:
            closes = history["Close"]
    except (KeyError, TypeError, AttributeError):
        return []

    return _build_sparkline(closes)


def _error_payload(symbol: str, message: str) -> dict[str, Any]:
    return {
        "symbol": symbol,
        "name": None,
        "asset_type": "UNKNOWN",
        "currency": None,
        "price": None,
        "change": None,
        "change_pct": None,
        "previous_close": None,
        "sparkline": [],
        "updated_at": datetime.now(UTC),
        "market_state": None,
        "error": message,
    }


def _quote_from_info(
    *,
    normalized_symbol: str,
    yahoo_symbol: str,
    info: dict[str, Any],
    sparkline: list[float],
) -> dict[str, Any] | None:
    if not _yfinance_has_data(info):
        return None

    quote_type = (info.get("quoteType") or "EQUITY").upper()
    if quote_type == "MUTUALFUND":
        return None

    price = info.get("regularMarketPrice") or info.get("currentPrice")
    previous_close = (
        info.get("regularMarketPreviousClose")
        or info.get("previousClose")
        or info.get("regularMarketOpen")
    )

    change = info.get("regularMarketChange")
    change_pct = info.get("regularMarketChangePercent")

    if price is not None and previous_close is not None:
        if change is None:
            change = float(price) - float(previous_close)
        if change_pct is None and previous_close:
            change_pct = (float(change) / float(previous_close)) * 100

    return {
        "symbol": normalized_symbol,
        "name": info.get("shortName") or info.get("longName"),
        "asset_type": quote_type,
        "currency": info.get("currency"),
        "price": round(float(price), 4) if price is not None else None,
        "change": round(float(change), 4) if change is not None else None,
        "change_pct": round(float(change_pct), 4) if change_pct is not None else None,
        "previous_close": round(float(previous_close), 4)
        if previous_close is not None
        else None,
        "sparkline": sparkline,
        "updated_at": datetime.now(UTC),
        "market_state": info.get("marketState"),
        "error": None,
    }


def _fetch_quotes_batch_sync(symbol_to_yahoo: dict[str, str]) -> dict[str, dict[str, Any]]:
    try:
        import yfinance as yf
    except ImportError:
        return {
            symbol: _error_payload(symbol, "yfinance is not installed")
            for symbol in symbol_to_yahoo
        }

    yahoo_symbols = list(dict.fromkeys(symbol_to_yahoo.values()))
    yahoo_str = " ".join(yahoo_symbols)
    multi_ticker = len(yahoo_symbols) > 1
    results: dict[str, dict[str, Any]] = {}

    history = None
    try:
        history = yf.download(
            yahoo_str,
            period="5d",
            interval="1h",
            group_by="ticker",
            auto_adjust=True,
            progress=False,
            threads=True,
        )
    except Exception:
        history = None

    tickers = yf.Tickers(yahoo_str)

    for normalized_symbol, yahoo_symbol in symbol_to_yahoo.items():
        try:
            ticker = tickers.tickers.get(yahoo_symbol)
            if ticker is None:
                results[normalized_symbol] = _error_payload(
                    normalized_symbol,
                    "No market data found for symbol",
                )
                continue

            info = ticker.info or {}
            sparkline = _extract_sparkline(
                history,
                yahoo_symbol,
                multi_ticker=multi_ticker,
            )
            payload = _quote_from_info(
                normalized_symbol=normalized_symbol,
                yahoo_symbol=yahoo_symbol,
                info=info,
                sparkline=sparkline,
            )
            if payload is None:
                results[normalized_symbol] = _error_payload(
                    normalized_symbol,
                    "No market data found for symbol",
                )
            else:
                results[normalized_symbol] = payload
        except Exception:
            results[normalized_symbol] = _error_payload(
                normalized_symbol,
                "No market data found for symbol",
            )

    return results


async def fetch_quotes(symbols: list[str]) -> list[dict[str, Any]]:
    unique_symbols = _unique_symbols(symbols)
    if not unique_symbols:
        return []

    results: dict[str, dict[str, Any]] = {}
    uncached: list[str] = []

    for symbol in unique_symbols:
        cached = _cache_get(symbol)
        if cached:
            results[symbol] = cached
        else:
            uncached.append(symbol)

    if uncached:
        symbol_to_yahoo = {
            symbol: _yahoo_symbol_for_quote(symbol) for symbol in uncached
        }
        batch_results = await asyncio.to_thread(
            _fetch_quotes_batch_sync,
            symbol_to_yahoo,
        )
        for symbol in uncached:
            payload = batch_results.get(symbol) or _error_payload(
                symbol,
                "No market data found for symbol",
            )
            _cache_set(symbol, payload)
            results[symbol] = payload

    return [results[symbol] for symbol in unique_symbols]


async def fetch_quote(symbol: str) -> dict[str, Any]:
    quotes = await fetch_quotes([symbol])
    return quotes[0]


async def validate_symbol(symbol: str) -> dict[str, Any]:
    quote = await fetch_quote(symbol)
    if quote.get("error") or quote.get("price") is None:
        raise ValueError(quote.get("error") or "No market data found for symbol")
    return quote
