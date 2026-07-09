from pathlib import Path

from workflows.fund_research_graph import run_fund_research
from workflows.stock_research_graph import run_stock_research
from workflows.element_comparison_graph import run_element_comparison
from workflows.stock_comparison_graph import run_stock_comparison
from workflows.fund_comparison_graph import run_fund_comparison
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session
import uvicorn
from dotenv import load_dotenv

from core.config import get_settings
from core.database import engine, get_db
from models.user import User
from routers.analyses import router as analyses_router
from routers.auth import router as auth_router
from routers.market import router as market_router
from routers.watchlist import router as watchlist_router
from services.analysis_persistence import persist_analysis_for_user
from services.auth import get_optional_current_user

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

settings = get_settings()

macro_worth_app = FastAPI(title="MacroWorth API", version="1.0.0")

macro_worth_app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

macro_worth_app.include_router(auth_router, prefix="/auth")
macro_worth_app.include_router(market_router, prefix="/market")
macro_worth_app.include_router(watchlist_router, prefix="/watchlist")
macro_worth_app.include_router(analyses_router, prefix="/analyses")


@macro_worth_app.get("/health/db")
async def health_db():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return {"status": "ok"}
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Database unavailable: {e}") from e


@macro_worth_app.get("/analyze_fund")
async def analyze_fund(
    isin_or_name: str = Query(..., description="ISIN or name of the fund to analyze"),
    use_cache: bool = Query(True, description="Use cached results when available"),
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    """Analyze an investment fund via the multi-phase ISIN research pipeline."""
    try:
        result = run_fund_research(isin_or_name, use_cache=use_cache)
        return persist_analysis_for_user(
            db,
            current_user,
            analysis_type="FUND",
            payload=result,
            fallback_title=isin_or_name.strip(),
            isin_or_name=isin_or_name,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing the fund: {str(e)}") from e


@macro_worth_app.get("/analyze_stock")
async def analyze_stock(
    ticker: str = Query(..., description="Ticker symbol of the stock to analyze"),
    use_cache: bool = Query(True, description="Use cached results when available"),
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    """Analyze a stock via the multi-phase ticker research pipeline."""
    try:
        result = run_stock_research(ticker, use_cache=use_cache)
        return persist_analysis_for_user(
            db,
            current_user,
            analysis_type="STOCK",
            payload=result,
            fallback_title=ticker.strip().upper(),
            ticker=ticker,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing the stock: {str(e)}") from e


@macro_worth_app.get("/compare")
async def compare(
    input_a: str = Query(..., description="First asset identifier (ticker, ISIN or name)"),
    input_b: str = Query(..., description="Second asset identifier (ticker, ISIN or name)"),
    use_cache: bool = Query(True, description="Use cached results when available"),
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    """Compare two assets of the same type (stocks or funds) with auto-detection."""
    try:
        result = run_element_comparison(input_a, input_b, use_cache=use_cache)
        return persist_analysis_for_user(
            db,
            current_user,
            analysis_type="COMPARISON",
            payload=result,
            fallback_title=f"{input_a.strip()} vs {input_b.strip()}",
            input_a=input_a,
            input_b=input_b,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error comparing assets: {str(e)}") from e


@macro_worth_app.get("/compare_stocks")
async def compare_stocks(
    input_a: str = Query(..., description="First stock ticker"),
    input_b: str = Query(..., description="Second stock ticker"),
    use_cache: bool = Query(True, description="Use cached results when available"),
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    """Compare two stocks side by side."""
    try:
        result = run_stock_comparison(input_a, input_b, use_cache=use_cache)
        return persist_analysis_for_user(
            db,
            current_user,
            analysis_type="COMPARISON",
            payload=result,
            fallback_title=f"{input_a.strip()} vs {input_b.strip()}",
            input_a=input_a,
            input_b=input_b,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error comparing stocks: {str(e)}") from e


@macro_worth_app.get("/compare_funds")
async def compare_funds(
    input_a: str = Query(..., description="First fund ISIN, ticker or name"),
    input_b: str = Query(..., description="Second fund ISIN, ticker or name"),
    use_cache: bool = Query(True, description="Use cached results when available"),
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    """Compare two ETFs side by side."""
    try:
        result = run_fund_comparison(input_a, input_b, use_cache=use_cache)
        return persist_analysis_for_user(
            db,
            current_user,
            analysis_type="COMPARISON",
            payload=result,
            fallback_title=f"{input_a.strip()} vs {input_b.strip()}",
            input_a=input_a,
            input_b=input_b,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error comparing funds: {str(e)}") from e

if __name__ == "__main__":
    uvicorn.run("main:macro_worth_app", host="127.0.0.1", port=8000, reload=True)
