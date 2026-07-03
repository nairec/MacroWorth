"""Fetch and serialise full price history for stock charts."""

from typing import Any

from services.fund_data_providers import _yahoo_symbol_candidates, _yfinance_has_data


def build_price_history_payload(
    closes: Any,
    *,
    currency: str | None = None,
    symbol: str | None = None,
) -> dict[str, Any] | None:
    if closes is None or getattr(closes, "empty", True):
        return None

    dates = [index.strftime("%Y-%m-%d") for index in closes.index]
    values = [round(float(value), 4) for value in closes.tolist()]
    if not dates:
        return None

    return {
        "dates": dates,
        "closes": values,
        "currency": currency or "USD",
        "symbol": symbol,
    }


def fetch_price_history(
    ticker: str,
    exch_code: str | None = None,
    *,
    allow_etf: bool = False,
) -> dict[str, Any]:
    """Return max available daily close prices for charting."""
    try:
        import yfinance as yf
    except ImportError:
        return {}

    for symbol in _yahoo_symbol_candidates(ticker, exch_code):
        try:
            candidate = yf.Ticker(symbol)
            info = candidate.info or {}
            if not _yfinance_has_data(info):
                continue

            quote_type = (info.get("quoteType") or "EQUITY").upper()
            if quote_type == "MUTUALFUND":
                return {}
            if quote_type == "ETF" and not allow_etf:
                return {}

            history = candidate.history(period="max", auto_adjust=True)
            closes = history["Close"].dropna() if history is not None and not history.empty else None
            payload = build_price_history_payload(
                closes,
                currency=info.get("currency"),
                symbol=symbol,
            )
            if payload:
                return {"price_history": payload}
        except Exception:
            continue

    return {}
