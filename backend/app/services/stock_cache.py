import json
import sqlite3
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

CACHE_TTL_HOURS = 24
DB_PATH = Path(__file__).resolve().parent.parent / "data" / "stock_cache.db"


def _ensure_db() -> None:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS stock_cache (
                cache_key TEXT PRIMARY KEY,
                payload TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        """)
        conn.commit()


def _cache_key(ticker: str) -> str:
    return ticker.strip().upper()


def get_cached(ticker: str) -> dict[str, Any] | None:
    _ensure_db()
    key = _cache_key(ticker)
    with sqlite3.connect(DB_PATH) as conn:
        row = conn.execute(
            "SELECT payload, created_at FROM stock_cache WHERE cache_key = ?",
            (key,),
        ).fetchone()
    if not row:
        return None

    payload_str, created_at = row
    created = datetime.fromisoformat(created_at)
    if datetime.utcnow() - created > timedelta(hours=CACHE_TTL_HOURS):
        delete_cached(ticker)
        return None

    return json.loads(payload_str)


def set_cached(ticker: str, payload: dict[str, Any]) -> None:
    _ensure_db()
    key = _cache_key(ticker)
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            "INSERT OR REPLACE INTO stock_cache (cache_key, payload, created_at) VALUES (?, ?, ?)",
            (key, json.dumps(payload), datetime.utcnow().isoformat()),
        )
        conn.commit()


def delete_cached(ticker: str) -> None:
    _ensure_db()
    key = _cache_key(ticker)
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("DELETE FROM stock_cache WHERE cache_key = ?", (key,))
        conn.commit()
