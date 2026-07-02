from typing import Any

from langgraph.graph import END, StateGraph

from agents.stock_analyzer import write_stock_report
from schemas.api_response import build_stock_api_response
from schemas.stock import StockResearchState
from services.stock_cache import get_cached, set_cached
from services.stock_data_providers import fetch_stock_api_data
from services.stock_eligibility import (
    get_eligibility_block_reason,
    get_missing_api_fields,
)
from services.stock_fact_sheet import (
    build_stock_fact_sheet,
    fact_sheet_to_structured_data,
)
from services.stock_market_research import gather_stock_market_research
from services.ticker_resolver import resolve_ticker


def _merge_sources(api_sources: list[str], market_research: dict[str, Any]) -> list[str]:
    web_urls = [c.get("url", "") for c in market_research.get("citations", []) if c.get("url")]
    merged: list[str] = []
    seen: set[str] = set()
    for source in [*api_sources, *web_urls]:
        if source and source not in seen:
            seen.add(source)
            merged.append(source)
    return merged


def _node_resolve(state: StockResearchState) -> dict[str, Any]:
    identity = resolve_ticker(state["input"])
    return {
        "identity": identity,
        "errors": [],
        "api_data": {},
        "fact_sheet": {},
        "merged_data": {},
        "field_metadata": {},
        "final_report": "",
        "sources": [],
        "phase": "stock",
        "charts": {},
        "market_research": {},
    }


def _node_fetch_apis(state: StockResearchState) -> dict[str, Any]:
    identity = state.get("identity", {})
    api_fields, charts = fetch_stock_api_data(identity)
    return {"api_data": api_fields, "charts": charts}


def _node_gate(state: StockResearchState) -> dict[str, Any]:
    identity = state.get("identity", {})
    api_fields = state.get("api_data", {})
    block_reason = get_eligibility_block_reason(identity, api_fields)

    if block_reason:
        flat = {k: meta.get("value") for k, meta in api_fields.items() if meta.get("value") is not None}
        return {
            "phase": "blocked",
            "errors": [block_reason],
            "merged_data": {
                "ticker": identity.get("ticker") or identity.get("symbol"),
                "company_name": identity.get("company_name") or flat.get("company_name"),
                "quote_type": flat.get("quote_type") or identity.get("quote_type"),
            },
        }

    return {"phase": "stock"}


def _route_after_gate(state: StockResearchState) -> str:
    if state.get("phase") == "blocked":
        return "finalize"
    return "build_fact_sheet"


def _node_build_fact_sheet(state: StockResearchState) -> dict[str, Any]:
    identity = state.get("identity", {})
    api_fields = state.get("api_data", {})

    fact_sheet = build_stock_fact_sheet(api_fields, identity)
    structured = fact_sheet_to_structured_data(fact_sheet)
    missing = get_missing_api_fields(structured)

    sources = sorted({meta.get("source", "") for meta in api_fields.values() if meta.get("source")})

    return {
        "fact_sheet": fact_sheet,
        "merged_data": structured,
        "field_metadata": api_fields,
        "missing_fields": missing,
        "sources": sources,
        "errors": [] if not missing else [f"Missing or empty field: '{f}'" for f in missing],
    }


def _route_after_build(state: StockResearchState) -> str:
    if state.get("missing_fields"):
        return "finalize"
    return "research_market"


def _node_research_market(state: StockResearchState) -> dict[str, Any]:
    fact_sheet = state.get("fact_sheet", {})
    if not fact_sheet:
        return {"market_research": {}}

    try:
        market_research = gather_stock_market_research(fact_sheet)
    except Exception:
        market_research = {"queries": [], "citations": [], "context_text": ""}

    api_sources = state.get("sources", [])
    return {
        "market_research": market_research,
        "sources": _merge_sources(api_sources, market_research),
    }


def _node_write_report(state: StockResearchState) -> dict[str, Any]:
    fact_sheet = state.get("fact_sheet", {})
    if not fact_sheet:
        return {}

    report = write_stock_report(fact_sheet, state.get("market_research"))
    return {"final_report": report}


