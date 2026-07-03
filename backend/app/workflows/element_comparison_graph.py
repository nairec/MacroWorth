from typing import Any

from schemas.api_response import build_comparison_api_response
from services.asset_classifier import classify_comparison_inputs
from workflows.fund_comparison_graph import run_fund_comparison
from workflows.stock_comparison_graph import run_stock_comparison


def run_element_comparison(
    input_a: str,
    input_b: str,
    *,
    use_cache: bool = True,
) -> dict[str, Any]:
    """Route comparison to stock or fund pipeline based on input classification."""

    kind, error = classify_comparison_inputs(input_a, input_b)
    if error:
        return build_comparison_api_response(
            status=False,
            asset_type=kind if kind in ("stock", "fund") else "unknown",
            validation_errors=[error],
            from_cache=False,
        )

    if kind == "stock":
        return run_stock_comparison(input_a, input_b, use_cache=use_cache)
    if kind == "fund":
        return run_fund_comparison(input_a, input_b, use_cache=use_cache)

    return build_comparison_api_response(
        status=False,
        asset_type="unknown",
        validation_errors=["No se pudo determinar el tipo de activo a comparar."],
        from_cache=False,
    )
