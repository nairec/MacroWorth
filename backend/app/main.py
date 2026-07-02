from pathlib import Path

from workflows.fund_research_graph import run_fund_research
from workflows.stock_research_graph import run_stock_research
from fastapi import FastAPI, HTTPException, Query
import uvicorn
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

macro_worth_app = FastAPI(title="MacroWorth API", version="1.0.0")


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

if __name__ == "__main__":
    uvicorn.run("main:macro_worth_app", host="127.0.0.1", port=8000, reload=True)
