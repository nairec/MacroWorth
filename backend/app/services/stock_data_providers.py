from typing import Any

from schemas.stock import StockFieldMeta
from services.fund_data_providers import (
    _format_dividend_yield,
    _format_percent_value,
    _fmp_get,
    _today_iso,
    _yahoo_symbol_candidates,
    _yfinance_has_data,
)
from services.price_history import build_price_history_payload, fetch_price_history
from services.risk_metrics import build_history_metrics, flatten_risk_fields, resolve_valuation_ratios

SOURCE_RANK = {"fmp": 1, "yfinance": 2}

RISK_PERIOD_FIELDS = {
    "performance",
    "price_earnings_ratio",
    "price_book_ratio",
    "volatility",
    "risk_metrics_by_period",
}


def _merge_api_field(
    field_data: dict[str, StockFieldMeta],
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

    field_data[key] = StockFieldMeta(
        value=value,
        source=source,
        as_of_date=as_of_date,
        confidence=confidence,  # type: ignore[typeddict-item]
    )


def _millions(raw: float | None) -> float | None:
    if raw is None:
        return None
    try:
        return round(float(raw) / 1_000_000, 2)
    except (TypeError, ValueError):
        return None


def _safe_float(value: Any) -> float | None:
    if value is None:
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def fetch_fmp_stock(symbol: str) -> dict[str, Any]:
    """Fetch equity data from FMP stable API."""
    profile_rows = _fmp_get("profile", {"symbol": symbol})
    if not profile_rows or not isinstance(profile_rows, list):
        return {}

    info = profile_rows[0]
    if info.get("isEtf"):
        return {"quote_type": "ETF"}

    mkt_cap = _safe_float(info.get("mktCap") or info.get("marketCap"))
    result: dict[str, Any] = {
        "company_name": info.get("companyName"),
        "ticker": info.get("symbol") or symbol,
        "symbol": info.get("symbol") or symbol,
        "sector": info.get("sector"),
        "industry": info.get("industry"),
        "country": info.get("country"),
        "currency": info.get("currency"),
        "website": info.get("website"),
        "beta": info.get("beta"),
        "quote_type": "EQUITY",
        "market_cap_millions": _millions(mkt_cap) if mkt_cap else None,
    }

    metrics_rows = _fmp_get("key-metrics-ttm", {"symbol": symbol})
    if metrics_rows and isinstance(metrics_rows, list) and metrics_rows:
        metrics = metrics_rows[0]
        pe = _safe_float(metrics.get("peRatioTTM") or metrics.get("peRatio"))
        pb = _safe_float(metrics.get("pbRatioTTM") or metrics.get("priceToBookRatioTTM"))
        if pe is not None:
            result["price_earnings_ratio"] = round(pe, 2)
        if pb is not None:
            result["price_book_ratio"] = round(pb, 2)
        ps = _safe_float(metrics.get("priceToSalesRatioTTM"))
        if ps is not None:
            result["price_to_sales"] = round(ps, 2)
        revenue = _safe_float(metrics.get("revenuePerShareTTM"))
        shares = _safe_float(info.get("sharesOutstanding"))
        if revenue is not None and shares is not None:
            result["revenue_millions"] = round(revenue * shares / 1_000_000, 2)
        net_income = _safe_float(metrics.get("netIncomePerShareTTM"))
        if net_income is not None and shares is not None:
            result["net_income_millions"] = round(net_income * shares / 1_000_000, 2)

    ratios_rows = _fmp_get("ratios-ttm", {"symbol": symbol})
    if ratios_rows and isinstance(ratios_rows, list) and ratios_rows:
        ratios = ratios_rows[0]
        gross = _safe_float(ratios.get("grossProfitMarginTTM"))
        operating = _safe_float(ratios.get("operatingProfitMarginTTM"))
        net = _safe_float(ratios.get("netProfitMarginTTM"))
        if gross is not None:
            result["gross_margin"] = _format_percent_value(gross, already_percent=gross > 1)
        if operating is not None:
            result["operating_margin"] = _format_percent_value(operating, already_percent=operating > 1)
        if net is not None:
            result["profit_margin"] = _format_percent_value(net, already_percent=net > 1)

    return {k: v for k, v in result.items() if v is not None and v != "" and v != []}


def fetch_yfinance_stock(ticker: str, exch_code: str | None = None) -> dict[str, Any]:
    """Fetch structured equity data via yfinance."""
    try:
        import yfinance as yf
    except ImportError:
        return {}

    info: dict[str, Any] = {}
    ticker_obj = None
    resolved_symbol = ticker

    for symbol in _yahoo_symbol_candidates(ticker, exch_code):
        try:
            candidate = yf.Ticker(symbol)
            candidate_info = candidate.info or {}
            if _yfinance_has_data(candidate_info):
                info = candidate_info
                ticker_obj = candidate
                resolved_symbol = symbol
                break
        except Exception:
            continue

    if not info or ticker_obj is None:
        return {}

    quote_type = (info.get("quoteType") or "EQUITY").upper()
    if quote_type in ("ETF", "MUTUALFUND"):
        return {"quote_type": quote_type, "ticker": resolved_symbol}

    pe, pb = resolve_valuation_ratios(info, ticker_obj)
    forward_pe = _safe_float(info.get("forwardPE"))

    try:
        history = ticker_obj.history(period="max", auto_adjust=True)
        closes = history["Close"].dropna() if history is not None and not history.empty else None
    except Exception:
        closes = None

    history_metrics = (
        build_history_metrics(closes, pe, pb) if closes is not None and not closes.empty else {}
    )
    history_metrics = flatten_risk_fields(history_metrics)

    market_cap = _safe_float(info.get("marketCap"))
    revenue = _safe_float(info.get("totalRevenue"))
    net_income = _safe_float(info.get("netIncomeToCommon") or info.get("netIncome"))
    fcf = _safe_float(info.get("freeCashflow"))

    result: dict[str, Any] = {
        "company_name": info.get("longName") or info.get("shortName"),
        "ticker": info.get("symbol") or ticker,
        "symbol": resolved_symbol,
        "sector": info.get("sector"),
        "industry": info.get("industry"),
        "country": info.get("country"),
        "currency": info.get("currency"),
        "website": info.get("website"),
        "quote_type": quote_type,
        "market_cap_millions": _millions(market_cap),
        "price_earnings_ratio": pe,
        "forward_pe": round(forward_pe, 2) if forward_pe is not None else None,
        "price_book_ratio": pb,
        "price_to_sales": round(_safe_float(info.get("priceToSalesTrailing12Months")), 2)
        if info.get("priceToSalesTrailing12Months") is not None
        else None,
        "dividend_yield": _format_dividend_yield(info),
        "beta": info.get("beta"),
        "fifty_two_week_high": info.get("fiftyTwoWeekHigh"),
        "fifty_two_week_low": info.get("fiftyTwoWeekLow"),
        "revenue_millions": _millions(revenue),
        "net_income_millions": _millions(net_income),
        "free_cash_flow_millions": _millions(fcf),
        "eps": _safe_float(info.get("trailingEps") or info.get("epsTrailingTwelveMonths")),
    }

    gross = _safe_float(info.get("grossMargins"))
    operating = _safe_float(info.get("operatingMargins"))
    profit = _safe_float(info.get("profitMargins"))
    if gross is not None:
        result["gross_margin"] = _format_percent_value(gross, already_percent=False)
    if operating is not None:
        result["operating_margin"] = _format_percent_value(operating, already_percent=False)
    if profit is not None:
        result["profit_margin"] = _format_percent_value(profit, already_percent=False)

    price_history = build_price_history_payload(
        closes,
        currency=info.get("currency"),
        symbol=resolved_symbol,
    )
    if price_history:
        result["price_history"] = price_history

    result.update(history_metrics)
    return {k: v for k, v in result.items() if v is not None and v != "" and v != []}


def _resolve_fmp_symbol(ticker: str, exch_code: str | None = None) -> str | None:
    for symbol in _yahoo_symbol_candidates(ticker, exch_code):
        profile = _fmp_get("profile", {"symbol": symbol})
        if profile and isinstance(profile, list) and profile[0].get("companyName"):
            if not profile[0].get("isEtf"):
                return symbol

    search = _fmp_get("search-symbol", {"query": ticker})
    if search and isinstance(search, list):
        for hit in search:
            symbol = hit.get("symbol")
            if symbol:
                return symbol
    return ticker or None


def fetch_stock_api_data(identity: dict[str, Any]) -> tuple[dict[str, StockFieldMeta], dict[str, Any]]:
    """Aggregate stock provider data with field metadata and chart payloads."""
    field_data: dict[str, StockFieldMeta] = {}
    charts: dict[str, Any] = {}
    today = _today_iso()

    ticker = identity.get("ticker") or identity.get("symbol")
    exch_code = identity.get("exch_code")
    symbol = identity.get("symbol") or ticker

    if ticker:
        fmp_symbol = _resolve_fmp_symbol(ticker, exch_code)
        if fmp_symbol:
            fmp = fetch_fmp_stock(fmp_symbol)
            for key, value in fmp.items():
                _merge_api_field(field_data, key, value, source="fmp", as_of_date=today)

    if ticker:
        yf_data = fetch_yfinance_stock(symbol or ticker, exch_code)
        price_history = yf_data.pop("price_history", None)
        for key, value in yf_data.items():
            confidence = "medium" if key == "sector" else "high"
            _merge_api_field(
                field_data,
                key,
                value,
                source="yfinance",
                as_of_date=today,
                confidence=confidence,
            )
        if price_history:
            charts["price_history"] = price_history
        elif not charts.get("price_history"):
            charts.update(fetch_price_history(symbol or ticker, exch_code))

    return field_data, charts
