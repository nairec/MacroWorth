import os
import re
from datetime import date, timedelta
from pathlib import Path
from typing import Any

import httpx
from dotenv import load_dotenv

from schemas.fund import FieldMeta
from services.investpy_provider import fetch_investpy_data
from services.risk_metrics import (
    build_history_metrics,
    resolve_valuation_ratios,
)

load_dotenv(Path(__file__).resolve().parent.parent.parent / ".env")

FMP_BASE = "https://financialmodelingprep.com/stable"

YAHOO_SUFFIXES: dict[str, list[str]] = {
    "US": [""],
    "UW": [""],
    "UN": [""],
    "UA": [""],
    "LN": [".L"],
    "GR": [".DE"],
    "GY": [".DE"],
    "SW": [".SW"],
    "FP": [".PA"],
    "NA": ["", ".AS", ".DE", ".L"],
    "IM": [".IR"],
    "SQ": [".MI"],
    "SS": [".ST"],
    "CO": [".CO"],
}

YFINANCE_SECTOR_LABELS: dict[str, str] = {
    "technology": "Information Technology",
    "financial_services": "Financials",
    "communication_services": "Communication Services",
    "consumer_cyclical": "Consumer Discretionary",
    "consumer_defensive": "Consumer Staples",
    "healthcare": "Health Care",
    "basic_materials": "Materials",
    "realestate": "Real Estate",
    "industrials": "Industrials",
    "energy": "Energy",
    "utilities": "Utilities",
}

# Typical constituent counts for well-known benchmarks (fallback when APIs omit count)
INDEX_HOLDINGS_HINTS: list[tuple[str, int]] = [
    ("s&p 500", 503),
    ("s&p 400", 401),
    ("s&p 600", 602),
    ("msci world", 1500),
    ("msci em", 2500),
    ("ftse 100", 100),
    ("dax", 40),
]


def _yahoo_symbol_candidates(ticker: str, exch_code: str | None) -> list[str]:
    code = (exch_code or "US").upper()
    suffixes = YAHOO_SUFFIXES.get(code, ["", f".{code}"])
    seen: set[str] = set()
    symbols: list[str] = []
    for suffix in suffixes:
        symbol = f"{ticker}{suffix}" if suffix else ticker
        if symbol not in seen:
            seen.add(symbol)
            symbols.append(symbol)
    return symbols


def _yfinance_has_data(info: dict[str, Any]) -> bool:
    if not info:
        return False
    return bool(
        info.get("longName")
        or info.get("shortName")
        or info.get("regularMarketPrice")
        or info.get("totalAssets")
    )


def _format_percent_value(raw: float | None, *, already_percent: bool = False) -> str | None:
    if raw is None:
        return None
    pct = raw if already_percent else raw * 100
    return f"{pct:.2f}%"


def _format_expense_ratio(info: dict[str, Any]) -> str | None:
    net = info.get("netExpenseRatio")
    if net is not None:
        # Yahoo returns values like 0.0945 meaning 0.0945%
        return _format_percent_value(net, already_percent=net <= 1.0)

    annual = info.get("annualReportExpenseRatio")
    if annual is not None:
        return _format_percent_value(annual, already_percent=False)

    return None


def _format_dividend_yield(info: dict[str, Any]) -> str | None:
  # `yield` is decimal (0.0098 = 0.98%); dividendYield is often already in percent points
    if info.get("yield") is not None:
        return _format_percent_value(info["yield"], already_percent=False)
    dy = info.get("dividendYield")
    if dy is None:
        return None
    return _format_percent_value(dy, already_percent=dy > 0.2)


def _performance_from_history(ticker_obj: Any) -> dict[str, str]:
    try:
        history = ticker_obj.history(period="10y", auto_adjust=True)
    except Exception:
        return {}

    if history is None or history.empty or "Close" not in history.columns:
        return {}

    closes = history["Close"].dropna()
    metrics = build_history_metrics(closes, None, None)
    return metrics.get("performance", {})


