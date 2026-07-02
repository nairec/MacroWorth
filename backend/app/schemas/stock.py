from typing import Any, Literal, TypedDict

STOCK_CRITICAL_FIELDS = [
    "company_name",
    "ticker",
    "sector",
    "market_cap_millions",
    "price_earnings_ratio",
    "performance",
]

Confidence = Literal["high", "medium", "low"]


class StockFieldMeta(TypedDict, total=False):
    value: Any
    source: str
    as_of_date: str | None
    confidence: Confidence


class StockIdentity(TypedDict, total=False):
    company_name: str | None
    ticker: str | None
    symbol: str | None
    exch_code: str | None
    security_type: str | None
    market_sector: str | None
    quote_type: str | None
    input_type: Literal["ticker"]


class StockResearchState(TypedDict, total=False):
    input: str
    identity: StockIdentity
    api_data: dict[str, Any]
    fact_sheet: dict[str, Any]
    merged_data: dict[str, Any]
    missing_fields: list[str]
    field_metadata: dict[str, StockFieldMeta]
    final_report: str
    sources: list[str]
    errors: list[str]
    phase: Literal["stock", "blocked"]
    from_cache: bool
    charts: dict[str, Any]
    market_research: dict[str, Any]
