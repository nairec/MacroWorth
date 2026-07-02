import re
from typing import Any

from langchain_firecrawl import FirecrawlScrape, FirecrawlSearch

from schemas.fund import ScrapedSource
from services.data_validator import extract_as_of_date, performance_is_plausible, validate_scraped_source

SOURCE_PRIORITY = {
    "fmp": 100,
    "yfinance": 90,
    "ssga": 88,
    "ft": 86,
    "justetf": 85,
    "divvydiary": 84,
    "fidelity_pdf": 83,
    "extraetf": 80,
    "trackinsight": 75,
    "yahoo": 70,
    "morningstar": 65,
    "firecrawl_fallback": 30,
}

TABLE_HEADER_WORDS = {
    "sector", "country", "region", "name", "weight", "---",
    "shares held", "fund", "index",
}

HOLDING_NAME_BLOCKLIST = {
    "ongoing charge", "max annual charge", "exit charge", "initial charge",
    "non-uk stock", "uk stock", "cash", "uk bond", "non-uk bond", "other",
    "price growth (cagr)", "total return", "total return (cagr)",
    "category average", "company", "technology", "healthcare", "financials",
    "industrials", "consumer cyclical", "consumer defensive", "energy",
    "materials", "utilities", "real estate", "communication",
}


def _safe_int(value: str | None) -> int | None:
    if not value:
        return None
    digits = re.sub(r"[^\d]", "", value)
    if not digits:
        return None
    try:
        return int(digits)
    except ValueError:
        return None


def _safe_float(value: str | None) -> float | None:
    if not value:
        return None
    try:
        return float(value.replace(",", "."))
    except ValueError:
        return None


def _is_mutual_fund(identity: dict[str, Any]) -> bool:
    fund_type = (identity.get("fund_type") or "").lower()
    security_type = (identity.get("security_type") or "").lower()
    return "mutual" in fund_type or "open-end" in security_type


def _ssga_product_url(ticker: str | None, fund_name: str | None) -> str | None:
    if not ticker:
        return None
    name = (fund_name or "").lower()
    if "spdr" not in name and "state street" not in name:
        return None
    slug_by_ticker = {
        "SPY": "state-street-spdr-sp-500-etf-trust-spy",
        "GLD": "spdr-gold-trust-gld",
        "XLF": "financial-select-sector-spdr-fund-xlf",
        "XLE": "energy-select-sector-spdr-fund-xle",
        "MDY": "spdr-sp-midcap-400-etf-trust-mdy",
    }
    slug = slug_by_ticker.get(ticker.upper())
    if slug:
        return f"https://www.ssga.com/us/en/intermediary/etfs/{slug}"
    return f"https://www.ssga.com/us/en/intermediary/etfs?query={ticker}"


def build_canonical_urls(isin: str, identity: dict[str, Any]) -> list[tuple[str, str, int]]:
    """
    Build prioritized (url, source_name, priority) tuples for deterministic scraping.
    """
    urls: list[tuple[str, str, int]] = []
    isin_upper = isin.upper()
    mutual_fund = _is_mutual_fund(identity)

    urls.append((
        f"https://markets.ft.com/data/funds/tearsheet/summary?s={isin_upper}:EUR",
        "ft",
        SOURCE_PRIORITY["ft"],
    ))
    urls.append((
        f"https://divvydiary.com/en/fund-{isin_upper}",
        "divvydiary",
        SOURCE_PRIORITY["divvydiary"],
    ))

    if isin_upper.startswith("IE"):
        urls.append((
            f"https://www.fidelityinternational.com/FILPS/Documents/en/current/ret.en.xx.{isin_upper}.pdf",
            "fidelity_pdf",
            SOURCE_PRIORITY["fidelity_pdf"],
        ))

    if not mutual_fund:
        urls.append((
            f"https://www.justetf.com/en/etf-profile.html?isin={isin_upper}",
            "justetf",
            SOURCE_PRIORITY["justetf"],
        ))
        urls.append((
            f"https://extraetf.com/en/etf-profile/{isin_upper}",
            "extraetf",
            SOURCE_PRIORITY["extraetf"],
        ))
        urls.append((
            f"https://www.trackinsight.com/en/fund/{isin_upper}",
            "trackinsight",
            SOURCE_PRIORITY["trackinsight"],
        ))

    ticker = identity.get("ticker")
    fund_name = identity.get("fund_name")

    ssga_url = _ssga_product_url(ticker, fund_name)
    if ssga_url:
        urls.append((ssga_url, "ssga", SOURCE_PRIORITY["ssga"]))

    urls.append((
        f"https://finance.yahoo.com/quote/{isin_upper}.SG",
        "yahoo",
        SOURCE_PRIORITY["yahoo"],
    ))
    if ticker:
        urls.append((
            f"https://finance.yahoo.com/quote/{ticker}",
            "yahoo",
            SOURCE_PRIORITY["yahoo"] - 1,
        ))
    urls.append((
        f"https://www.morningstar.com/search?query={isin_upper}",
        "morningstar",
        SOURCE_PRIORITY["morningstar"],
    ))

    urls.sort(key=lambda x: x[2], reverse=True)
    return urls


