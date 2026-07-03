from typing import Literal

from services.isin_resolver import is_valid_isin, normalize_input
from services.stock_data_providers import fetch_fmp_stock, fetch_yfinance_stock
from services.ticker_resolver import is_plausible_ticker, resolve_ticker

AssetKind = Literal["stock", "fund", "mixed", "unknown"]


def _resolve_quote_type(raw: str, identity: dict) -> str:
    quote = (identity.get("quote_type") or "").upper()
    if quote:
        return quote

    ticker = identity.get("ticker") or identity.get("symbol") or normalize_input(raw)
    exch_code = identity.get("exch_code")

    fmp = fetch_fmp_stock(ticker)
    fmp_quote = (fmp.get("quote_type") or "").upper()
    if fmp_quote:
        return fmp_quote

    yf = fetch_yfinance_stock(ticker, exch_code)
    return (yf.get("quote_type") or "EQUITY").upper()


def classify_input(raw: str) -> AssetKind:
    normalized = normalize_input(raw)
    if is_valid_isin(normalized):
        return "fund"
    if is_plausible_ticker(normalized):
        identity = resolve_ticker(raw)
        quote = _resolve_quote_type(raw, identity)
        if quote == "ETF":
            return "fund"
        if quote == "MUTUALFUND":
            return "unknown"
        return "stock"
    return "unknown"


def classify_comparison_inputs(input_a: str, input_b: str) -> tuple[AssetKind, str | None]:
    kind_a = classify_input(input_a)
    kind_b = classify_input(input_b)

    if kind_a == "unknown" or kind_b == "unknown":
        return "unknown", "No se pudo clasificar uno o ambos identificadores."

    if kind_a != kind_b:
        return "mixed", "Solo puedes comparar activos del mismo tipo (acciones con acciones o fondos con fondos)."

    return kind_a, None
