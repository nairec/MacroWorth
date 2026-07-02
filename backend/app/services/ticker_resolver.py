import re
from typing import Any

import httpx

from schemas.stock import StockIdentity

OPENFIGI_URL = "https://api.openfigi.com/v3/mapping"

YAHOO_EXCHANGE_SUFFIXES = {
    "L": "LN",
    "DE": "GR",
    "PA": "FP",
    "SW": "SW",
    "MI": "SQ",
    "ST": "SS",
    "CO": "CO",
    "AS": "NA",
    "IR": "IM",
}

TICKER_PATTERN = re.compile(r"^[A-Z0-9][A-Z0-9.\-]{0,14}$")


def normalize_ticker(raw: str) -> str:
    return raw.strip().upper()


def is_plausible_ticker(value: str) -> bool:
    normalized = normalize_ticker(value)
    return bool(normalized) and bool(TICKER_PATTERN.match(normalized))


def _query_openfigi(payload: list[dict[str, str]]) -> list[dict[str, Any]]:
    try:
        with httpx.Client(timeout=15.0) as client:
            response = client.post(
                OPENFIGI_URL,
                json=payload,
                headers={"Content-Type": "application/json"},
            )
            response.raise_for_status()
            return response.json()
    except Exception:
        return []


def _map_openfigi_result(entry: dict[str, Any]) -> StockIdentity:
    security_type = entry.get("securityType", "")
    market_sector = entry.get("marketSector", "")
    ticker = entry.get("ticker")
    exch_code = entry.get("exchCode")

    quote_type = "EQUITY"
    security_upper = security_type.upper()
    if security_upper in ("ETP", "ETF"):
        quote_type = "ETF"
    elif "open-end" in security_type.lower() or security_upper in ("OPEN-END FUND", "MUTUAL FUND"):
        quote_type = "MUTUALFUND"

    return StockIdentity(
        company_name=entry.get("name"),
        ticker=ticker,
        symbol=ticker,
        exch_code=exch_code,
        security_type=security_type,
        market_sector=market_sector,
        quote_type=quote_type,
        input_type="ticker",
    )


def _parse_yahoo_style_symbol(raw: str) -> tuple[str, str | None]:
    """Split SAP.DE into base ticker + OpenFIGI exch hint."""
    normalized = normalize_ticker(raw)
    if "." not in normalized:
        return normalized, None

    base, suffix = normalized.rsplit(".", 1)
    exch_code = YAHOO_EXCHANGE_SUFFIXES.get(suffix)
    return base, exch_code


def resolve_by_ticker(ticker: str, exch_code: str | None = None) -> StockIdentity:
    """Resolve stock identity from a ticker via OpenFIGI."""
    base, suffix_exch = _parse_yahoo_style_symbol(ticker)
    code = exch_code or suffix_exch or "US"

    results = _query_openfigi([{"idType": "TICKER", "idValue": base, "exchCode": code}])
    if results:
        first = results[0]
        if not first.get("error") and first.get("data"):
            identity = _map_openfigi_result(first["data"][0])
            if not identity.get("ticker"):
                identity["ticker"] = base
            if suffix_exch and not identity.get("symbol"):
                identity["symbol"] = normalize_ticker(ticker)
            return identity

    if code != "US":
        results = _query_openfigi([{"idType": "TICKER", "idValue": base, "exchCode": "US"}])
        if results:
            first = results[0]
            if not first.get("error") and first.get("data"):
                identity = _map_openfigi_result(first["data"][0])
                if not identity.get("ticker"):
                    identity["ticker"] = base
                return identity

    symbol = normalize_ticker(ticker)
    return StockIdentity(
        ticker=base,
        symbol=symbol,
        exch_code=code if code != "US" or "." not in symbol else "US",
        quote_type=None,
        input_type="ticker",
    )


def resolve_ticker(raw_input: str) -> StockIdentity:
    """Normalize ticker input and enrich identity via OpenFIGI when possible."""
    normalized = normalize_ticker(raw_input)
    if not normalized:
        return StockIdentity(input_type="ticker")

    if not is_plausible_ticker(normalized):
        return StockIdentity(ticker=normalized, symbol=normalized, input_type="ticker")

    return resolve_by_ticker(normalized)
