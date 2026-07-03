from typing import Any


def build_fund_api_response(
    *,
    status: bool,
    structured_data: dict[str, Any] | None = None,
    field_metadata: dict[str, Any] | None = None,
    validation_errors: list[str] | None = None,
    sources: list[str] | None = None,
    final_report: str = "",
    from_cache: bool = False,
    charts: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Return a stable API shape — every list field is always present."""
    return {
        "status": status,
        "structured_data": structured_data or {},
        "field_metadata": field_metadata or {},
        "charts": charts or {},
        "validation_errors": validation_errors or [],
        "final_report": final_report,
        "sources": sources or [],
        "from_cache": from_cache,
    }


def build_stock_api_response(
    *,
    status: bool,
    structured_data: dict[str, Any] | None = None,
    field_metadata: dict[str, Any] | None = None,
    validation_errors: list[str] | None = None,
    sources: list[str] | None = None,
    final_report: str = "",
    from_cache: bool = False,
    charts: dict[str, Any] | None = None,
    market_research: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Same response envelope as fund analysis — stock-specific structured_data."""
    response = build_fund_api_response(
        status=status,
        structured_data=structured_data,
        field_metadata=field_metadata,
        validation_errors=validation_errors,
        sources=sources,
        final_report=final_report,
        from_cache=from_cache,
        charts=charts,
    )
    response["market_research"] = market_research or {}
    return response


def build_comparison_api_response(
    *,
    status: bool,
    asset_type: str,
    elements: list[dict[str, Any]] | None = None,
    charts: dict[str, Any] | None = None,
    validation_errors: list[str] | None = None,
    from_cache: bool = False,
) -> dict[str, Any]:
    return {
        "status": status,
        "asset_type": asset_type,
        "elements": elements or [],
        "charts": charts or {},
        "validation_errors": validation_errors or [],
        "from_cache": from_cache,
    }
