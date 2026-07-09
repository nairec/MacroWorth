"""Map market sector / asset type to watchlist group slugs."""

from __future__ import annotations

SECTOR_TO_GROUP_SLUG: dict[str, str] = {
    "technology": "technology",
    "financial services": "financials",
    "healthcare": "healthcare",
    "energy": "energy",
    "consumer cyclical": "consumer",
    "consumer defensive": "consumer",
    "industrials": "industrials",
    "real estate": "real-estate",
    "utilities": "utilities",
    "communication services": "other",
    "basic materials": "other",
}

ETF_GROUP_SLUG = "etfs"
FALLBACK_GROUP_SLUG = "other"


def normalize_sector(sector: str | None) -> str | None:
    if not sector:
        return None
    return sector.strip()


def sector_to_group_slug(sector: str | None) -> str:
    normalized = normalize_sector(sector)
    if not normalized:
        return FALLBACK_GROUP_SLUG
    return SECTOR_TO_GROUP_SLUG.get(normalized.lower(), FALLBACK_GROUP_SLUG)


def classify_group_slug(*, asset_type: str, sector: str | None) -> tuple[str, str | None]:
    """Return (group_slug, detected_sector)."""
    quote_type = (asset_type or "EQUITY").upper()
    if quote_type == "ETF":
        return ETF_GROUP_SLUG, None

    detected = normalize_sector(sector)
    return sector_to_group_slug(detected), detected


def fetch_symbol_sector(symbol: str) -> str | None:
    """Lightweight yfinance lookup for sector classification."""
    try:
        import yfinance as yf
    except ImportError:
        return None

    try:
        info = yf.Ticker(symbol).info or {}
        return normalize_sector(info.get("sector"))
    except Exception:
        return None
