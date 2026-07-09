from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from models.analysis_history import AnalysisHistory
from services.ticker_resolver import normalize_ticker

AnalysisType = str  # STOCK | FUND | COMPARISON


def build_input_key(
    analysis_type: AnalysisType,
    *,
    ticker: str | None = None,
    isin_or_name: str | None = None,
    input_a: str | None = None,
    input_b: str | None = None,
) -> str:
    if analysis_type == "STOCK":
        return normalize_ticker(ticker or "")
    if analysis_type == "FUND":
        return normalize_ticker(isin_or_name or "")
    if analysis_type == "COMPARISON":
        left = normalize_ticker(input_a or "")
        right = normalize_ticker(input_b or "")
        return "|".join(sorted([left, right]))
    raise ValueError(f"Unsupported analysis type: {analysis_type}")


def build_title(
    analysis_type: AnalysisType,
    payload: dict[str, Any],
    *,
    fallback: str,
) -> str:
    if analysis_type == "STOCK":
        structured = payload.get("structured_data") or {}
        return (
            structured.get("ticker")
            or structured.get("company_name")
            or fallback
        )
    if analysis_type == "FUND":
        structured = payload.get("structured_data") or {}
        return structured.get("name") or structured.get("isin") or fallback
    if analysis_type == "COMPARISON":
        elements = payload.get("elements") or []
        if len(elements) >= 2:
            left = elements[0].get("label") or elements[0].get("input")
            right = elements[1].get("label") or elements[1].get("input")
            if left and right:
                return f"{left} vs {right}"
    return fallback


def save_analysis_history(
    db: Session,
    *,
    user_id: UUID,
    analysis_type: AnalysisType,
    input_key: str,
    title: str,
    payload: dict[str, Any],
    status: bool,
) -> AnalysisHistory:
    existing = (
        db.query(AnalysisHistory)
        .filter(
            AnalysisHistory.user_id == user_id,
            AnalysisHistory.analysis_type == analysis_type,
            AnalysisHistory.input_key == input_key,
        )
        .first()
    )

    if existing:
        existing.title = title
        existing.payload = payload
        existing.status = status
        db.commit()
        db.refresh(existing)
        return existing

    record = AnalysisHistory(
        user_id=user_id,
        analysis_type=analysis_type,
        input_key=input_key,
        title=title,
        payload=payload,
        status=status,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def list_analysis_history(
    db: Session,
    user_id: UUID,
    *,
    analysis_type: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> tuple[list[AnalysisHistory], int]:
    query = db.query(AnalysisHistory).filter(AnalysisHistory.user_id == user_id)
    if analysis_type:
        query = query.filter(AnalysisHistory.analysis_type == analysis_type)

    total = query.count()
    items = (
        query.order_by(AnalysisHistory.updated_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return items, total


def get_analysis_history(
    db: Session,
    user_id: UUID,
    analysis_id: UUID,
) -> AnalysisHistory | None:
    return (
        db.query(AnalysisHistory)
        .filter(
            AnalysisHistory.id == analysis_id,
            AnalysisHistory.user_id == user_id,
        )
        .first()
    )
