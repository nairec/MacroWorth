from typing import Any, Literal, TypedDict

AssetType = Literal["stock", "fund"]


class ComparisonElement(TypedDict, total=False):
    input: str
    label: str
    ticker: str | None
    isin: str | None
    structured_data: dict[str, Any]


class ComparisonState(TypedDict, total=False):
    inputs: list[str]
    asset_type: AssetType
    identities: list[dict[str, Any]]
    isins: list[str | None]
    api_data_list: list[dict[str, Any]]
    price_histories: list[dict[str, Any]]
    fact_sheets: list[dict[str, Any]]
    elements: list[ComparisonElement]
    charts: dict[str, Any]
    errors: list[str]
    from_cache: bool
