import json
import os
from typing import Any

from langchain_ollama import ChatOllama

from services.stock_fact_sheet import fact_sheet_json

# Skip the summarization LLM call when context is already short enough.
SUMMARIZE_MIN_CHARS = 2_500
LLM_NUM_CTX = 8_192


def _get_llm() -> ChatOllama:
    base_url = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
    if base_url.endswith("/v1"):
        base_url = base_url[:-3]
    return ChatOllama(
        model=os.getenv("OLLAMA_MODEL", "llama3.1:8b"),
        temperature=0.2,
        num_ctx=LLM_NUM_CTX,
        base_url=base_url,
    )


def _invoke_llm(llm: ChatOllama, prompt: str) -> str:
    response = llm.invoke(prompt)
    content = response.content if hasattr(response, "content") else str(response)
    return content.strip()


def _build_summarize_prompt(context_text: str, news_count: int) -> str:
    return f"""Eres un analista financiero. Condensa el siguiente contexto web sobre una acción cotizada.

REGLAS ESTRICTAS:
- Conserva TODOS los índices de cita [1], [2], etc. al mencionar hechos concretos.
- Organiza en dos secciones: "Noticias recientes" y "Contexto de mercado".
- Incluye fechas, nombres propios y cifras que aparezcan en las fuentes (no inventes datos).
- Prioriza: resultados, guidance, movimientos de precio, sentimiento de inversores, competencia y riesgos.
- No añadas opiniones ni información que no esté en el material.
- Máximo 550 palabras. Hay {news_count} noticias en el material original.

MATERIAL WEB:
{context_text}
"""


def _summarize_web_context(
    llm: ChatOllama,
    context_text: str,
    *,
    news_count: int,
) -> str:
    """Step 1: condense web research while preserving citation indices."""
    if not context_text:
        return ""
    if len(context_text) < SUMMARIZE_MIN_CHARS:
        return context_text

    try:
        summary = _invoke_llm(llm, _build_summarize_prompt(context_text, news_count))
        return summary or context_text
    except Exception:
        return context_text


def _build_report_prompt(
    fact_sheet: dict[str, Any],
    web_context: str,
    *,
    news_count: int,
) -> str:
    has_web_context = bool(web_context)

    web_rules = ""
    web_section = ""
    if has_web_context:
        web_rules = f"""
- Incorpora las NOTICIAS RECIENTES y el contexto de mercado para explicar expectativas, miedos de inversores, oportunidades, competencia y decisiones recientes.
- Relaciona explícitamente noticias y contexto con las cifras del fact sheet (valoración, márgenes, rendimiento, capitalización).
- Si una noticia explica movimientos de precio o cambios de expectativas, contrástalo con P/E, rendimiento o márgenes cuando sea pertinente.
- Cita las fuentes en el texto como [1], [2], etc. según el índice del contexto ({news_count} noticias recientes incluidas).
- No inventes noticias ni cifras que no aparezcan en el fact sheet o en el contexto web.
- Incluye secciones breves: "Noticias recientes" y "Contexto de mercado", ambas con citas."""
        web_section = f"""
CONTEXTO WEB (resumen con índices de cita entre corchetes):
{web_context}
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

    research = market_research or {}
    context_text = research.get("context_text") or ""
    news_count = len(research.get("news") or [])

    llm = _get_llm()

    web_context = _summarize_web_context(
        llm,
        context_text,
        news_count=news_count,
    )

    prompt = _build_report_prompt(
        fact_sheet,
        web_context,
        news_count=news_count,
    )

    try:
        return _invoke_llm(llm, prompt)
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
