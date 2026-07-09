from typing import Any

from sqlalchemy.orm import Session

from models.user import User
from services.analysis_history import (
    build_input_key,
    build_title,
    save_analysis_history,
)


def persist_analysis_for_user(
    db: Session,
    current_user: User | None,
    *,
    analysis_type: str,
    payload: dict[str, Any],
    fallback_title: str,
    ticker: str | None = None,
    isin_or_name: str | None = None,
    input_a: str | None = None,
    input_b: str | None = None,
) -> dict[str, Any]:
    if current_user is None:
        return payload

    input_key = build_input_key(
        analysis_type,
        ticker=ticker,
        isin_or_name=isin_or_name,
        input_a=input_a,
        input_b=input_b,
    )
    title = build_title(analysis_type, payload, fallback=fallback_title)
    record = save_analysis_history(
        db,
        user_id=current_user.id,
        analysis_type=analysis_type,
        input_key=input_key,
        title=title,
        payload=payload,
        status=bool(payload.get("status")),
    )
    response = dict(payload)
    response["analysis_id"] = str(record.id)
    return response
