"""Build normalized multi-series price charts for asset comparison."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

PERIOD_DAYS: dict[str, int] = {
    "1_month": 30,
    "3_month": 90,
    "1_year": 365,
    "3_year": 365 * 3,
    "5_year": 365 * 5,
    "10_year": 365 * 10,
}

SERIES_COLORS = ("#00d4ff", "#c084fc")


def _filter_by_period(dates: list[str], closes: list[float], period: str) -> tuple[list[str], list[float]]:
    if period == "max" or not dates:
        return dates, closes

    days = PERIOD_DAYS.get(period)
    if not days:
        return dates, closes

    last_date = datetime.fromisoformat(dates[-1])
    cutoff = (last_date - timedelta(days=days)).date().isoformat()
    start_idx = next((i for i, d in enumerate(dates) if d >= cutoff), 0)
    return dates[start_idx:], closes[start_idx:]


def _normalize_series(closes: list[float]) -> list[float]:
    if not closes:
        return []
    base = closes[0]
    if base <= 0:
        return closes
    return [round((value / base) * 100, 2) for value in closes]


def _period_return(closes: list[float]) -> str | None:
    if len(closes) < 2 or closes[0] <= 0:
        return None
    change = (closes[-1] / closes[0] - 1) * 100
    return f"{change:+.2f}%"


def build_price_comparison_chart(
    histories: list[dict[str, Any]],
    *,
    period: str = "1_year",
) -> dict[str, Any]:
    """
    Align multiple price histories on common dates and rebase to 100.
    Each history item: {label, ticker, dates, closes, color?}.
    """
    if len(histories) < 2:
        return {}

    filtered: list[dict[str, Any]] = []
    for index, history in enumerate(histories):
        dates = list(history.get("dates") or [])
        closes = [float(v) for v in history.get("closes") or []]
        if not dates or not closes or len(dates) != len(closes):
            continue
        f_dates, f_closes = _filter_by_period(dates, closes, period)
        if len(f_dates) < 2:
            continue
        filtered.append(
            {
                "id": history.get("id") or f"series_{index}",
                "label": history.get("label") or history.get("ticker") or f"Asset {index + 1}",
                "ticker": history.get("ticker"),
                "dates": f_dates,
                "closes": f_closes,
                "color": history.get("color") or SERIES_COLORS[index % len(SERIES_COLORS)],
            }
        )

    if len(filtered) < 2:
        return {}

    common_dates = set(filtered[0]["dates"])
    for item in filtered[1:]:
        common_dates &= set(item["dates"])
    if not common_dates:
        return {}

    sorted_dates = sorted(common_dates)
    series_out: list[dict[str, Any]] = []
    returns: dict[str, str | None] = {}

    for item in filtered:
        date_to_close = dict(zip(item["dates"], item["closes"], strict=False))
        aligned = [date_to_close[date] for date in sorted_dates if date in date_to_close]
        if len(aligned) < 2:
            return {}
        normalized = _normalize_series(aligned)
        series_id = str(item["id"])
        series_out.append(
            {
                "id": series_id,
                "label": item["label"],
                "ticker": item.get("ticker"),
                "color": item["color"],
                "values": normalized,
                "period_return": _period_return(aligned),
            }
        )
        returns[series_id] = _period_return(aligned)

    return {
        "dates": sorted_dates,
        "normalized": True,
        "base_value": 100,
        "period": period,
        "series": series_out,
        "period_returns": returns,
    }
