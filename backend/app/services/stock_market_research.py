"""Recent web research on company and sector context for stock reports."""

from __future__ import annotations

import os
import re
from datetime import datetime
from pathlib import Path
from typing import Any, Literal
from urllib.parse import urlparse

from dotenv import load_dotenv
from langchain_firecrawl import FirecrawlScrape, FirecrawlSearch

load_dotenv(Path(__file__).resolve().parent.parent.parent / ".env")

MAX_SEARCH_RESULTS_PER_QUERY = 4
MAX_NEWS_RESULTS_PER_QUERY = 5
MAX_NEWS_SCRAPE_URLS = 4
MAX_MARKET_SCRAPE_URLS = 2
# Snippets from search are short; scraped pages get a tighter but sentence-aware cap.
MAX_SNIPPET_CHARS = 400
MAX_EXCERPT_CHARS = 1_000
MAX_NEWS_CONTEXT_CHARS = 4_000
MAX_MARKET_CONTEXT_CHARS = 3_000

SourceType = Literal["news", "market"]


def _publisher_from_url(url: str) -> str:
    host = urlparse(url).netloc.lower().removeprefix("www.")
    return host or url


def _scrape_url(url: str) -> str:
    if not os.getenv("FIRECRAWL_API_KEY"):
        return ""
    scraper = FirecrawlScrape()
    try:
        result = scraper.invoke({"url": url})
        if isinstance(result, str):
            return result
        if isinstance(result, dict):
            return result.get("markdown") or result.get("content") or ""
        return str(result)
    except Exception:
        return ""


def _normalize_hit(item: dict[str, Any], *, source_type: SourceType) -> dict[str, Any]:
    return {
        "url": str(item.get("url") or ""),
        "title": str(item.get("title") or item.get("url") or ""),
        "description": str(item.get("snippet") or item.get("description") or "").strip(),
        "date": str(item.get("date") or "").strip(),
        "kind": str(item.get("type") or source_type),
        "source_type": source_type,
    }


def _search(
    query: str,
    *,
    limit: int,
    source_type: SourceType,
    sources: list[str] | None = None,
    tbs: str | None = None,
) -> list[dict[str, Any]]:
    if not os.getenv("FIRECRAWL_API_KEY"):
        return []

    payload: dict[str, Any] = {"query": query, "limit": limit}
    if sources:
        payload["sources"] = sources
    if tbs:
        payload["tbs"] = tbs

    search = FirecrawlSearch()
    try:
        results = search.invoke(payload)
    except Exception:
        return []

    if not isinstance(results, list):
        return []

    normalized: list[dict[str, Any]] = []
    for item in results:
        if not isinstance(item, dict) or not item.get("url"):
            continue
        normalized.append(_normalize_hit(item, source_type=source_type))
    return normalized


def _search_news(query: str, *, tbs: str = "qdr:w") -> list[dict[str, Any]]:
    return _search(
        query,
        limit=MAX_NEWS_RESULTS_PER_QUERY,
        source_type="news",
        sources=["news"],
        tbs=tbs,
    )


def _search_market(query: str) -> list[dict[str, Any]]:
    return _search(query, limit=MAX_SEARCH_RESULTS_PER_QUERY, source_type="market")


def _trim_excerpt(text: str, limit: int = MAX_EXCERPT_CHARS) -> str:
    """Trim text at a sentence boundary when possible to preserve readable excerpts."""
    cleaned = re.sub(r"\n{3,}", "\n\n", text.strip())
    if len(cleaned) <= limit:
        return cleaned

    truncated = cleaned[:limit]
    sentence_end = max(
        truncated.rfind(". "),
        truncated.rfind(".\n"),
        truncated.rfind("! "),
        truncated.rfind("? "),
    )
    if sentence_end >= int(limit * 0.55):
        return truncated[: sentence_end + 1].rstrip()

    return truncated[: limit - 3].rstrip() + "..."


