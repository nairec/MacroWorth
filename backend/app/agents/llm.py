"""Shared Groq LLM client for report generation."""

from __future__ import annotations

import os
from typing import Any

from langchain_groq import ChatGroq

DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile"
DEFAULT_MAX_OUTPUT_TOKENS = 1_024


def get_llm() -> ChatGroq:
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise RuntimeError("GROQ_API_KEY must be set")

    return ChatGroq(
        model=os.getenv("GROQ_MODEL", DEFAULT_GROQ_MODEL),
        temperature=0.2,
        max_tokens=int(os.getenv("GROQ_MAX_OUTPUT_TOKENS", str(DEFAULT_MAX_OUTPUT_TOKENS))),
        api_key=api_key,
    )


def invoke_llm(llm: ChatGroq, prompt: str) -> str:
    response = llm.invoke(prompt)
    content = response.content if hasattr(response, "content") else str(response)
    return content.strip()


def get_llm_label() -> str:
    return os.getenv("GROQ_MODEL", DEFAULT_GROQ_MODEL)
