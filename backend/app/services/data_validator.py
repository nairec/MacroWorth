import re
from datetime import date, datetime, timedelta
from typing import Any

from schemas.fund import Confidence, ScrapedSource

MAX_AGE_MONTHS = 12
ALLOCATION_TOLERANCE = 10  # sum should be 90-110%

DATE_PATTERNS = [
    re.compile(r"(?:as of|updated|date|factsheet)[:\s]+(\d{1,2}[./-]\d{1,2}[./-]\d{2,4})", re.I),
    re.compile(r"(?:as of|updated|date|factsheet)[:\s]+(\d{4}[./-]\d{1,2}[./-]\d{1,2})", re.I),
    re.compile(r"(?:as of|updated|date|factsheet)[:\s]+(\w+ \d{1,2},?\s+\d{4})", re.I),
    re.compile(r"(\d{1,2}\s+\w+\s+\d{4})"),
    re.compile(r"(\d{4}-\d{2}-\d{2})"),
]


def _parse_date_str(text: str) -> date | None:
    text = text.strip()
    for fmt in ("%d/%m/%Y", "%m/%d/%Y", "%Y-%m-%d", "%d.%m.%Y", "%Y/%m/%d", "%d %B %Y", "%B %d, %Y", "%d %b %Y"):
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    return None


def extract_as_of_date(text: str) -> date | None:
    """Extract the most recent plausible 'as of' date from page text."""
    found: list[date] = []
    for pattern in DATE_PATTERNS:
        for match in pattern.finditer(text):
            parsed = _parse_date_str(match.group(1))
            if parsed and parsed.year >= 2015:
                found.append(parsed)
    if not found:
        return None
    return max(found)


def is_date_fresh(as_of: date | None, max_months: int = MAX_AGE_MONTHS) -> bool:
    if as_of is None:
        return False
    cutoff = date.today() - timedelta(days=max_months * 30)
    return as_of >= cutoff


def content_contains_isin(text: str, isin: str) -> bool:
    return isin.upper() in text.upper()


def allocation_sum(allocations: list[dict[str, Any]] | None, key: str = "weight") -> float:
    if not allocations:
        return 0.0
    total = 0.0
    for item in allocations:
        try:
            total += float(item.get(key, 0))
        except (TypeError, ValueError):
            continue
    return total


def allocations_valid(allocations: list[dict[str, Any]] | None) -> bool:
    if not allocations:
        return False
    total = allocation_sum(allocations)
    return 90 <= total <= 110 or (len(allocations) == 1 and total > 0)


def validate_scraped_source(
    source: ScrapedSource,
    expected_isin: str | None,
    *,
    require_fresh: bool = True,
) -> ScrapedSource:
    """Validate a scraped source; mark rejected if stale or ISIN mismatch."""
    text = source.get("raw_text", "")
    as_of = source.get("as_of_date")
    if isinstance(as_of, str):
        parsed = _parse_date_str(as_of)
    else:
        parsed = extract_as_of_date(text)

    if parsed:
        source["as_of_date"] = parsed.isoformat()

    if expected_isin and text and not content_contains_isin(text, expected_isin):
        # Allow pages that reference ISIN in URL only (e.g. JustETF profile URL)
        if expected_isin not in source.get("url", "").upper():
            source["rejected"] = True
            source["rejection_reason"] = "ISIN mismatch in page content"
            source["confidence"] = "low"
            return source

    if require_fresh and parsed and not is_date_fresh(parsed):
        source["rejected"] = True
        source["rejection_reason"] = f"Data older than {MAX_AGE_MONTHS} months ({parsed.isoformat()})"
        source["confidence"] = "low"
        return source

    if not parsed:
        source["confidence"] = "medium"
    else:
        source["confidence"] = "high"

    source["rejected"] = False
    source["rejection_reason"] = None
    return source


def _parse_performance_percent(value: str | None) -> float | None:
    if not value:
        return None
    try:
        return float(str(value).replace("%", "").replace("+", "").strip())
    except ValueError:
        return None


def performance_is_plausible(performance: dict[str, Any]) -> bool:
    """Reject scraped/LLM performance that is clearly inconsistent."""
    if not isinstance(performance, dict):
        return False

    one_year = _parse_performance_percent(performance.get("1_year"))
    ten_year = _parse_performance_percent(performance.get("10_year"))
    five_year = _parse_performance_percent(performance.get("5_year"))

    if ten_year is not None and ten_year < -10 and one_year is not None and one_year > 0:
        return False
    if five_year is not None and ten_year is not None and five_year < -15 and ten_year < -15:
        return False

    return any(performance.get(k) for k in ("1_year", "1_month", "3_month", "5_year", "10_year"))


def validate_field_data(
    field: str,
    value: Any,
    expected_isin: str | None = None,
) -> tuple[bool, Confidence, str | None]:
    """Validate a single merged field value."""
    if value is None or value == "" or value == [] or value == {}:
        return False, "low", "empty"

    if field in ("sector_allocation", "market_allocation"):
        if not allocations_valid(value):
            return False, "low", "allocation weights do not sum to ~100%"
        return True, "high", None

    if field == "performance":
        if not performance_is_plausible(value):
            return False, "low", "implausible performance values"
        return True, "high", None

    if field == "isin" and expected_isin:
        if str(value).upper() != expected_isin.upper():
            return False, "low", "ISIN mismatch"
        return True, "high", None

    return True, "medium", None


def get_missing_critical_fields(data: dict[str, Any]) -> list[str]:
    from schemas.fund import CRITICAL_FIELDS

    missing = []
    for field in CRITICAL_FIELDS:
        val = data.get(field)
        if val is None or val == "" or val == [] or val == {}:
            missing.append(field)
    return missing
