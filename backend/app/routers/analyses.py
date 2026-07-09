from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from core.database import get_db
from models.user import User
from schemas.analysis import (
    AnalysisDetailResponse,
    AnalysisListResponse,
    AnalysisSummary,
)
from services.analysis_history import get_analysis_history, list_analysis_history
from services.auth import get_current_user

router = APIRouter(tags=["analyses"])


@router.get("", response_model=AnalysisListResponse)
def list_analyses(
    analysis_type: str | None = Query(None, pattern="^(STOCK|FUND|COMPARISON)$"),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalysisListResponse:
    items, total = list_analysis_history(
        db,
        current_user.id,
        analysis_type=analysis_type,
        limit=limit,
        offset=offset,
    )
    return AnalysisListResponse(
        items=[AnalysisSummary.model_validate(item) for item in items],
        total=total,
    )


@router.get("/{analysis_id}", response_model=AnalysisDetailResponse)
def get_analysis(
    analysis_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalysisDetailResponse:
    record = get_analysis_history(db, current_user.id, analysis_id)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found")
    return AnalysisDetailResponse.model_validate(record)
