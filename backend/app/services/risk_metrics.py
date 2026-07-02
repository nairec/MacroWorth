"""Period-based valuation and volatility metrics from price history."""

from __future__ import annotations

import math
from datetime import timedelta
from typing import Any

PERFORMANCE_PERIODS: list[tuple[str, int]] = [
    ("1_month", 30),
    ("3_month", 90),
    ("1_year", 365),
    ("3_year", 365 * 3),
    ("5_year", 365 * 5),
    ("10_year", 365 * 10),
]

TRADING_DAYS_PER_YEAR = 252


def _safe_float(value: Any) -> float | None:
    if value is None:
        return None
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return None
    if math.isnan(parsed) or math.isinf(parsed):
        return None
    return parsed


def _format_volatility(annualized_pct: float) -> str:
    return f"{annualized_pct:.2f}%"


def _valuation_from_info(info: dict[str, Any]) -> tuple[float | None, float | None]:
    pe = _safe_float(info.get("trailingPE") or info.get("forwardPE"))
    pb = _safe_float(info.get("priceToBook"))
    return pe, pb


def _valuation_from_equity_holdings(ticker_obj: Any) -> tuple[float | None, float | None]:
    try:
        table = ticker_obj.funds_data.equity_holdings
    except Exception:
        return None, None

    if table is None or getattr(table, "empty", True):
        return None, None

    value_cols = [col for col in table.columns if col != "Category Average"]
    if not value_cols:
        return None, None
    col = value_cols[0]

    pe_raw = _safe_float(table.loc["Price/Earnings", col]) if "Price/Earnings" in table.index else None
    pb_raw = _safe_float(table.loc["Price/Book", col]) if "Price/Book" in table.index else None

    pe = None
    pb = None
    if pe_raw is not None and 0 < pe_raw < 0.25:
        pe = round(1 / pe_raw, 2)
    if pb_raw is not None:
        if 0 < pb_raw < 0.5:
            pb = round(1 / pb_raw, 2)
        elif 0.5 <= pb_raw <= 20:
            pb = round(pb_raw, 2)
    return pe, pb


def resolve_valuation_ratios(info: dict[str, Any], ticker_obj: Any | None = None) -> tuple[float | None, float | None]:
    pe, pb = _valuation_from_info(info)
    if ticker_obj is not None:
        eh_pe, eh_pb = _valuation_from_equity_holdings(ticker_obj)
        if pe is None:
            pe = eh_pe
        if pb is None:
            pb = eh_pb
    return pe, pb


def _annualized_volatility_for_window(closes: Any, days: int) -> str | None:
    if closes is None or getattr(closes, "empty", True):
        return None

    series = closes.dropna()
    if series.empty:
        return None

    last_date = series.index[-1]
    target_date = last_date - timedelta(days=days)
    window = series[series.index > target_date]
    if len(window) < 5:
        return None

    returns = window.pct_change().dropna()
    if returns.empty:
        return None

    daily_std = float(returns.std())
    if math.isnan(daily_std):
        return None

    annualized = daily_std * math.sqrt(TRADING_DAYS_PER_YEAR) * 100
    return _format_volatility(annualized)


def _performance_for_window(closes: Any, days: int) -> str | None:
    if closes is None or getattr(closes, "empty", True):
        return None

    series = closes.dropna()
    if series.empty:
        return None

    last_price = float(series.iloc[-1])
    last_date = series.index[-1]
    target_date = last_date - timedelta(days=days)
    prior = series[series.index <= target_date]
    if prior.empty:
        return None

    start_price = float(prior.iloc[-1])
    if start_price <= 0:
        return None

    change = (last_price / start_price - 1) * 100
    return f"{change:+.2f}%"


def build_history_metrics(closes: Any, pe: float | None, pb: float | None) -> dict[str, Any]:
    """Build performance and per-period P/E, P/B, volatility from a close-price series."""
    performance: dict[str, str] = {}
    pe_by_period: dict[str, float] = {}
    pb_by_period: dict[str, float] = {}
    volatility_by_period: dict[str, str] = {}
    risk_metrics_by_period: dict[str, dict[str, Any]] = {}

    for key, days in PERFORMANCE_PERIODS:
        perf = _performance_for_window(closes, days)
        vol = _annualized_volatility_for_window(closes, days)
        if perf:
            performance[key] = perf
        if vol:
            volatility_by_period[key] = vol
        if pe is not None:
            pe_by_period[key] = pe
        if pb is not None:
            pb_by_period[key] = pb
        if perf or vol or pe is not None or pb is not None:
            risk_metrics_by_period[key] = {
                k: v
                for k, v in {
                    "price_earnings_ratio": pe,
                    "price_book_ratio": pb,
                    "volatility": vol,
                }.items()
                if v is not None
            }

    result: dict[str, Any] = {}
    if performance:
        result["performance"] = performance
    if pe_by_period:
        result["price_earnings_ratio"] = pe_by_period
    if pb_by_period:
        result["price_book_ratio"] = pb_by_period
    if volatility_by_period:
        result["volatility"] = volatility_by_period
    if risk_metrics_by_period:
        result["risk_metrics_by_period"] = risk_metrics_by_period

    if pe is not None:
        result.setdefault("price_earnings_ratio_current", pe)
    if pb is not None:
        result.setdefault("price_book_ratio_current", pb)
    if volatility_by_period.get("1_year"):
        result.setdefault("volatility_current", volatility_by_period["1_year"])
    elif volatility_by_period:
        first_vol = next(iter(volatility_by_period.values()))
        result.setdefault("volatility_current", first_vol)

    return result


def flatten_risk_fields(metrics: dict[str, Any]) -> dict[str, Any]:
    """Expose scalar fallbacks for legacy consumers alongside period dictionaries."""
    flat = dict(metrics)
    if isinstance(metrics.get("price_earnings_ratio"), dict):
        pe_dict = metrics["price_earnings_ratio"]
        flat["price_earnings_ratio"] = metrics.get("price_earnings_ratio_current") or pe_dict.get("1_year") or next(
            iter(pe_dict.values()), None
        )
    if isinstance(metrics.get("price_book_ratio"), dict):
        pb_dict = metrics["price_book_ratio"]
        flat["price_book_ratio"] = metrics.get("price_book_ratio_current") or pb_dict.get("1_year") or next(
            iter(pb_dict.values()), None
        )
    if isinstance(metrics.get("volatility"), dict):
        vol_dict = metrics["volatility"]
        flat["volatility"] = metrics.get("volatility_current") or vol_dict.get("1_year") or next(
            iter(vol_dict.values()), None
        )
    return flat