def _build_news_queries(profile: dict[str, Any]) -> list[tuple[str, str]]:
    """Return (query, tbs) pairs for recent news searches."""
    company = profile.get("company_name") or profile.get("ticker") or ""
    ticker = profile.get("ticker") or ""
    sector = profile.get("sector") or ""
    industry = profile.get("industry") or ""

    queries: list[tuple[str, str]] = []
    if company:
        queries.append(
            (f"{company} {ticker} stock news earnings guidance analyst", "qdr:w"),
        )
        queries.append(
            (f"{company} {ticker} latest news investors", "qdr:w"),
        )
    if sector:
        queries.append(
            (f"{sector} sector stocks news outlook market", "qdr:m"),
        )
    if industry and industry != sector:
        queries.append(
            (f"{industry} industry news stocks competition", "qdr:m"),
        )

    seen: set[str] = set()
    unique: list[tuple[str, str]] = []
    for query, tbs in queries:
        key = query.lower()
        if key not in seen:
            seen.add(key)
            unique.append((query, tbs))
    return unique[:4]


def _build_market_queries(profile: dict[str, Any]) -> list[str]:
    company = profile.get("company_name") or profile.get("ticker") or ""
    ticker = profile.get("ticker") or ""
    sector = profile.get("sector") or ""
    year = datetime.utcnow().year

    queries: list[str] = []
    if company:
        queries.append(
            f"{company} {ticker} investor sentiment outlook risks opportunities {year}",
        )
    if sector:
        queries.append(
            f"{sector} sector market trends investor fears opportunities {year}",
        )
    if company:
        queries.append(f"{company} competition strategy recent developments {year}")

    seen: set[str] = set()
    unique: list[str] = []
    for query in queries:
        key = query.lower()
        if key not in seen:
            seen.add(key)
            unique.append(query)
    return unique[:3]


def _merge_hit(
    hits_by_url: dict[str, dict[str, Any]],
    hit: dict[str, Any],
    *,
    query: str,
) -> None:
    url = hit["url"]
    if url not in hits_by_url:
        hits_by_url[url] = {**hit, "matched_queries": [query]}
        return
    existing = hits_by_url[url]
    if query not in existing["matched_queries"]:
        existing["matched_queries"].append(query)
    if hit.get("source_type") == "news" and existing.get("source_type") != "news":
        existing["source_type"] = "news"
    if hit.get("date") and not existing.get("date"):
        existing["date"] = hit["date"]
    if len(hit.get("description", "")) > len(existing.get("description", "")):
        existing["description"] = hit["description"]


def _rank_hits(hits_by_url: dict[str, dict[str, Any]]) -> list[str]:
    def sort_key(url: str) -> tuple[int, int, int]:
        hit = hits_by_url[url]
        is_news = 0 if hit.get("source_type") == "news" else 1
        desc_len = -len(hit.get("description", ""))
        has_date = 0 if hit.get("date") else 1
        return (is_news, has_date, desc_len)

    return sorted(hits_by_url.keys(), key=sort_key)


def _format_citation_block(
    citation_id: int,
    citation: dict[str, Any],
    excerpt: str,
) -> str:
    """Compact citation block for the LLM (no URL — URLs stay in structured citations)."""
    date_line = f" | {citation['date']}" if citation.get("date") else ""
    type_prefix = "Noticia: " if citation.get("source_type") == "news" else ""
    return (
        f"[{citation_id}] {type_prefix}{citation['title']} "
        f"({citation['publisher']}{date_line})\n"
        f"{excerpt}"
    )


def _append_citations(
    hits_by_url: dict[str, dict[str, Any]],
    ranked_urls: list[str],
    *,
    max_chars: int,
    max_news_scrape: int,
    max_market_scrape: int,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], str]:
    citations: list[dict[str, Any]] = []
    news_items: list[dict[str, Any]] = []
    context_blocks: list[str] = []
    total_chars = 0
    news_scraped = 0
    market_scraped = 0

    for url in ranked_urls:
        hit = hits_by_url[url]
        excerpt = _trim_excerpt(hit.get("description", ""), limit=MAX_SNIPPET_CHARS)
        is_news = hit.get("source_type") == "news"

        should_scrape = (
            is_news and news_scraped < max_news_scrape
        ) or (
            not is_news and market_scraped < max_market_scrape
        )
        if should_scrape:
            scraped = _scrape_url(url)
            if scraped and len(scraped) > len(excerpt):
                excerpt = _trim_excerpt(scraped, limit=MAX_EXCERPT_CHARS)
            if is_news:
                news_scraped += 1
            else:
                market_scraped += 1

        if not excerpt:
            continue

        citation_id = len(citations) + 1
        citation = {
            "id": citation_id,
            "url": url,
            "title": hit.get("title") or url,
            "publisher": _publisher_from_url(url),
            "date": hit.get("date") or None,
            "source_type": hit.get("source_type", "market"),
        }
        citations.append(citation)

        if is_news:
            news_items.append(dict(citation))

        block = _format_citation_block(citation_id, citation, excerpt)
        if total_chars + len(block) > max_chars:
            break
        context_blocks.append(block)
        total_chars += len(block)

    return citations, news_items, "\n\n---\n\n".join(context_blocks)