def _scrape_url(url: str) -> str:
    scraper = FirecrawlScrape()
    try:
        result = scraper.invoke({"url": url})
        if isinstance(result, str):
            return result
        if isinstance(result, dict):
            return result.get("markdown") or result.get("content") or str(result)
        return str(result)
    except Exception:
        return ""


def _extract_markdown_percent_tables(text: str) -> list[tuple[str, float]]:
    rows: list[tuple[str, float]] = []
    for match in re.finditer(r"\|\s*([^|]+?)\s*\|\s*([\d.,]+)\s*%\s*\|", text):
        label = match.group(1).strip()
        normalized = re.sub(r"<[^>]+>", "", label).strip()
        if not normalized or normalized.lower() in TABLE_HEADER_WORDS:
            continue
        if normalized.startswith("---") or "Weight" in normalized:
            continue
        weight = _safe_float(match.group(2))
        if weight is not None and 0 < weight <= 100:
            rows.append((normalized, weight))
    return rows


def _extract_bullet_percent_allocations(
    text: str,
    *,
    value_key: str,
    label_filter: set[str] | None = None,
) -> list[dict[str, Any]] | None:
    """Extract `- Label\\n\\n12.34%` blocks used by DivvyDiary and similar sites."""
    rows: list[dict[str, Any]] = []
    for match in re.finditer(r"-\s+([A-Za-z][A-Za-z &'-]+?)\s*\n\n([\d.,]+)\s*%", text):
        label = match.group(1).strip()
        weight = _safe_float(match.group(2))
        if weight is None or weight <= 0:
            continue
        if label_filter and not any(token in label.lower() for token in label_filter):
            continue
        rows.append({value_key: label, "weight": weight})
    if len(rows) >= 5:
        return rows
    return None


def _extract_sector_allocation_from_text(text: str) -> list[dict[str, Any]] | None:
    sector_tokens = {
        "technology", "financial", "health", "energy", "utilities", "materials",
        "industrials", "communication", "consumer", "real estate", "information",
        "staples", "discretionary",
    }
    bullet_sectors = _extract_bullet_percent_allocations(
        text,
        value_key="sector",
        label_filter=sector_tokens,
    )
    if bullet_sectors:
        return bullet_sectors

    sector_block = ""
    for marker in ("Fund Sector Breakdown", "Sector Allocation", "Sector Breakdown"):
        idx = text.find(marker)
        if idx != -1:
            sector_block = text[idx : idx + 4000]
            break

    source_text = sector_block or text
    rows = _extract_markdown_percent_tables(source_text)
    known_sectors = {
        "technology", "financials", "health", "energy", "utilities", "materials",
        "industrials", "communication", "consumer", "real estate", "information",
    }
    sectors: list[dict[str, Any]] = []
    for label, weight in rows:
        if any(word in label.lower() for word in known_sectors):
            sectors.append({"sector": label, "weight": weight})

    if len(sectors) >= 3:
        return sectors
    return None


