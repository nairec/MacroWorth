from typing import Any

from langgraph.graph import END, StateGraph

from schemas.api_response import build_comparison_api_response
from schemas.comparison import ComparisonState
from services.comparison_cache import get_cached, set_cached
from services.comparison_charts import build_price_comparison_chart
from services.etf_eligibility import get_eligibility_block_reason
from services.etf_fact_sheet import build_etf_fact_sheet, fact_sheet_to_structured_data
from services.fund_data_providers import fetch_api_data
from services.isin_resolver import is_valid_isin, normalize_input, resolve_identity
from services.price_history import fetch_price_history
from services.ticker_resolver import is_plausible_ticker, resolve_ticker


def _element_label(structured: dict[str, Any]) -> str:
    return structured.get("fund_name") or structured.get("ticker") or "Unknown Fund"


def _resolve_fund_identity(raw: str) -> tuple[str | None, dict[str, Any]]:
    normalized = normalize_input(raw)
    if is_valid_isin(normalized):
        return resolve_identity(raw)

    if is_plausible_ticker(normalized):
        stock_id = resolve_ticker(raw)
        ticker = stock_id.get("ticker") or stock_id.get("symbol")
        if ticker:
            return None, {
                "fund_name": stock_id.get("company_name") or ticker,
                "ticker": ticker,
                "symbol": stock_id.get("symbol") or ticker,
                "exch_code": stock_id.get("exch_code"),
                "security_type": stock_id.get("security_type") or "ETP",
                "fund_type": "ETF",
                "quote_type": stock_id.get("quote_type") or "ETF",
                "input_type": "ticker",
            }

    return resolve_identity(raw)


def _node_resolve(state: ComparisonState) -> dict[str, Any]:
    inputs = state["inputs"]
    identities: list[dict[str, Any]] = []
    isins: list[str | None] = []

    for raw in inputs:
        isin, identity = _resolve_fund_identity(raw)
        identities.append(identity)
        isins.append(isin)

    return {"identities": identities, "isins": isins, "errors": [], "elements": [], "charts": {}}


def _node_fetch(state: ComparisonState) -> dict[str, Any]:
    identities = state.get("identities", [])
    isins = state.get("isins", [])
    api_data_list: list[dict[str, Any]] = []
    price_histories: list[dict[str, Any]] = []

    for isin, identity in zip(isins, identities, strict=False):
        api_data_list.append(fetch_api_data(isin, identity))
        ticker = identity.get("ticker")
        history = fetch_price_history(ticker or "", identity.get("exch_code"), allow_etf=True)
        price_histories.append(history.get("price_history") or {})

    return {"api_data_list": api_data_list, "price_histories": price_histories}


def _node_gate(state: ComparisonState) -> dict[str, Any]:
    inputs = state.get("inputs", [])
    identities = state.get("identities", [])
    api_data_list = state.get("api_data_list", [])
    errors: list[str] = []

    for raw, identity, api_data in zip(inputs, identities, api_data_list, strict=False):
        block = get_eligibility_block_reason(identity, api_data)
        if block:
            errors.append(f"{raw}: {block}")

    return {"errors": errors}


def _route_after_gate(state: ComparisonState) -> str:
    if state.get("errors"):
        return "finalize"
    return "build"


def _node_build(state: ComparisonState) -> dict[str, Any]:
    inputs = state.get("inputs", [])
    identities = state.get("identities", [])
    isins = state.get("isins", [])
    api_data_list = state.get("api_data_list", [])
    price_histories = state.get("price_histories", [])

    elements: list[dict[str, Any]] = []
    chart_histories: list[dict[str, Any]] = []

    for index, (raw, isin, identity, api_data) in enumerate(
        zip(inputs, isins, identities, api_data_list, strict=False),
    ):
        fact_sheet = build_etf_fact_sheet(api_data, identity, isin)
        structured = fact_sheet_to_structured_data(fact_sheet)
        label = _element_label(structured)
        history = price_histories[index] if index < len(price_histories) else {}
        elements.append(
            {
                "input": raw,
                "label": label,
                "ticker": structured.get("ticker"),
                "isin": structured.get("isin"),
                "structured_data": structured,
                "price_history": history if history.get("dates") else None,
            }
        )

        if history.get("dates"):
            chart_histories.append(
                {
                    "id": f"asset_{index}",
                    "label": label,
                    "ticker": structured.get("ticker"),
                    "dates": history.get("dates", []),
                    "closes": history.get("closes", []),
                }
            )

    charts: dict[str, Any] = {}
    if len(chart_histories) >= 2:
        charts["price_comparison"] = build_price_comparison_chart(chart_histories)

    errors: list[str] = []
    if not charts.get("price_comparison"):
        errors.append("No se pudo construir el gráfico comparativo de precios.")

    return {"elements": elements, "charts": charts, "errors": state.get("errors", []) + errors}


def _node_finalize(state: ComparisonState) -> dict[str, Any]:
    errors = state.get("errors", [])
    elements = state.get("elements", [])
    charts = state.get("charts", {})
    status = not errors and len(elements) == 2 and bool(charts.get("price_comparison"))

    response = build_comparison_api_response(
        status=status,
        asset_type="fund",
        elements=elements,
        charts=charts,
        validation_errors=errors,
        from_cache=state.get("from_cache", False),
    )

    if not state.get("from_cache") and status:
        set_cached("fund", state["inputs"], response)

    return {"elements": elements, "charts": charts, "errors": errors}


def run_fund_comparison(
    input_a: str,
    input_b: str,
    *,
    use_cache: bool = True,
) -> dict[str, Any]:
    inputs = [input_a.strip(), input_b.strip()]

    if use_cache:
        cached = get_cached("fund", inputs)
        if cached:
            return build_comparison_api_response(
                status=bool(cached.get("status")),
                asset_type="fund",
                elements=cached.get("elements", []),
                charts=cached.get("charts", {}),
                validation_errors=cached.get("validation_errors", []),
                from_cache=True,
            )

    graph = StateGraph(ComparisonState)
    graph.add_node("resolve", _node_resolve)
    graph.add_node("fetch", _node_fetch)
    graph.add_node("gate", _node_gate)
    graph.add_node("build", _node_build)
    graph.add_node("finalize", _node_finalize)

    graph.set_entry_point("resolve")
    graph.add_edge("resolve", "fetch")
    graph.add_edge("fetch", "gate")
    graph.add_conditional_edges("gate", _route_after_gate, {"finalize": "finalize", "build": "build"})
    graph.add_edge("build", "finalize")
    graph.add_edge("finalize", END)

    final_state = graph.compile().invoke(
        {"inputs": inputs, "asset_type": "fund", "from_cache": False},
        {"recursion_limit": 12},
    )

    errors = final_state.get("errors", [])
    elements = final_state.get("elements", [])
    charts = final_state.get("charts", {})

    return build_comparison_api_response(
        status=not errors and len(elements) == 2 and bool(charts.get("price_comparison")),
        asset_type="fund",
        elements=elements,
        charts=charts,
        validation_errors=errors,
        from_cache=False,
    )
