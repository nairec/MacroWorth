import json
from typing import Any

from schemas.stock import StockFieldMeta


def _period_dict(value: Any) -> dict[str, Any] | None:
    if isinstance(value, dict):
        return value
    return None


def _scalar_or_period_scalar(value: Any) -> Any:
    if isinstance(value, dict):
        return value.get("1_year") or next(iter(value.values()), None)
    return value


def build_stock_fact_sheet(
    api_fields: dict[str, StockFieldMeta],
    identity: dict[str, Any],
) -> dict[str, Any]:
    """Build deterministic stock fact-sheet JSON from API ticker data."""
    flat = {key: meta["value"] for key, meta in api_fields.items() if meta.get("value") is not None}

    if identity.get("company_name") and not flat.get("company_name"):
        flat["company_name"] = identity["company_name"]
    if identity.get("ticker") and not flat.get("ticker"):
        flat["ticker"] = identity["ticker"]
    if identity.get("symbol") and not flat.get("symbol"):
        flat["symbol"] = identity["symbol"]
    if identity.get("exch_code") and not flat.get("exchange"):
        flat["exchange"] = identity["exch_code"]

    return {
        "profile": {
            "company_name": flat.get("company_name"),
            "ticker": flat.get("ticker"),
            "symbol": flat.get("symbol") or flat.get("ticker"),
            "exchange": flat.get("exchange"),
            "sector": flat.get("sector"),
            "industry": flat.get("industry"),
            "country": flat.get("country"),
            "currency": flat.get("currency"),
            "website": flat.get("website"),
        },
        "valuation": {
            "market_cap_millions": flat.get("market_cap_millions"),
            "price_earnings_ratio": flat.get("price_earnings_ratio"),
            "forward_pe": flat.get("forward_pe"),
            "price_book_ratio": flat.get("price_book_ratio"),
            "price_to_sales": flat.get("price_to_sales"),
            "dividend_yield": flat.get("dividend_yield"),
            "beta": flat.get("beta"),
            "fifty_two_week_high": flat.get("fifty_two_week_high"),
            "fifty_two_week_low": flat.get("fifty_two_week_low"),
        },
        "fundamentals": {
            "revenue_millions": flat.get("revenue_millions"),
            "net_income_millions": flat.get("net_income_millions"),
            "gross_margin": flat.get("gross_margin"),
            "operating_margin": flat.get("operating_margin"),
            "profit_margin": flat.get("profit_margin"),
            "eps": flat.get("eps"),
            "free_cash_flow_millions": flat.get("free_cash_flow_millions"),
        },
        "risk": {
            "beta": flat.get("beta"),
            "price_earnings_ratio": flat.get("price_earnings_ratio"),
            "price_book_ratio": flat.get("price_book_ratio"),
            "volatility": flat.get("volatility"),
            "risk_metrics_by_period": flat.get("risk_metrics_by_period") or {},
        },
        "performance": flat.get("performance") or {},
    }


def fact_sheet_to_structured_data(fact_sheet: dict[str, Any]) -> dict[str, Any]:
    """Flatten the sectioned fact sheet for the API `structured_data` shape."""
    profile = fact_sheet.get("profile", {})
    valuation = fact_sheet.get("valuation", {})
    fundamentals = fact_sheet.get("fundamentals", {})
    risk = fact_sheet.get("risk", {})

    return {
        "company_name": profile.get("company_name"),
        "ticker": profile.get("ticker"),
        "symbol": profile.get("symbol"),
        "exchange": profile.get("exchange"),
        "sector": profile.get("sector"),
        "industry": profile.get("industry"),
        "country": profile.get("country"),
        "currency": profile.get("currency"),
        "website": profile.get("website"),
        "market_cap_millions": valuation.get("market_cap_millions"),
        "price_earnings_ratio": _scalar_or_period_scalar(valuation.get("price_earnings_ratio")),
        "forward_pe": valuation.get("forward_pe"),
        "price_book_ratio": _scalar_or_period_scalar(valuation.get("price_book_ratio")),
        "price_to_sales": valuation.get("price_to_sales"),
        "dividend_yield": valuation.get("dividend_yield"),
        "beta": valuation.get("beta") or risk.get("beta"),
        "fifty_two_week_high": valuation.get("fifty_two_week_high"),
        "fifty_two_week_low": valuation.get("fifty_two_week_low"),
        "revenue_millions": fundamentals.get("revenue_millions"),
        "net_income_millions": fundamentals.get("net_income_millions"),
        "gross_margin": fundamentals.get("gross_margin"),
        "operating_margin": fundamentals.get("operating_margin"),
        "profit_margin": fundamentals.get("profit_margin"),
        "eps": fundamentals.get("eps"),
        "free_cash_flow_millions": fundamentals.get("free_cash_flow_millions"),
        "performance": fact_sheet.get("performance"),
        "volatility": _scalar_or_period_scalar(risk.get("volatility")),
        "risk_metrics_by_period": risk.get("risk_metrics_by_period"),
        "price_earnings_ratio_by_period": _period_dict(risk.get("price_earnings_ratio")),
        "price_book_ratio_by_period": _period_dict(risk.get("price_book_ratio")),
        "volatility_by_period": _period_dict(risk.get("volatility")),
    }


def fact_sheet_json(fact_sheet: dict[str, Any]) -> str:
    return json.dumps(fact_sheet, indent=2, ensure_ascii=False, default=str)
