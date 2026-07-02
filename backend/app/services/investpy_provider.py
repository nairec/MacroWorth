"""
Investing.com ETF data provider.

investpy's live scraping endpoints return 403 from Investing.com, but its bundled
ETF catalog still resolves ticker → fund name. Live holdings, sectors and regions
are fetched via investgo (same Investing.com APIs, actively maintained).
"""

from __future__ import annotations

import logging
import re
from datetime import date, datetime, timedelta
from typing import Any

import investpy
from investgo import get_holdings, get_historical_prices, get_info, get_pair_id

from services.risk_metrics import build_history_metrics
from services.risk_metrics import _safe_float as risk_safe_float

logger = logging.getLogger(__name__)

EXCH_TO_INVESTPY_COUNTRIES: dict[str, list[str]] = {
    "US": ["united states"],
    "UW": ["united states"],
    "UN": ["united states"],
    "UA": ["united states"],
    "LN": ["united kingdom"],
    "L": ["united kingdom"],
    "NA": ["united kingdom", "germany", "spain", "italy", "france", "netherlands"],
    "GR": ["germany"],
    "GY": ["germany"],
    "FP": ["france"],
    "PA": ["france"],
    "SW": ["switzerland"],
    "IM": ["ireland"],
    "ID": ["ireland"],
}

SECTOR_BLOCKLIST = {
    "cash & equivalents",
    "other",
    "no information",
}

SECTOR_HINTS = (
    "technology",
    "financial",
    "health",
    "industrial",
    "consumer",
    "energy",
    "material",
    "utilit",
    "communication",
    "real estate",
    "staples",
    "discretionary",
)


def _is_equity_sector(label: str) -> bool:
    lower = label.lower().strip()
    if lower in SECTOR_BLOCKLIST:
        return False
    return any(hint in lower for hint in SECTOR_HINTS)


SECTOR_RENAMES = {
    "Financial Services": "Financials",
    "Consumer Cyclical": "Consumer Discretionary",
    "Consumer Defensive": "Consumer Staples",
    "Basic Materials": "Materials",
}


def _parse_percent_string(value: str | None) -> str | None:
    if not value:
        return None
    text = str(value).strip()
    if not text or text.upper() in {"N/A", "NAN", "NONE"}:
        return None
    if text.endswith("%"):
        return text
    try:
        return f"{float(text.replace(',', '.')):.2f}%"
    except ValueError:
        return None


def _parse_market_cap_to_millions(value: str | None) -> float | None:
    if not value:
        return None
    text = str(value).strip().upper().replace(",", "")
    multiplier = 1.0
    if text.endswith("T"):
        multiplier = 1_000_000.0
        text = text[:-1]
    elif text.endswith("B"):
        multiplier = 1_000.0
        text = text[:-1]
    elif text.endswith("M"):
        text = text[:-1]
    try:
        return float(text) * multiplier
    except ValueError:
        return None


def _countries_for_exchange(exch_code: str | None) -> list[str]:
    code = (exch_code or "US").upper()
    if code in EXCH_TO_INVESTPY_COUNTRIES:
        return EXCH_TO_INVESTPY_COUNTRIES[code]
    return EXCH_TO_INVESTPY_COUNTRIES.get("NA", ["united states", "united kingdom", "germany"])


def _lookup_investpy_etf(ticker: str | None, fund_name: str | None, exch_code: str | None) -> tuple[str | None, str | None]:
    """Resolve investpy ETF name + country from the static catalog."""
    if not ticker and not fund_name:
        return None, None

    for country in _countries_for_exchange(exch_code):
        try:
            catalog = investpy.get_etfs(country=country)
        except Exception:
            continue
        if catalog is None or catalog.empty:
            continue

        if ticker and "symbol" in catalog.columns:
            match = catalog[catalog["symbol"].str.upper() == ticker.upper()]
            if not match.empty:
                row = match.iloc[0]
                return str(row["name"]), country

        if fund_name and "name" in catalog.columns:
            tokens = [t for t in re.split(r"\W+", fund_name.lower()) if len(t) > 3]
            if tokens:
                pattern = "|".join(re.escape(token) for token in tokens[:4])
                match = catalog[catalog["name"].str.contains(pattern, case=False, na=False, regex=True)]
                if not match.empty:
                    row = match.iloc[0]
                    return str(row["name"]), country

    return None, None


def _resolve_pair_id(
    isin: str | None,
    ticker: str | None,
    fund_name: str | None,
    exch_code: str | None,
) -> str | None:
    for query in (isin, ticker, fund_name):
        if not query:
            continue
        try:
            pair_ids = get_pair_id(str(query))
            if pair_ids:
                return str(pair_ids[0])
        except Exception:
            logger.debug("investgo pair lookup failed for %s", query, exc_info=True)

    catalog_name, _country = _lookup_investpy_etf(ticker, fund_name, exch_code)
    if catalog_name:
        try:
            pair_ids = get_pair_id(catalog_name)
            if pair_ids:
                return str(pair_ids[0])
        except Exception:
            logger.debug("investgo pair lookup failed for catalog name %s", catalog_name, exc_info=True)

    return None


