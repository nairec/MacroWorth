from datetime import datetime
from typing import Any

from schemas.fund import FieldMeta, ScrapedSource
from services.canonical_sources import SOURCE_PRIORITY
from services.data_validator import validate_field_data

SOURCE_PRIORITY_MERGE = {
    **SOURCE_PRIORITY,
    "llm": 20,
}


def _parse_date(iso: str | None) -> datetime | None:
    if not iso:
        return None
    try:
        return datetime.fromisoformat(iso.replace("Z", "+00:00"))
    except ValueError:
        return None


def _field_priority(source: str) -> int:
    return SOURCE_PRIORITY_MERGE.get(source, 10)


def merge_field_sources(
    api_fields: dict[str, FieldMeta],
    scraped_sources: list[ScrapedSource],
    identity: dict[str, Any],
    isin: str | None,
) -> tuple[dict[str, Any], dict[str, FieldMeta]]:
    """
    Merge data from APIs and scraped sources by source priority and recency.
    Returns (merged_data, field_metadata).
    """
    candidates: dict[str, list[FieldMeta]] = {}

    for field, meta in api_fields.items():
        candidates.setdefault(field, []).append(meta)

    for source in scraped_sources:
        if source.get("rejected"):
            continue
        source_name = source.get("source_name", "unknown")
        as_of = source.get("as_of_date")
        for field, value in source.get("fields", {}).items():
            if value is None or value == "" or value == []:
                continue
            valid, confidence, _reason = validate_field_data(field, value, isin)
            if not valid:
                continue
            candidates.setdefault(field, []).append(
                FieldMeta(
                    value=value,
                    source=source_name,
                    as_of_date=as_of,
                    confidence=confidence,
                )
            )

    # Identity fields as baseline
    if identity.get("fund_name"):
        candidates.setdefault("fund_name", []).append(
            FieldMeta(value=identity["fund_name"], source="openfigi", as_of_date=None, confidence="high")
        )
    if isin:
        candidates.setdefault("isin", []).append(
            FieldMeta(value=isin, source="input", as_of_date=None, confidence="high")
        )
    if identity.get("fund_type"):
        candidates.setdefault("fund_type", []).append(
            FieldMeta(value=identity["fund_type"], source="openfigi", as_of_date=None, confidence="medium")
        )

    merged: dict[str, Any] = {}
    metadata: dict[str, FieldMeta] = {}

    for field, metas in candidates.items():
        best = _pick_best_meta(metas)
        if best:
            merged[field] = best["value"]
            metadata[field] = best

    return merged, metadata


def _pick_best_meta(metas: list[FieldMeta]) -> FieldMeta | None:
    if not metas:
        return None

    def score(m: FieldMeta) -> tuple[int, float, int]:
        priority = _field_priority(m.get("source", ""))
        conf_map = {"high": 3, "medium": 2, "low": 1}
        conf = conf_map.get(m.get("confidence", "low"), 1)
        dt = _parse_date(m.get("as_of_date"))
        date_score = dt.timestamp() if dt else 0
        return (priority, date_score, conf)

    return max(metas, key=score)


def apply_llm_fields(
    merged: dict[str, Any],
    metadata: dict[str, FieldMeta],
    llm_fields: dict[str, Any],
    source_url: str,
    as_of_date: str | None,
) -> tuple[dict[str, Any], dict[str, FieldMeta]]:
    """Fill only missing fields from LLM extraction."""
    for field, value in llm_fields.items():
        if field == "sources":
            continue
        if value is None or value == "" or value == [] or value == {}:
            continue
        if field in merged and merged[field] not in (None, "", [], {}):
            continue
        valid, _confidence, _reason = validate_field_data(field, value, merged.get("isin"))
        if not valid:
            continue
        merged[field] = value
        metadata[field] = FieldMeta(
            value=value,
            source="llm",
            as_of_date=as_of_date,
            confidence="medium",
        )
    return merged, metadata


def collect_sources(
    scraped_sources: list[ScrapedSource],
    metadata: dict[str, FieldMeta],
) -> list[str]:
    urls: list[str] = []
    for s in scraped_sources:
        url = s.get("url")
        if url and url not in urls:
            urls.append(url)
    return urls
