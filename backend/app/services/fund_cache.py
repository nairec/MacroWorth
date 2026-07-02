import json
import sqlite3
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

CACHE_TTL_HOURS = 24
DB_PATH = Path(__file__).resolve().parent.parent / "data" / "fund_cache.db"


def _ensure_db() -> None:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS fund_cache (
                cache_key TEXT PRIMARY KEY,
                payload TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        """)
        conn.commit()


def _cache_key(isin_or_input: str) -> str:
    return isin_or_input.strip().upper()


def get_cached(isin_or_input: str) -> dict[str, Any] | None:
    _ensure_db()
    key = _cache_key(isin_or_input)
    with sqlite3.connect(DB_PATH) as conn:
        row = conn.execute(
            "SELECT payload, created_at FROM fund_cache WHERE cache_key = ?",
            (key,),
        ).fetchone()
    if not row:
        return None

    payload_str, created_at = row
    created = datetime.fromisoformat(created_at)
    if datetime.utcnow() - created > timedelta(hours=CACHE_TTL_HOURS):
        delete_cached(isin_or_input)
        return None

    return json.loads(payload_str)


def set_cached(isin_or_input: str, payload: dict[str, Any]) -> None:
    _ensure_db()
    key = _cache_key(isin_or_input)
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            "INSERT OR REPLACE INTO fund_cache (cache_key, payload, created_at) VALUES (?, ?, ?)",
            (key, json.dumps(payload), datetime.utcnow().isoformat()),
        )
        conn.commit()


def delete_cached(isin_or_input: str) -> None:
    _ensure_db()
    key = _cache_key(isin_or_input)
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("DELETE FROM fund_cache WHERE cache_key = ?", (key,))
        conn.commit()
