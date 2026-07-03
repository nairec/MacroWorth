from pathlib import Path

from workflows.fund_research_graph import run_fund_research
from workflows.stock_research_graph import run_stock_research
from workflows.element_comparison_graph import run_element_comparison
from workflows.stock_comparison_graph import run_stock_comparison
from workflows.fund_comparison_graph import run_fund_comparison
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
import uvicorn
from dotenv import load_dotenv

from core.config import get_settings
from core.database import engine
from routers.auth import router as auth_router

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
):
    """Analyze an investment fund via the multi-phase ISIN research pipeline."""
    try:
        return run_fund_research(isin_or_name, use_cache=use_cache)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing the fund: {str(e)}")


@macro_worth_app.get("/analyze_stock")
async def analyze_stock(
    ticker: str = Query(..., description="Ticker symbol of the stock to analyze"),
    use_cache: bool = Query(True, description="Use cached results when available"),
):
    """Analyze a stock via the multi-phase ticker research pipeline."""
    try:
        return run_stock_research(ticker, use_cache=use_cache)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing the stock: {str(e)}")


@macro_worth_app.get("/compare")
async def compare(
    input_a: str = Query(..., description="First asset identifier (ticker, ISIN or name)"),
    input_b: str = Query(..., description="Second asset identifier (ticker, ISIN or name)"),
    use_cache: bool = Query(True, description="Use cached results when available"),
):
    """Compare two assets of the same type (stocks or funds) with auto-detection."""
    try:
        return run_element_comparison(input_a, input_b, use_cache=use_cache)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error comparing assets: {str(e)}")


@macro_worth_app.get("/compare_stocks")
async def compare_stocks(
    input_a: str = Query(..., description="First stock ticker"),
    input_b: str = Query(..., description="Second stock ticker"),
    use_cache: bool = Query(True, description="Use cached results when available"),
):
    """Compare two stocks side by side."""
    try:
        return run_stock_comparison(input_a, input_b, use_cache=use_cache)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error comparing stocks: {str(e)}")


@macro_worth_app.get("/compare_funds")
async def compare_funds(
    input_a: str = Query(..., description="First fund ISIN, ticker or name"),
    input_b: str = Query(..., description="Second fund ISIN, ticker or name"),
    use_cache: bool = Query(True, description="Use cached results when available"),
):
    """Compare two ETFs side by side."""
    try:
        return run_fund_comparison(input_a, input_b, use_cache=use_cache)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error comparing funds: {str(e)}")

if __name__ == "__main__":
    uvicorn.run("main:macro_worth_app", host="127.0.0.1", port=8000, reload=True)
