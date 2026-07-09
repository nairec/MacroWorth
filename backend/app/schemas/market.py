from datetime import datetime

from pydantic import BaseModel, Field


class MarketQuote(BaseModel):
    symbol: str
    name: str | None = None
    asset_type: str = "EQUITY"
    currency: str | None = None
    price: float | None = None
    change: float | None = None
    change_pct: float | None = None
    previous_close: float | None = None
    sparkline: list[float] = Field(default_factory=list)
    updated_at: datetime
    market_state: str | None = None
    error: str | None = None


class MarketQuotesResponse(BaseModel):
    quotes: list[MarketQuote]
    updated_at: datetime
