from typing import Any

from langgraph.graph import END, StateGraph

from agents.fund_analyzer import normalize_top10_holdings, write_fund_report
from schemas.api_response import build_fund_api_response
from schemas.fund import FundResearchState
from services.etf_eligibility import (
    get_eligibility_block_reason,
    get_missing_api_fields,
)
from services.etf_fact_sheet import (
    build_etf_fact_sheet,
    fact_sheet_to_structured_data,
)
from services.fund_cache import get_cached, set_cached
from services.fund_data_providers import fetch_api_data
from services.isin_resolver import resolve_identity


def _node_resolve(state: FundResearchState) -> dict[str, Any]:
    raw = state["input"]
    isin, identity = resolve_identity(raw)
    return {
        "isin": isin,
        "identity": identity,
        "errors": [],
        "api_data": {},
        "fact_sheet": {},
        "merged_data": {},
        "field_metadata": {},
        "final_report": "",
        "sources": [],
        "phase": "etf",
    }


def _node_fetch_apis(state: FundResearchState) -> dict[str, Any]:
    isin = state.get("isin")
    identity = state.get("identity", {})
    api_fields = fetch_api_data(isin, identity)
    return {"api_data": api_fields}


def _node_gate(state: FundResearchState) -> dict[str, Any]:
    identity = state.get("identity", {})
    api_fields = state.get("api_data", {})
    block_reason = get_eligibility_block_reason(identity, api_fields)

    if block_reason:
        return {
            "phase": "phase2",
            "errors": [block_reason],
            "merged_data": {
                "isin": state.get("isin"),
                "fund_name": identity.get("fund_name"),
                "fund_type": identity.get("fund_type"),
            },
        }

    return {"phase": "etf"}


def _route_after_gate(state: FundResearchState) -> str:
    if state.get("phase") == "phase2":
        return "finalize"
    return "build_fact_sheet"


def _node_build_fact_sheet(state: FundResearchState) -> dict[str, Any]:
    isin = state.get("isin")
    identity = state.get("identity", {})
    api_fields = state.get("api_data", {})

    fact_sheet = build_etf_fact_sheet(api_fields, identity, isin)
    structured = normalize_top10_holdings(fact_sheet_to_structured_data(fact_sheet))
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


def _route_after_build(state: FundResearchState) -> str:
    if state.get("missing_fields"):
        return "finalize"
    return "write_report"


def _node_write_report(state: FundResearchState) -> dict[str, Any]:
    fact_sheet = state.get("fact_sheet", {})
    if not fact_sheet:
        return {}

    report = write_fund_report(fact_sheet)
    return {"final_report": report}


def _node_finalize(state: FundResearchState) -> dict[str, Any]:
    merged = normalize_top10_holdings(dict(state.get("merged_data", {})))
    missing = state.get("missing_fields") or get_missing_api_fields(merged)
    phase = state.get("phase", "etf")

    if phase == "phase2":
        errors = state.get("errors", [])
        response = build_fund_api_response(
            status=False,
            structured_data=merged,
            field_metadata=state.get("field_metadata", {}),
            validation_errors=errors,
            sources=[],
            final_report="",
            from_cache=state.get("from_cache", False),
        )
    else:
        errors = state.get("errors") or (
            [] if not missing else [f"Missing or empty field: '{f}'" for f in missing]
        )
        response = build_fund_api_response(
            status=not missing,
            structured_data=merged,
            field_metadata=state.get("field_metadata", {}),
            validation_errors=errors,
            sources=state.get("sources", []),
            final_report=state.get("final_report", ""),
            from_cache=state.get("from_cache", False),
        )

    if not state.get("from_cache"):
        set_cached(state["input"], response)

    return {
        "merged_data": merged,
        "field_metadata": response["field_metadata"],
        "sources": response["sources"],
        "final_report": response["final_report"],
    }


def run_fund_research(raw_input: str, *, use_cache: bool = True) -> dict[str, Any]:
    """Execute the ETF-only fund research pipeline (fase 1)."""
    if use_cache:
        cached = get_cached(raw_input)
        if cached:
            return build_fund_api_response(
                status=bool(cached.get("status")),
                structured_data=cached.get("structured_data"),
                field_metadata=cached.get("field_metadata"),
                validation_errors=cached.get("validation_errors"),
                sources=cached.get("sources"),
                final_report=cached.get("final_report", ""),
                from_cache=True,
            )

    graph = StateGraph(FundResearchState)

    graph.add_node("resolve", _node_resolve)
    graph.add_node("fetch_apis", _node_fetch_apis)
    graph.add_node("gate", _node_gate)
    graph.add_node("build_fact_sheet", _node_build_fact_sheet)
    graph.add_node("write_report", _node_write_report)
    graph.add_node("finalize", _node_finalize)

    graph.set_entry_point("resolve")
    graph.add_edge("resolve", "fetch_apis")
    graph.add_edge("fetch_apis", "gate")
    graph.add_conditional_edges("gate", _route_after_gate, {"finalize": "finalize", "build_fact_sheet": "build_fact_sheet"})
    graph.add_conditional_edges(
        "build_fact_sheet",
        _route_after_build,
        {"finalize": "finalize", "write_report": "write_report"},
    )
    graph.add_edge("write_report", "finalize")
    graph.add_edge("finalize", END)

    final_state = graph.compile().invoke(
        {"input": raw_input, "from_cache": False},
        {"recursion_limit": 15},
    )

    merged = normalize_top10_holdings(dict(final_state.get("merged_data", {})))
    missing = get_missing_api_fields(merged)
    phase = final_state.get("phase", "etf")

    if phase == "phase2":
        return build_fund_api_response(
            status=False,
            structured_data=merged,
            field_metadata=final_state.get("field_metadata", {}),
            validation_errors=final_state.get("errors", []),
            sources=[],
            final_report="",
            from_cache=False,
        )

    errors = final_state.get("errors") or (
        [] if not missing else [f"Missing or empty field: '{f}'" for f in missing]
    )

    return build_fund_api_response(
        status=not missing,
        structured_data=merged,
        field_metadata=final_state.get("field_metadata", {}),
        validation_errors=errors,
        sources=final_state.get("sources", []),
        final_report=final_state.get("final_report", ""),
        from_cache=False,
    )
