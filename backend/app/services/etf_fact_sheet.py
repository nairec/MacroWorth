import json
from typing import Any

from schemas.fund import FieldMeta


def _period_dict(value: Any) -> dict[str, Any] | None:
    if isinstance(value, dict):
        return value
    return None


def _scalar_or_period_scalar(value: Any) -> Any:
    if isinstance(value, dict):
        return value.get("1_year") or next(iter(value.values()), None)
    return value


def build_etf_fact_sheet(
    api_fields: dict[str, FieldMeta],
    identity: dict[str, Any],
    isin: str | None,
) -> dict[str, Any]:
    """
    Build the deterministic fact-sheet JSON from API ticker data only.
    The LLM receives this structure to write the narrative report — never raw PDFs or web pages.
    """
    flat = {key: meta["value"] for key, meta in api_fields.items() if meta.get("value") is not None}

    if isin and not flat.get("isin"):
        flat["isin"] = isin
    if identity.get("fund_name") and not flat.get("fund_name"):
        flat["fund_name"] = identity["fund_name"]
    if identity.get("ticker") and not flat.get("ticker"):
        flat["ticker"] = identity["ticker"]
    if identity.get("exch_code") and not flat.get("exchange"):
        flat["exchange"] = identity["exch_code"]

    return {
        "basics": {
            "fund_name": flat.get("fund_name"),
            "isin": flat.get("isin"),
            "ticker": flat.get("ticker"),
            "exchange": flat.get("exchange"),
            "fund_type": flat.get("fund_type", "ETF"),
            "management_fee": flat.get("management_fee"),
            "inception_date": flat.get("inception_date"),
            "income_distribution": flat.get("income_distribution"),
            "etf_size_millions": flat.get("etf_size"),
            "total_fund_size_millions": flat.get("total_fund_size"),
            "dividend_yield": flat.get("dividend_yield"),
        },
        "portfolio": {
            "number_of_holdings": flat.get("number_of_holdings"),
            "top_10_holdings": flat.get("top_10_holdings") or [],
            "top_10_weight": flat.get("top_10_weight"),
        },
        "allocations": {
            "sector_allocation": flat.get("sector_allocation") or [],
            "market_allocation": flat.get("market_allocation") or [],
        },
        "risk": {
            "beta": flat.get("beta"),
            "price_earnings_ratio": flat.get("price_earnings_ratio"),
            "price_book_ratio": flat.get("price_book_ratio"),
            "dividend_yield": flat.get("dividend_yield"),
            "volatility": flat.get("volatility"),
            "risk_metrics_by_period": flat.get("risk_metrics_by_period") or {},
            "sharpe_ratio": flat.get("sharpe_ratio"),
            "tracking_error": flat.get("tracking_error"),
            "risk_rating": flat.get("risk_rating"),
            "rating": flat.get("rating"),
        },
        "performance": flat.get("performance") or {},
    }


def fact_sheet_to_structured_data(fact_sheet: dict[str, Any]) -> dict[str, Any]:
    """Flatten the sectioned fact sheet back to the API `structured_data` shape."""
    basics = fact_sheet.get("basics", {})
    portfolio = fact_sheet.get("portfolio", {})
    allocations = fact_sheet.get("allocations", {})
    risk = fact_sheet.get("risk", {})

    return {
        "fund_name": basics.get("fund_name"),
        "isin": basics.get("isin"),
        "ticker": basics.get("ticker"),
        "exchange": basics.get("exchange"),
        "fund_type": basics.get("fund_type"),
        "management_fee": basics.get("management_fee"),
        "inception_date": basics.get("inception_date"),
        "income_distribution": basics.get("income_distribution"),
        "etf_size": basics.get("etf_size_millions"),
        "total_fund_size": basics.get("total_fund_size_millions"),
        "dividend_yield": basics.get("dividend_yield"),
        "number_of_holdings": portfolio.get("number_of_holdings"),
        "top_10_holdings": portfolio.get("top_10_holdings"),
        "top_10_weight": portfolio.get("top_10_weight"),
        "sector_allocation": allocations.get("sector_allocation"),
        "market_allocation": allocations.get("market_allocation"),
        "performance": fact_sheet.get("performance"),
        "price_earnings_ratio": _scalar_or_period_scalar(risk.get("price_earnings_ratio")),
        "price_book_ratio": _scalar_or_period_scalar(risk.get("price_book_ratio")),
        "beta": risk.get("beta"),
        "volatility": _scalar_or_period_scalar(risk.get("volatility")),
        "risk_metrics_by_period": risk.get("risk_metrics_by_period"),
        "price_earnings_ratio_by_period": _period_dict(risk.get("price_earnings_ratio")),
        "price_book_ratio_by_period": _period_dict(risk.get("price_book_ratio")),
        "volatility_by_period": _period_dict(risk.get("volatility")),
        "sharpe_ratio": risk.get("sharpe_ratio"),
        "tracking_error": risk.get("tracking_error"),
        "risk_rating": risk.get("risk_rating"),
        "rating": risk.get("rating"),
    }


def fact_sheet_json(fact_sheet: dict[str, Any]) -> str:
    """Serialise the fact sheet for the report-writing agent."""
    return json.dumps(fact_sheet, indent=2, ensure_ascii=False, default=str)