def _sector_allocation_from_funds_data(ticker_obj: Any) -> list[dict[str, Any]] | None:
    try:
        weights = ticker_obj.funds_data.sector_weightings
    except Exception:
        return None

    if not weights:
        return None

    sectors = [
        {
            "sector": YFINANCE_SECTOR_LABELS.get(key, key.replace("_", " ").title()),
            "weight": round(float(value) * 100, 2),
        }
        for key, value in weights.items()
        if value is not None
    ]
    return sorted(sectors, key=lambda row: row["weight"], reverse=True) or None


def _top_holdings_from_funds_data(ticker_obj: Any) -> tuple[list[str] | None, str | None]:
    try:
        table = ticker_obj.funds_data.top_holdings
    except Exception:
        return None, None

    if table is None or table.empty:
        return None, None

    name_col = "Name" if "Name" in table.columns else None
    weight_col = "Holding Percent" if "Holding Percent" in table.columns else None
    if not name_col:
        return None, None

    names = [str(row[name_col]) for _, row in table.head(10).iterrows() if row.get(name_col)]
    top_weight = None
    if weight_col:
        total = float(table.head(10)[weight_col].sum()) * 100
        top_weight = f"{total:.1f}%"

    return names or None, top_weight


def _holdings_count_hint(fund_name: str | None) -> int | None:
    if not fund_name:
        return None
    lowered = fund_name.lower()
    for needle, count in INDEX_HOLDINGS_HINTS:
        if needle in lowered:
            return count
    return None


def _market_allocation_for_us_etf(exch_code: str | None, sectors: list[dict[str, Any]] | None) -> list[dict[str, Any]] | None:
    if (exch_code or "US").upper() in {"US", "UW", "UN", "UA"} and sectors:
        return [{"country": "United States", "weight": 100.0}]
    return None


def _today_iso() -> str:
    return date.today().isoformat()


def _fmp_get(endpoint: str, params: dict[str, str] | None = None) -> Any:
    api_key = os.getenv("FMP_API_KEY", "")
    if not api_key:
        return None
    query = dict(params or {})
    query["apikey"] = api_key
    try:
        with httpx.Client(timeout=20.0) as client:
            response = client.get(f"{FMP_BASE}/{endpoint.lstrip('/')}", params=query)
            if response.status_code != 200:
                return None
            data = response.json()
            if data in (None, [], {}):
                return None
            return data
    except Exception:
        return None


def _resolve_fmp_symbol(ticker: str, exch_code: str | None = None) -> str | None:
    """Resolve the FMP symbol (e.g. IWDA.L) from OpenFIGI ticker + exchange."""
    for symbol in _yahoo_symbol_candidates(ticker, exch_code):
        profile = _fmp_get("profile", {"symbol": symbol})
        if profile and isinstance(profile, list) and profile[0].get("isEtf"):
            return symbol

    search = _fmp_get("search-symbol", {"query": ticker})
    if search and isinstance(search, list):
        for hit in search:
            symbol = hit.get("symbol")
            if symbol:
                return symbol
    return ticker or None


def _parse_fmp_holdings(holdings: list[dict[str, Any]]) -> tuple[list[str], int | None, str | None]:
    top = sorted(
        holdings,
        key=lambda row: row.get("weightPercentage") or row.get("weight") or 0,
        reverse=True,
    )[:10]
    names = [
        str(row.get("asset") or row.get("name") or row.get("symbol") or "")
        for row in top
        if row.get("asset") or row.get("name") or row.get("symbol")
    ]
    total_weight = sum(
        float(row.get("weightPercentage") or row.get("weight") or 0) for row in top
    )
    top_weight = f"{total_weight:.1f}%" if total_weight else None
    count = len(holdings) if holdings else None
    return names, count, top_weight