def _is_valid_holding_name(name: str) -> bool:
    lower = name.lower().strip()
    if len(lower) < 3 or len(lower) > 70:
        return False
    if lower in HOLDING_NAME_BLOCKLIST:
        return False
    if any(skip in lower for skip in ("charge", "cagr", "return", "growth", "net assets", "allocation")):
        return False
    return True


def _extract_expense_from_text(text: str) -> str | None:
    table_match = re.search(
        r"\|\s*Ongoing charge\s*\|\s*([\d.,]+)\s*%\s*\|",
        text,
        re.I,
    )
    if table_match:
        return f"{table_match.group(1).replace(',', '.')}%"

    expense_match = re.search(
        r"(?:Gross Expense Ratio|Net Expense Ratio|TER|Total expense ratio|Ongoing charge|Management fee|Share Class Ongoing Charges)[:\s|]*([\d.,]+)\s*%",
        text,
        re.I,
    )
    if expense_match:
        return f"{expense_match.group(1).replace(',', '.')}%"
    return None


def _extract_holdings_count(text: str) -> int | None:
    holdings_match = re.search(
        r"(?:Number of holdings|No\. of holdings)[:\s|]*(\d[\d,]*)",
        text,
        re.I,
    )
    holdings = _safe_int(holdings_match.group(1) if holdings_match else None)
    if holdings is not None:
        return holdings

    compact_match = re.search(r"(\d{1,3}(?:,\d{3})+|\d{3,})\s+Holdings", text, re.I)
    holdings = _safe_int(compact_match.group(1) if compact_match else None)
    if holdings is not None:
        return holdings

    pdf_match = re.search(r"\|\s*Physical\s*\|\s*\n\|\s*(\d[\d,]*)\s*\|", text, re.I)
    return _safe_int(pdf_match.group(1) if pdf_match else None)


def _extract_fidelity_pdf_fields(text: str, isin: str | None) -> dict[str, Any]:
    fields: dict[str, Any] = {}
    if not isin or isin.upper() not in text.upper():
        return fields

    isin_escaped = re.escape(isin.upper())
    fee_match = re.search(
        rf"\|\s*{isin_escaped}\s*\|\s*\n\|\s*([\d.,]+)\s*%\s*\|",
        text,
        re.I,
    )
    if fee_match:
        fields["management_fee"] = f"{fee_match.group(1).replace(',', '.')}%"

    holdings = _extract_holdings_count(text)
    if holdings is not None:
        fields["number_of_holdings"] = holdings

    return fields


def _extract_link_holdings(text: str) -> list[str] | None:
    holdings: list[str] = []
    holdings_idx = text.lower().find("holdings")
    block = text[holdings_idx : holdings_idx + 6000] if holdings_idx != -1 else text
    for match in re.finditer(r"\[([^\]]+)\]\([^)]+\)\s+([\d.,]+)\s*%", block):
        name = match.group(1).strip()
        if _is_valid_holding_name(name) and name not in holdings:
            holdings.append(name)
    return holdings[:10] if holdings else None


def _extract_top_holdings_from_text(text: str) -> list[str] | None:
    link_holdings = _extract_link_holdings(text)
    if link_holdings:
        return link_holdings

    holdings: list[str] = []
    for match in re.finditer(r"\|\s*([A-Za-z][^|]{2,70}?)\s*\|\s*[\d.,]+\s*%\s*\|", text):
        name = re.sub(r"<[^>]+>", "", match.group(1)).strip()
        lower = name.lower()
        if any(skip in lower for skip in ("name", "sector", "weight", "shares", "ratio", "expense")):
            continue
        if not _is_valid_holding_name(name):
            continue
        if name not in holdings:
            holdings.append(name)
    return holdings[:10] if holdings else None


