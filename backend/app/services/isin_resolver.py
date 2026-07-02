import re
from typing import Any

import httpx

from schemas.fund import FundIdentity

OPENFIGI_URL = "https://api.openfigi.com/v3/mapping"
ISIN_PATTERN = re.compile(r"^[A-Z]{2}[A-Z0-9]{9}[0-9]$")


def _char_to_digit(char: str) -> str:
    if char.isdigit():
        return char
    return str(ord(char.upper()) - 55)


def validate_isin_checksum(isin: str) -> bool:
    """Validate ISO 6166 ISIN checksum (Luhn mod 10)."""
    if not ISIN_PATTERN.match(isin):
        return False
    digits = "".join(_char_to_digit(c) for c in isin[:-1])
    total = 0
    reverse = digits[::-1]
    for i, d in enumerate(reverse):
        n = int(d)
        if i % 2 == 0:
            n *= 2
            if n > 9:
                n -= 9
        total += n
    check = (10 - (total % 10)) % 10
    return check == int(isin[-1])


def normalize_input(raw: str) -> str:
    return raw.strip().upper()


def is_valid_isin(value: str) -> bool:
    normalized = normalize_input(value)
    return bool(ISIN_PATTERN.match(normalized)) and validate_isin_checksum(normalized)


def _map_openfigi_result(entry: dict[str, Any], isin: str | None) -> FundIdentity:
    security_type = entry.get("securityType", "")
    market_sector = entry.get("marketSector", "")
    security_upper = security_type.upper()
    name_lower = (entry.get("name") or "").lower()

    if security_upper in ("ETP", "ETF") or "etf" in name_lower:
        fund_type = "ETF"
    elif "open-end" in security_type.lower() or security_upper in ("OPEN-END FUND", "MUTUAL FUND"):
        fund_type = "Mutual Fund"
    elif "fund" in security_type.lower() and "etf" not in name_lower:
        fund_type = "Mutual Fund"
    else:
        fund_type = "ETF"
    return FundIdentity(
        isin=isin,
        fund_name=entry.get("name"),
        ticker=entry.get("ticker"),
        exch_code=entry.get("exchCode"),
        security_type=security_type,
        market_sector=market_sector,
        fund_type=fund_type,
        input_type="isin" if isin else "name",
    )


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


def resolve_by_isin(isin: str) -> FundIdentity:
    """Resolve fund identity from a validated ISIN via OpenFIGI."""
    results = _query_openfigi([{"idType": "ID_ISIN", "idValue": isin}])
    if not results:
        return FundIdentity(isin=isin, input_type="isin")

    first = results[0]
    if first.get("error"):
        return FundIdentity(isin=isin, input_type="isin")

    data = first.get("data", [])
    if not data:
        return FundIdentity(isin=isin, input_type="isin")

    identity = _map_openfigi_result(data[0], isin)
    identity["input_type"] = "isin"
    return identity


def resolve_by_name(name: str) -> FundIdentity:
    """Search OpenFIGI by fund name; returns best match or name-only identity."""
    results = _query_openfigi([{"query": name}])
    if not results:
        return FundIdentity(fund_name=name, input_type="name")

    first = results[0]
    if first.get("error"):
        return FundIdentity(fund_name=name, input_type="name")

    data = first.get("data", [])
    if not data:
        return FundIdentity(fund_name=name, input_type="name")

    identity = _map_openfigi_result(data[0], None)
    identity["input_type"] = "name"
    if not identity.get("fund_name"):
        identity["fund_name"] = name
    return identity


def resolve_identity(raw_input: str) -> tuple[str | None, FundIdentity]:
    """
    Normalize input, validate ISIN if applicable, and resolve via OpenFIGI.
    Returns (isin_or_none, identity).
    """
    normalized = normalize_input(raw_input)
    if not normalized:
        return None, FundIdentity(input_type="name")

    if is_valid_isin(normalized):
        identity = resolve_by_isin(normalized)
        return normalized, identity

    identity = resolve_by_name(raw_input.strip())
    isin = identity.get("isin")
    if isin and is_valid_isin(isin):
        return isin, identity
    return None, identity
