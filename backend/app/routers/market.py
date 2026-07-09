from datetime import UTC, datetime

from fastapi import APIRouter, Query

from schemas.market import MarketQuote, MarketQuotesResponse
from services.market_quotes import fetch_quotes
from services.ticker_resolver import normalize_ticker

router = APIRouter(tags=["market"])


@router.get("/quotes", response_model=MarketQuotesResponse)
async def get_quotes(
    symbols: str = Query(..., description="Comma-separated symbols, e.g. AAPL,MSFT,SPY"),
) -> MarketQuotesResponse:
    symbol_list = [
        normalize_ticker(part)
        for part in symbols.split(",")
        if normalize_ticker(part)
    ]
    quotes = [
        MarketQuote.model_validate(quote) for quote in await fetch_quotes(symbol_list)
    ]
    return MarketQuotesResponse(quotes=quotes, updated_at=datetime.now(UTC))