def _extract_fields_from_text(text: str, source_name: str, isin: str | None = None) -> dict[str, Any]:
    """Lightweight regex extraction from known page patterns (pre-LLM)."""
    fields: dict[str, Any] = {}

    if source_name == "fidelity_pdf":
        fields.update(_extract_fidelity_pdf_fields(text, isin))

    expense = _extract_expense_from_text(text)
    if expense:
        fields["management_fee"] = expense

    aum_match = re.search(
        r"(?:Fund size|Assets under management|AUM|Net assets)[:\s]*(?:€|EUR|\$|USD|£|GBP)?\s*([\d.,]+)\s*(million|bn|billion|mio)?",
        text,
        re.I,
    )
    if aum_match:
        val = _safe_float(aum_match.group(1))
        if val is not None:
            unit = (aum_match.group(2) or "").lower()
            if "bn" in unit or "billion" in unit:
                val *= 1000
            fields["etf_size"] = val
            fields["total_fund_size"] = val

    holdings = _extract_holdings_count(text)
    if holdings is not None:
        fields["number_of_holdings"] = holdings

    div_match = re.search(r"(?:Dividend yield|Distribution yield)[:\s]*([\d.,]+)\s*%", text, re.I)
    if div_match:
        fields["dividend_yield"] = f"{div_match.group(1).replace(',', '.')}%"

    beta_match = re.search(r"Beta[:\s]*([\d.,]+)", text, re.I)
    if beta_match:
        try:
            fields["beta"] = float(beta_match.group(1).replace(",", "."))
        except ValueError:
            pass

    # Performance patterns: "1 year" / "1-year" followed by percentage
    perf: dict[str, str] = {}
    perf_patterns = [
        ("1_month", r"1[- ]month[:\s]*([+-]?[\d.,]+)\s*%"),
        ("3_month", r"3[- ]months?[:\s]*([+-]?[\d.,]+)\s*%"),
        ("1_year", r"1[- ](?:year|Year change)[:\s+]*([+-]?[\d.,]+)\s*%"),
        ("3_year", r"3[- ]years?[:\s]*([+-]?[\d.,]+)\s*%"),
        ("5_year", r"5[- ]years?[:\s]*([+-]?[\d.,]+)\s*%"),
        ("10_year", r"10[- ]years?[:\s]*([+-]?[\d.,]+)\s*%"),
    ]
    for key, pattern in perf_patterns:
        m = re.search(pattern, text, re.I)
        if m:
            perf[key] = f"{m.group(1).replace(',', '.')}%"
    if perf and performance_is_plausible(perf):
        fields["performance"] = perf

    # Sector allocation from markdown tables (SSGA, issuer factsheets)
    sectors = _extract_sector_allocation_from_text(text)
    if sectors:
        fields["sector_allocation"] = sectors

    top = _extract_top_holdings_from_text(text)
    if top:
        fields["top_10_holdings"] = top

    # Legacy inline sector patterns
    if "sector_allocation" not in fields:
        inline_sectors: list[dict[str, Any]] = []
        for m in re.finditer(
            r"(Technology|Healthcare|Financials|Industrials|Consumer|Energy|Materials|Utilities|Real Estate|Communication|Information Technology)\s+([\d.,]+)\s*%",
            text,
            re.I,
        ):
            weight = _safe_float(m.group(2))
            if weight is not None:
                inline_sectors.append({"sector": m.group(1), "weight": weight})
        if inline_sectors:
            fields["sector_allocation"] = inline_sectors

    # Country allocation (inline patterns + DivvyDiary bullets)
    if "market_allocation" not in fields:
        country_tokens = {
            "states", "kingdom", "germany", "france", "japan", "china", "canada",
            "switzerland", "australia", "netherlands", "spain", "sweden", "italy",
            "korea", "taiwan", "denmark", "finland", "norway", "belgium", "ireland",
            "hong kong", "singapore", "brazil", "india", "mexico", "malaysia", "poland",
        }
        bullet_countries = _extract_bullet_percent_allocations(
            text,
            value_key="country",
            label_filter=country_tokens,
        )
        if bullet_countries:
            fields["market_allocation"] = bullet_countries

    if "market_allocation" not in fields:
        countries: list[dict[str, Any]] = []
        for m in re.finditer(
            r"(United States|USA|Germany|France|United Kingdom|Japan|China|Switzerland|Canada|Australia|Netherlands|Italy|Spain|Sweden)\s+([\d.,]+)\s*%",
            text,
            re.I,
        ):
            country = m.group(1)
            if country.upper() == "USA":
                country = "United States"
            weight = _safe_float(m.group(2))
            if weight is not None:
                countries.append({"country": country, "weight": weight})
        if countries:
            fields["market_allocation"] = countries

    # Top holdings from numbered lists
    if "top_10_holdings" not in fields:
        holdings: list[str] = []
        for m in re.finditer(r"(?:^|\n)\s*\d+\.\s+([A-Za-z0-9\s&.,'-]+?)(?:\s+[\d.,]+%|\s*$)", text):
            name = m.group(1).strip()
            if _is_valid_holding_name(name):
                holdings.append(name)
        if holdings:
            fields["top_10_holdings"] = holdings[:10]

    return fields