def _parse_fmp_weightings(
    rows: list[dict[str, Any]],
    *,
    label_key: str,
) -> list[dict[str, Any]]:
    parsed: list[dict[str, Any]] = []
    for row in rows:
        label = row.get(label_key) or row.get("name")
        weight = row.get("weightPercentage") or row.get("weight")
        if not label or weight is None:
            continue
        try:
            parsed.append({"sector" if label_key == "sector" else "country": str(label), "weight": round(float(weight), 2)})
        except (TypeError, ValueError):
            continue
    return parsed


def fetch_fmp_by_symbol(symbol: str, isin: str | None = None) -> dict[str, Any]:
    """Fetch ETF data from FMP stable API using a listed symbol (e.g. SPY, IWDA.L)."""
    profile_rows = _fmp_get("profile", {"symbol": symbol})
    if not profile_rows or not isinstance(profile_rows, list):
        return {}

    info = profile_rows[0]
    if not info.get("isEtf"):
        return {}

    expense = info.get("expenseRatio")
    result: dict[str, Any] = {
        "fund_name": info.get("companyName"),
        "isin": info.get("isin") or isin,
        "ticker": info.get("symbol") or symbol,
        "fund_type": "ETF",
        "management_fee": _format_percent_value(expense, already_percent=expense <= 1) if expense else None,
        "etf_size": info.get("marketCap", 0) / 1_000_000 if info.get("marketCap") else None,
        "total_fund_size": info.get("marketCap", 0) / 1_000_000 if info.get("marketCap") else None,
        "inception_date": info.get("ipoDate"),
        "beta": info.get("beta"),
    }

    etf_info = _fmp_get("etf/info", {"symbol": symbol})
    if etf_info and isinstance(etf_info, list) and etf_info:
        meta = etf_info[0]
        ratio = meta.get("expenseRatio") or meta.get("netExpenseRatio")
        if ratio is not None:
            result["management_fee"] = _format_percent_value(ratio, already_percent=ratio <= 1)
        if meta.get("aum"):
            result["etf_size"] = meta["aum"] / 1_000_000
            result["total_fund_size"] = meta["aum"] / 1_000_000
        if meta.get("dividendYield") is not None:
            result["dividend_yield"] = _format_percent_value(meta["dividendYield"], already_percent=False)

    holdings = _fmp_get("etf/holdings", {"symbol": symbol})
    if holdings and isinstance(holdings, list):
        names, count, top_weight = _parse_fmp_holdings(holdings)
        if names:
            result["top_10_holdings"] = names
        if count:
            result["number_of_holdings"] = count
        if top_weight:
            result["top_10_weight"] = top_weight

    sector = _fmp_get("etf/sector-weightings", {"symbol": symbol})
    if sector and isinstance(sector, list):
        sectors = _parse_fmp_weightings(sector, label_key="sector")
        if sectors:
            result["sector_allocation"] = sectors

    country = _fmp_get("etf/country-weightings", {"symbol": symbol})
    if country and isinstance(country, list):
        countries = _parse_fmp_weightings(country, label_key="country")
        if countries:
            result["market_allocation"] = countries

    return {k: v for k, v in result.items() if v is not None and v != "" and v != []}


def fetch_fmp_by_isin(isin: str, ticker: str | None = None, exch_code: str | None = None) -> dict[str, Any]:
    """Resolve ISIN to a listed symbol, then fetch via FMP stable API."""
    if ticker:
        symbol = _resolve_fmp_symbol(ticker, exch_code)
        if symbol:
            data = fetch_fmp_by_symbol(symbol, isin)
            if data:
                return data
    return {}


