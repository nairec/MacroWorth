import json
import os
from typing import Any

from langchain_ollama import ChatOllama

from services.stock_fact_sheet import fact_sheet_json
from services.stock_market_research import market_research_json


def _get_llm() -> ChatOllama:
    base_url = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
    if base_url.endswith("/v1"):
        base_url = base_url[:-3]
    return ChatOllama(
        model=os.getenv("OLLAMA_MODEL", "llama3.1:8b"),
        temperature=0.2,
        num_ctx=16384,
        base_url=base_url,
    )


def _build_report_prompt(
    fact_sheet: dict[str, Any],
    market_research: dict[str, Any] | None = None,
) -> str:
    research = market_research or {}
    citations = research.get("citations") or []
    context_text = research.get("context_text") or ""
    has_web_context = bool(context_text and citations)

    web_rules = ""
    web_section = ""
    if has_web_context:
        news_count = len(research.get("news") or [])
        web_rules = f"""
- Incorpora las NOTICIAS RECIENTES y el contexto de mercado para explicar expectativas, miedos de inversores, oportunidades, competencia y decisiones recientes.
- Relaciona explícitamente noticias y contexto con las cifras del fact sheet (valoración, márgenes, rendimiento, capitalización).
- Si una noticia explica movimientos de precio o cambios de expectativas, contrástalo con P/E, rendimiento o márgenes cuando sea pertinente.
- Cita las fuentes en el texto como [1], [2], etc. según el índice del contexto ({news_count} noticias recientes incluidas).
- No inventes noticias ni cifras que no aparezcan en el fact sheet o en el contexto web.
- Incluye secciones breves: "Noticias recientes" y "Contexto de mercado", ambas con citas."""
        web_section = f"""
CONTEXTO WEB (noticias + mercado — índice entre corchetes):
{context_text}

METADATOS DE CITAS:
{market_research_json({
    "citations": citations,
    "news": research.get("news", []),
    "news_queries": research.get("news_queries", []),
    "market_queries": research.get("market_queries", []),
    "retrieved_at": research.get("retrieved_at"),
})}
"""

    return f"""Eres un analista financiero. Redacta un informe breve en español sobre esta acción cotizada.

REGLAS ESTRICTAS:
- Los números financieros deben salir ÚNICAMENTE del JSON del fact sheet. No inventes cifras.
- Estructura el informe en secciones: Resumen, Perfil, Valoración, Fundamentales, Riesgo y Rendimiento.
- Menciona sector, capitalización, márgenes y ratios de valoración (P/E, P/B) cuando existan.
- Si un campo del fact sheet es null, omítelo sin especular.
- Tono profesional, 300-450 palabras.{web_rules}

FACT SHEET (JSON determinista — única fuente de cifras):
{fact_sheet_json(fact_sheet)}
{web_section}
"""


def write_stock_report(
    fact_sheet: dict[str, Any],
    market_research: dict[str, Any] | None = None,
) -> str:
    """Generate a narrative report from the fact sheet and optional web market context."""
    if not fact_sheet:
        return ""

    llm = _get_llm()
    prompt = _build_report_prompt(fact_sheet, market_research)

    try:
        response = llm.invoke(prompt)
        content = response.content if hasattr(response, "content") else str(response)
        return content.strip()
    except Exception:
        return _fallback_report_from_json(fact_sheet, market_research)


def _fallback_report_from_json(
    fact_sheet: dict[str, Any],
    market_research: dict[str, Any] | None = None,
) -> str:
    profile = fact_sheet.get("profile", {})
    name = profile.get("company_name") or profile.get("ticker") or "Acción"
    lines = [f"Informe automático — {name}", ""]
    valuation = fact_sheet.get("valuation", {})
    if valuation.get("market_cap_millions"):
        lines.append(f"Capitalización: ${valuation['market_cap_millions']}M")
    if valuation.get("price_earnings_ratio"):
        lines.append(f"P/E: {valuation['price_earnings_ratio']}")

    research = market_research or {}
    if research.get("context_text"):
        lines.extend(["", "Contexto de mercado (fuentes web):", research["context_text"][:2000]])

    lines.extend(["", json.dumps(fact_sheet, indent=2, ensure_ascii=False, default=str)])
    return "\n".join(lines)