def gather_stock_market_research(fact_sheet: dict[str, Any]) -> dict[str, Any]:
    """
    Search the web for recent news and sector/company context with cited sources.
    Returns structured passages for the report-writing agent.
    """
    profile = fact_sheet.get("profile", {})
    news_queries = _build_news_queries(profile)
    market_queries = _build_market_queries(profile)

    if not news_queries and not market_queries:
        return {
            "queries": [],
            "news_queries": [],
            "citations": [],
            "news": [],
            "context_text": "",
            "news_context_text": "",
            "market_context_text": "",
        }

    hits_by_url: dict[str, dict[str, Any]] = {}

    for query, tbs in news_queries:
        for hit in _search_news(query, tbs=tbs):
            _merge_hit(hits_by_url, hit, query=query)

    for query in market_queries:
        for hit in _search_market(query):
            _merge_hit(hits_by_url, hit, query=query)

    ranked_urls = _rank_hits(hits_by_url)

    news_urls = [url for url in ranked_urls if hits_by_url[url].get("source_type") == "news"]
    market_urls = [url for url in ranked_urls if hits_by_url[url].get("source_type") != "news"]

    news_citations, news_items, news_context = _append_citations(
        hits_by_url,
        news_urls,
        max_chars=MAX_NEWS_CONTEXT_CHARS,
        max_news_scrape=MAX_NEWS_SCRAPE_URLS,
        max_market_scrape=0,
    )

    next_id = len(news_citations) + 1
    market_citations: list[dict[str, Any]] = []
    market_blocks: list[str] = []
    market_chars = 0
    market_scraped = 0

    for url in market_urls:
        hit = hits_by_url[url]
        excerpt = _trim_excerpt(hit.get("description", ""), limit=MAX_SNIPPET_CHARS)

        if market_scraped < MAX_MARKET_SCRAPE_URLS:
            scraped = _scrape_url(url)
            if scraped and len(scraped) > len(excerpt):
                excerpt = _trim_excerpt(scraped, limit=MAX_EXCERPT_CHARS)
            market_scraped += 1

        if not excerpt:
            continue

        citation = {
            "id": next_id,
            "url": url,
            "title": hit.get("title") or url,
            "publisher": _publisher_from_url(url),
            "date": hit.get("date") or None,
            "source_type": "market",
        }
        market_citations.append(citation)
        block = _format_citation_block(next_id, citation, excerpt)
        if market_chars + len(block) > MAX_MARKET_CONTEXT_CHARS:
            break
        market_blocks.append(block)
        market_chars += len(block)
        next_id += 1

    citations = news_citations + market_citations
    market_context = "\n\n---\n\n".join(market_blocks)

    context_sections: list[str] = []
    if news_context:
        context_sections.append(f"=== NOTICIAS RECIENTES (empresa y sector) ===\n{news_context}")
    if market_context:
        context_sections.append(
            f"=== CONTEXTO DE MERCADO (expectativas, competencia, sentimiento) ===\n{market_context}",
        )

    return {
        "queries": [q for q, _ in news_queries] + market_queries,
        "news_queries": [q for q, _ in news_queries],
        "market_queries": market_queries,
        "citations": citations,
        "news": news_items,
        "context_text": "\n\n\n".join(context_sections),
        "news_context_text": news_context,
        "market_context_text": market_context,
        "retrieved_at": datetime.utcnow().date().isoformat(),
    }


def market_research_json(market_research: dict[str, Any]) -> str:
    import json

    return json.dumps(market_research, indent=2, ensure_ascii=False, default=str)
