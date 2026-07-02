#!/usr/bin/env python3
"""Benchmark fund research via HTTP API or direct pipeline."""

from __future__ import annotations

import json
import os
import sys
import time
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "app"))

from schemas.fund import CRITICAL_FIELDS
from services.data_validator import get_missing_critical_fields
from services.isin_resolver import is_valid_isin, resolve_identity

API_BASE = os.getenv("MACROWORTH_API_URL", "http://127.0.0.1:8000")
REQUEST_TIMEOUT = 300.0

BENCHMARK_ISINS = [
    # EU
    "IE00B4L5Y983",
    "IE00B5BMR087",
    "IE00BK1PV551",
    "LU0274208692",
    "IE00B3RBWM25",
    "IE00BKM4GZ66",
    "IE00B4K48X80",
    "FR0010756096",
    "DE0005933931",
    "IE00BF4RFH31",
    # US
    "US9229083632",
    "US78462F1030",
    "US4642872000",
    "US9220428588",
    "US78463V1070",
    "US46432F3394",
    "US92189F1066",
    "US81369Y5069",
    "US78467Y1070",
    "US46090E1038",
]


def _summarize_response(out: dict) -> dict:
    structured = out.get("structured_data") or {}
    metadata = out.get("field_metadata") or {}
    missing = get_missing_critical_fields(structured)
    completeness = round(
        (len(CRITICAL_FIELDS) - len(missing)) / len(CRITICAL_FIELDS) * 100,
        1,
    )
    alloc_dates = [
        (metadata.get("sector_allocation") or {}).get("as_of_date"),
        (metadata.get("market_allocation") or {}).get("as_of_date"),
    ]
    return {
        "status": bool(out.get("status")),
        "fund_name": structured.get("fund_name"),
        "completeness_pct": completeness,
        "missing": missing,
        "sources_count": len(out.get("sources") or []),
        "from_cache": bool(out.get("from_cache")),
        "has_allocation_dates": any(alloc_dates),
        "validation_errors": out.get("validation_errors") or [],
    }


def run_resolution_benchmark() -> dict:
    results = []
    resolved = 0
    for isin in BENCHMARK_ISINS:
        _, identity = resolve_identity(isin)
        if identity.get("fund_name"):
            resolved += 1
        results.append({
            "isin": isin,
            "checksum_valid": is_valid_isin(isin),
            "fund_name": identity.get("fund_name"),
            "ticker": identity.get("ticker"),
            "exch_code": identity.get("exch_code"),
        })

    total = len(BENCHMARK_ISINS)
    return {
        "total": total,
        "identity_resolved": resolved,
        "identity_rate": round(resolved / total * 100, 1),
        "details": results,
    }


def run_api_benchmark() -> dict:
    """Call GET /analyze_fund for each ISIN (use_cache=false)."""
    results = []
    complete = 0
    fresh_allocations = 0
    errors = 0

    with httpx.Client(timeout=REQUEST_TIMEOUT) as client:
        for isin in BENCHMARK_ISINS:
            entry: dict = {"isin": isin}
            started = time.perf_counter()
            try:
                response = client.get(
                    f"{API_BASE}/analyze_fund",
                    params={"isin_or_name": isin, "use_cache": "false"},
                )
                elapsed = round(time.perf_counter() - started, 1)
                entry["elapsed_s"] = elapsed

                if response.status_code != 200:
                    entry["error"] = response.text[:500]
                    errors += 1
                else:
                    summary = _summarize_response(response.json())
                    entry.update(summary)
                    if summary["status"]:
                        complete += 1
                    if summary["has_allocation_dates"]:
                        fresh_allocations += 1
            except Exception as exc:
                entry["error"] = str(exc)
                entry["elapsed_s"] = round(time.perf_counter() - started, 1)
                errors += 1

            results.append(entry)
            print(f"  {isin}: {entry.get('status', 'ERR')} ({entry.get('elapsed_s', '?')}s)", flush=True)

    total = len(BENCHMARK_ISINS)
    return {
        "mode": "api",
        "api_base": API_BASE,
        "total": total,
        "complete": complete,
        "complete_rate": round(complete / total * 100, 1),
        "fresh_allocation_rate": round(fresh_allocations / total * 100, 1),
        "errors": errors,
        "details": results,
    }


def run_pipeline_benchmark() -> dict:
    """Run pipeline in-process (no HTTP)."""
    from dotenv import load_dotenv
    from workflows.fund_research_graph import run_fund_research

    load_dotenv(Path(__file__).resolve().parent.parent / ".env")

    results = []
    complete = 0
    fresh_allocations = 0

    for isin in BENCHMARK_ISINS:
        entry: dict = {"isin": isin}
        try:
            summary = _summarize_response(run_fund_research(isin, use_cache=False))
            entry.update(summary)
            if summary["status"]:
                complete += 1
            if summary["has_allocation_dates"]:
                fresh_allocations += 1
        except Exception as exc:
            entry["error"] = str(exc)
        results.append(entry)

    total = len(BENCHMARK_ISINS)
    return {
        "mode": "direct",
        "total": total,
        "complete": complete,
        "complete_rate": round(complete / total * 100, 1),
        "fresh_allocation_rate": round(fresh_allocations / total * 100, 1),
        "details": results,
    }


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "resolve"
    if mode == "full":
        report = run_api_benchmark()
    elif mode == "direct":
        report = run_pipeline_benchmark()
    else:
        report = run_resolution_benchmark()
    print(json.dumps(report, indent=2))