def scrape_canonical_sources(
    isin: str,
    identity: dict[str, Any],
    *,
    max_sources: int | None = None,
) -> list[ScrapedSource]:
    """Scrape prioritized canonical URLs and return validated sources."""
    if max_sources is None:
        max_sources = 6 if _is_mutual_fund(identity) else 4
    urls = build_canonical_urls(isin, identity)[:max_sources]
    results: list[ScrapedSource] = []

    for url, source_name, _priority in urls:
        raw_text = _scrape_url(url)
        if not raw_text or len(raw_text) < 200:
            continue

        as_of = extract_as_of_date(raw_text)
        fields = _extract_fields_from_text(raw_text, source_name, isin)

        source: ScrapedSource = {
            "url": url,
            "source_name": source_name,
            "raw_text": raw_text[:50000],
            "as_of_date": as_of.isoformat() if as_of else None,
            "fields": fields,
            "confidence": "medium",
            "rejected": False,
            "rejection_reason": None,
        }
        source = validate_scraped_source(source, isin, require_fresh=False)
        if not source.get("rejected"):
            results.append(source)

    return results


def firecrawl_fallback_search(isin: str, fund_name: str | None = None) -> list[ScrapedSource]:
    """Fallback web search when canonical URLs fail."""
    search = FirecrawlSearch()
    query_parts = [isin]
    if fund_name:
        query_parts.append(fund_name)
    product_type = "mutual fund factsheet" if fund_name and "fund" in fund_name.lower() else "ETF factsheet"
    query = " ".join(query_parts) + f" {product_type} 2025 2026 sector allocation performance"

    try:
        search_results = search.invoke({"query": query})
    except Exception:
        return []

    urls: list[str] = []
    if isinstance(search_results, str):
        for m in re.finditer(r"https?://[^\s\)\]\"']+", search_results):
            urls.append(m.group(0))
    elif isinstance(search_results, list):
        for item in search_results:
            if isinstance(item, dict) and item.get("url"):
                urls.append(item["url"])
            elif isinstance(item, str):
                urls.append(item)

    results: list[ScrapedSource] = []
    for url in urls[:3]:
        raw_text = _scrape_url(url)
        if not raw_text or len(raw_text) < 200:
            continue
        as_of = extract_as_of_date(raw_text)
        fields = _extract_fields_from_text(raw_text, "firecrawl_fallback", isin)
        source: ScrapedSource = {
            "url": url,
            "source_name": "firecrawl_fallback",
            "raw_text": raw_text[:50000],
            "as_of_date": as_of.isoformat() if as_of else None,
            "fields": fields,
            "confidence": "low",
            "rejected": False,
            "rejection_reason": None,
        }
        source = validate_scraped_source(source, isin, require_fresh=True)
        if not source.get("rejected"):
            results.append(source)

    return results
