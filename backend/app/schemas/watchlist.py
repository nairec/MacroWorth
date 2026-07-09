from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

from schemas.market import MarketQuote

GroupSource = Literal["auto", "manual"]


class WatchlistGroupCreate(BaseModel):
    name: str = Field(min_length=1, max_length=64)


class WatchlistGroupResponse(BaseModel):
    id: UUID
    slug: str
    name: str
    position: int
    is_system: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class WatchlistItemCreate(BaseModel):
    symbol: str = Field(min_length=1, max_length=32)


class WatchlistItemUpdate(BaseModel):
    group_id: UUID


class WatchlistItemResponse(BaseModel):
    id: UUID
    symbol: str
    asset_type: str
    display_name: str | None
    position: int
    group_id: UUID | None
    group_source: GroupSource
    detected_sector: str | None
    quote: MarketQuote | None = None

    model_config = {"from_attributes": True}


class WatchlistResponse(BaseModel):
    groups: list[WatchlistGroupResponse]
    items: list[WatchlistItemResponse]
    updated_at: datetime
