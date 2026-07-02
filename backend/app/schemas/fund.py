from typing import Any, Literal, TypedDict

CRITICAL_FIELDS = [
    "fund_name",
    "isin",
    "sector_allocation",
    "market_allocation",
    "performance",
    "management_fee",
    "number_of_holdings",
]

Confidence = Literal["high", "medium", "low"]


class FieldMeta(TypedDict, total=False):
    value: Any
    source: str
    as_of_date: str | None
    confidence: Confidence


class ScrapedSource(TypedDict, total=False):
    url: str
    source_name: str
    raw_text: str
    as_of_date: str | None
    fields: dict[str, Any]
    confidence: Confidence
    rejected: bool
    rejection_reason: str | None


class FundIdentity(TypedDict, total=False):
    isin: str | None
    fund_name: str | None
    ticker: str | None
    exch_code: str | None
    security_type: str | None
    market_sector: str | None
    fund_type: str | None
    input_type: Literal["isin", "name"]


class FundResearchState(TypedDict, total=False):
    input: str
    isin: str | None
    identity: FundIdentity
    api_data: dict[str, Any]
    fact_sheet: dict[str, Any]
    merged_data: dict[str, Any]
    missing_fields: list[str]
    field_metadata: dict[str, FieldMeta]
    final_report: str
    sources: list[str]
    errors: list[str]
    phase: Literal["etf", "phase2"]
    from_cache: bool