def _node_finalize(state: StockResearchState) -> dict[str, Any]:
    merged = dict(state.get("merged_data", {}))
    missing = state.get("missing_fields") or get_missing_api_fields(merged)
    phase = state.get("phase", "stock")
    market_research = state.get("market_research", {})

    if phase == "blocked":
        errors = state.get("errors", [])
        response = build_stock_api_response(
            status=False,
            structured_data=merged,
            field_metadata=state.get("field_metadata", {}),
            validation_errors=errors,
            sources=[],
            final_report="",
            from_cache=state.get("from_cache", False),
            charts={},
            market_research={},
        )
    else:
        errors = state.get("errors") or (
            [] if not missing else [f"Missing or empty field: '{f}'" for f in missing]
        )
        response = build_stock_api_response(
            status=not missing,
            structured_data=merged,
            field_metadata=state.get("field_metadata", {}),
            validation_errors=errors,
            sources=state.get("sources", []),
            final_report=state.get("final_report", ""),
            from_cache=state.get("from_cache", False),
            charts=state.get("charts", {}),
            market_research=market_research,
        )

    if not state.get("from_cache"):
        set_cached(state["input"], response)

    return {
        "merged_data": merged,
        "field_metadata": response["field_metadata"],
        "sources": response["sources"],
        "final_report": response["final_report"],
        "charts": response.get("charts", {}),
        "market_research": response.get("market_research", {}),
    }


def run_stock_research(raw_input: str, *, use_cache: bool = True) -> dict[str, Any]:
    """Execute the listed-equity stock research pipeline."""
    if use_cache:
        cached = get_cached(raw_input)
        if cached:
            return build_stock_api_response(
                status=bool(cached.get("status")),
                structured_data=cached.get("structured_data"),
                field_metadata=cached.get("field_metadata"),
                validation_errors=cached.get("validation_errors"),
                sources=cached.get("sources"),
                final_report=cached.get("final_report", ""),
                from_cache=True,
                charts=cached.get("charts", {}),
                market_research=cached.get("market_research", {}),
            )

    graph = StateGraph(StockResearchState)

    graph.add_node("resolve", _node_resolve)
    graph.add_node("fetch_apis", _node_fetch_apis)
    graph.add_node("gate", _node_gate)
    graph.add_node("build_fact_sheet", _node_build_fact_sheet)
    graph.add_node("research_market", _node_research_market)
    graph.add_node("write_report", _node_write_report)
    graph.add_node("finalize", _node_finalize)

    graph.set_entry_point("resolve")
    graph.add_edge("resolve", "fetch_apis")
    graph.add_edge("fetch_apis", "gate")
    graph.add_conditional_edges(
        "gate",
        _route_after_gate,
        {"finalize": "finalize", "build_fact_sheet": "build_fact_sheet"},
    )
    graph.add_conditional_edges(
        "build_fact_sheet",
        _route_after_build,
        {"finalize": "finalize", "research_market": "research_market"},
    )
    graph.add_edge("research_market", "write_report")
    graph.add_edge("write_report", "finalize")
    graph.add_edge("finalize", END)

    final_state = graph.compile().invoke(
        {"input": raw_input, "from_cache": False},
        {"recursion_limit": 15},
    )

    merged = dict(final_state.get("merged_data", {}))
    missing = get_missing_api_fields(merged)
    phase = final_state.get("phase", "stock")

    if phase == "blocked":
        return build_stock_api_response(
            status=False,
            structured_data=merged,
            field_metadata=final_state.get("field_metadata", {}),
            validation_errors=final_state.get("errors", []),
            sources=[],
            final_report="",
            from_cache=False,
            charts={},
            market_research={},
        )

    errors = final_state.get("errors") or (
        [] if not missing else [f"Missing or empty field: '{f}'" for f in missing]
    )

    return build_stock_api_response(
        status=not missing,
        structured_data=merged,
        field_metadata=final_state.get("field_metadata", {}),
        validation_errors=errors,
        sources=final_state.get("sources", []),
        final_report=final_state.get("final_report", ""),
        from_cache=False,
        charts=final_state.get("charts", {}),
        market_research=final_state.get("market_research", {}),
    )