def _history_metrics_from_investgo(pair_id: str, pe: float | None, pb: float | None) -> dict[str, Any]:
    end = datetime.now().strftime("%d%m%Y")
    start = (datetime.now() - timedelta(days=365 * 10 + 30)).strftime("%d%m%Y")
    try:
        history = get_historical_prices(pair_id, start, end)
    except Exception:
        return {}

    if history is None or history.empty or "price" not in history.columns:
        return {}

    closes = history["price"].dropna()
    return build_history_metrics(closes, pe, pb)


def _dataframe_to_sectors(sector_df: Any) -> list[dict[str, Any]] | None:
    if sector_df is None or getattr(sector_df, "empty", True):
        return None
    sectors: list[dict[str, Any]] = []
    for _, row in sector_df.iterrows():
        label = str(row.get("fieldname") or row.get("fldname") or "").strip()
        weight = row.get("val")
        if not label or weight is None or not _is_equity_sector(label):
            continue
        try:
            value = round(float(weight), 2)
        except (TypeError, ValueError):
            continue
        if value <= 0:
            continue
        sectors.append({"sector": SECTOR_RENAMES.get(label, label), "weight": value})
    return sectors or None


def _dataframe_to_regions(region_df: Any) -> list[dict[str, Any]] | None:
    if region_df is None or getattr(region_df, "empty", True):
        return None
    regions: list[dict[str, Any]] = []
    first_col = region_df.columns[0]
    for _, row in region_df.iterrows():
        label = str(row.get(first_col) or row.get("key") or "").strip()
        weight = row.get("val")
        if not label or weight is None:
            continue
        try:
            value = round(float(weight), 2)
        except (TypeError, ValueError):
            continue
        if value <= 0:
            continue
        regions.append({"country": label, "weight": value})
    return regions or None


def _dataframe_to_top_holdings(top_df: Any) -> tuple[list[str] | None, str | None]:
    if top_df is None or getattr(top_df, "empty", True):
        return None, None
    names: list[str] = []
    total_weight = 0.0
    for _, row in top_df.head(10).iterrows():
        name = str(row.get("name") or "").strip()
        if not name or name.lower() == "no information":
            continue
        names.append(name)
        try:
            total_weight += float(row.get("weight") or 0)
        except (TypeError, ValueError):
            pass
    top_weight = f"{total_weight:.1f}%" if total_weight else None
    return names or None, top_weight


def fetch_investpy_data(
    isin: str | None,
    identity: dict[str, Any],
) -> dict[str, Any]:
    """Fetch ETF fundamentals from Investing.com (investpy catalog + investgo live API)."""
    ticker = identity.get("ticker")
    fund_name = identity.get("fund_name")
    exch_code = identity.get("exch_code")

    pair_id = _resolve_pair_id(isin, ticker, fund_name, exch_code)
    if not pair_id:
        return {}

    result: dict[str, Any] = {"source_pair_id": pair_id}
    pe_ratio: float | None = None
    pb_ratio: float | None = None

    try:
        info_df = get_info(pair_id)
        if info_df is not None and not info_df.empty:
            row = info_df.iloc[0]
            result["fund_name"] = row.get("full_name") or row.get("name")
            result["fund_type"] = "ETF"
            result["beta"] = row.get("beta")
            result["dividend_yield"] = _parse_percent_string(row.get("dividend_yield"))
            pe_ratio = risk_safe_float(row.get("pe_ratio"))
            if pe_ratio is not None:
                result["price_earnings_ratio"] = pe_ratio
            size = _parse_market_cap_to_millions(row.get("market_cap"))
            if size is not None:
                result["etf_size"] = size
                result["total_fund_size"] = size
            components = row.get("number_of_components")
            if components is not None:
                try:
                    result["number_of_holdings"] = int(str(components).replace(",", ""))
                except ValueError:
                    pass
            one_year = _parse_percent_string(row.get("one_year_return"))
            if one_year:
                result.setdefault("performance", {})["1_year"] = one_year
    except Exception:
        logger.debug("investgo get_info failed for pair %s", pair_id, exc_info=True)

    try:
        holdings_parts = get_holdings(pair_id, holdings_type="all")
        if isinstance(holdings_parts, list) and len(holdings_parts) >= 4:
            top_df, _assets_df, sector_df, region_df = holdings_parts[:4]
            top_names, top_weight = _dataframe_to_top_holdings(top_df)
            if top_names:
                result["top_10_holdings"] = top_names
            if top_weight:
                result["top_10_weight"] = top_weight
            sectors = _dataframe_to_sectors(sector_df)
            if sectors:
                result["sector_allocation"] = sectors
            regions = _dataframe_to_regions(region_df)
            if regions:
                result["market_allocation"] = regions
    except Exception:
        logger.debug("investgo get_holdings failed for pair %s", pair_id, exc_info=True)

    history_metrics = _history_metrics_from_investgo(pair_id, pe_ratio, pb_ratio)
    if history_metrics:
        for key in ("performance", "price_earnings_ratio", "price_book_ratio", "volatility", "risk_metrics_by_period"):
            if key in history_metrics:
                if key == "performance" and key in result:
                    merged = dict(result.get("performance") or {})
                    merged.update(history_metrics[key])
                    result["performance"] = merged
                else:
                    result[key] = history_metrics[key]

    if isin:
        result["isin"] = isin
    if ticker:
        result["ticker"] = ticker

    return {k: v for k, v in result.items() if k != "source_pair_id" and v not in (None, "", [], {})}
