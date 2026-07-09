import json
from typing import Any

from agents.llm import get_llm, invoke_llm
from services.etf_fact_sheet import fact_sheet_json


def _build_report_prompt(fact_sheet: dict[str, Any]) -> str:
    return f"""Eres un analista financiero. Redacta un informe breve en español sobre este ETF.

REGLAS ESTRICTAS:
- Usa ÚNICAMENTE los datos del JSON de abajo. No inventes cifras ni añadas datos externos.
- No extraigas ni interpretes documentos PDF ni páginas web; todos los números ya están validados en el JSON.
- Estructura el informe en secciones: Resumen, Básicos, Cartera, Allocations (sectores y países), Riesgo y Rendimiento.
- Menciona el TER, tamaño del fondo, top holdings y las principales concentraciones sectoriales/geográficas cuando existan.
- Si un campo es null o una lista está vacía, omítelo sin especular.
- Tono profesional, 250-400 palabras.

FACT SHEET (JSON determinista):
{fact_sheet_json(fact_sheet)}
"""


def write_fund_report(fact_sheet: dict[str, Any]) -> str:
    """Generate a narrative report from the deterministic fact-sheet JSON only."""
    if not fact_sheet:
        return ""

    prompt = _build_report_prompt(fact_sheet)

    try:
        return invoke_llm(get_llm(), prompt)
    except Exception:
        return _fallback_report_from_json(fact_sheet)


def _fallback_report_from_json(fact_sheet: dict[str, Any]) -> str:
    """Minimal template report when the LLM is unavailable."""
    basics = fact_sheet.get("basics", {})
    name = basics.get("fund_name") or basics.get("ticker") or "ETF"
    lines = [f"Informe automático — {name}", ""]
    if basics.get("management_fee"):
        lines.append(f"TER: {basics['management_fee']}")
    portfolio = fact_sheet.get("portfolio", {})
    if portfolio.get("number_of_holdings"):
        lines.append(f"Posiciones: {portfolio['number_of_holdings']}")
    lines.append("")
    lines.append(json.dumps(fact_sheet, indent=2, ensure_ascii=False, default=str))
    return "\n".join(lines)


def normalize_top10_holdings(data: dict[str, Any]) -> dict[str, Any]:
    raw = data.get("top_10_holdings")
    if not isinstance(raw, list):
        return data
    normalised: list[str] = []
    for item in raw:
        if isinstance(item, str):
            normalised.append(item)
        elif isinstance(item, dict):
            name = item.get("name") or item.get("company") or item.get("holding")
            if name:
                normalised.append(str(name))
    data["top_10_holdings"] = normalised
    return data
