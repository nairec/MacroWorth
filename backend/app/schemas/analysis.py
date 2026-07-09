from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel

AnalysisType = Literal["STOCK", "FUND", "COMPARISON"]


class AnalysisSummary(BaseModel):
    id: UUID
    analysis_type: AnalysisType
    title: str
    input_key: str
    status: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class AnalysisListResponse(BaseModel):
    items: list[AnalysisSummary]
    total: int


class AnalysisDetailResponse(BaseModel):
    id: UUID
    analysis_type: AnalysisType
    title: str
    input_key: str
    status: bool
    payload: dict[str, Any]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