def fetch_yfinance(ticker: str, exch_code: str | None = None) -> dict[str, Any]:
    """Fetch structured ETF data via yfinance with reliable field normalization."""
    try:
        import yfinance as yf
    except ImportError:
        return {}

    info: dict[str, Any] = {}
    ticker_obj = None

    for symbol in _yahoo_symbol_candidates(ticker, exch_code):
        try:
            candidate = yf.Ticker(symbol)
            candidate_info = candidate.info or {}
            if _yfinance_has_data(candidate_info):
                info = candidate_info
                ticker_obj = candidate
                break
        except Exception:
            continue

    if not info or ticker_obj is None:
        return {}

    fund_name = info.get("longName") or info.get("shortName")
    sectors = _sector_allocation_from_funds_data(ticker_obj)
    top_holdings, top_weight = _top_holdings_from_funds_data(ticker_obj)
    holdings_count = _holdings_count_hint(fund_name)
    pe, pb = resolve_valuation_ratios(info, ticker_obj)

    try:
        history = ticker_obj.history(period="10y", auto_adjust=True)
        closes = history["Close"].dropna() if history is not None and not history.empty else None
    except Exception:
        closes = None

    history_metrics = build_history_metrics(closes, pe, pb) if closes is not None and not closes.empty else {}

    result: dict[str, Any] = {
        "fund_name": fund_name,
        "fund_type": "ETF" if info.get("quoteType") == "ETF" else info.get("quoteType"),
        "management_fee": _format_expense_ratio(info),
        "etf_size": info.get("totalAssets", 0) / 1_000_000 if info.get("totalAssets") else None,
        "total_fund_size": info.get("totalAssets", 0) / 1_000_000 if info.get("totalAssets") else None,
        "dividend_yield": _format_dividend_yield(info),
        "beta": info.get("beta"),
        "sector_allocation": sectors,
        "market_allocation": _market_allocation_for_us_etf(exch_code, sectors),
        "top_10_holdings": top_holdings,
        "top_10_weight": top_weight,
        "number_of_holdings": holdings_count,
    }
    result.update(history_metrics)

    return {k: v for k, v in result.items() if v is not None and v != "" and v != []}


RISK_PERIOD_FIELDS = {
    "performance",
    "price_earnings_ratio",
    "price_book_ratio",
    "volatility",
    "risk_metrics_by_period",
}


SOURCE_RANK = {"fmp": 1, "investpy": 2, "yfinance": 3}


def _merge_api_field(
    field_data: dict[str, FieldMeta],
    key: str,
    value: Any,
    *,
    source: str,
    as_of_date: str,
    confidence: str = "high",
) -> None:
    if value is None or value == "" or value == [] or value == {}:
        return

    existing = field_data.get(key)
    if existing and key not in RISK_PERIOD_FIELDS:
        return

    if existing and key in RISK_PERIOD_FIELDS:
        current = existing.get("value")
        existing_rank = SOURCE_RANK.get(existing.get("source", ""), 0)
        new_rank = SOURCE_RANK.get(source, 0)
        if isinstance(current, dict) and isinstance(value, dict):
            if new_rank < existing_rank:
                return
            if new_rank == existing_rank and len(value) <= len(current):
                return
        elif new_rank <= existing_rank:
            return

    field_data[key] = FieldMeta(
        value=value,
        source=source,
        as_of_date=as_of_date,
        confidence=confidence,
    )


def fetch_api_data(isin: str | None, identity: dict[str, Any]) -> dict[str, FieldMeta]:
    """Aggregate API provider data with field metadata."""
    field_data: dict[str, FieldMeta] = {}
    today = _today_iso()

    if isin or identity.get("ticker"):
        fmp = fetch_fmp_by_isin(
            isin or "",
            ticker=identity.get("ticker"),
            exch_code=identity.get("exch_code"),
        )
        for key, value in fmp.items():
            _merge_api_field(field_data, key, value, source="fmp", as_of_date=today)

    investpy_data = fetch_investpy_data(isin, identity)
    for key, value in investpy_data.items():
        _merge_api_field(field_data, key, value, source="investpy", as_of_date=today)

    ticker = identity.get("ticker")
    if ticker:
        yf_data = fetch_yfinance(ticker, identity.get("exch_code"))
        for key, value in yf_data.items():
            confidence = "medium" if key == "number_of_holdings" else "high"
            _merge_api_field(
                field_data,
                key,
                value,
                source="yfinance",
                as_of_date=today,
                confidence=confidence,
            )

    return field_data
