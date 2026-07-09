from uuid import UUID

from sqlalchemy import func
from sqlalchemy.orm import Session

from models.watchlist_item import WatchlistItem
from services.market_quotes import fetch_quotes, validate_symbol
from services.ticker_resolver import normalize_ticker
from services.watchlist_group_classifier import fetch_symbol_sector
from services.watchlist_groups import (
    assign_item_group_auto,
    assign_item_group_manual,
    get_group_by_id,
    list_watchlist_groups,
    resolve_group_for_classification,
    seed_default_groups,
)

DEFAULT_WATCHLIST: list[dict[str, str | int]] = [
    {"symbol": "AAPL", "asset_type": "EQUITY", "position": 0},
    {"symbol": "MSFT", "asset_type": "EQUITY", "position": 1},
    {"symbol": "NVDA", "asset_type": "EQUITY", "position": 2},
    {"symbol": "SPY", "asset_type": "ETF", "position": 3},
    {"symbol": "QQQ", "asset_type": "ETF", "position": 4},
    {"symbol": "VWCE.DE", "asset_type": "ETF", "position": 5},
]


def seed_default_watchlist(db: Session, user_id: UUID) -> None:
    seed_default_groups(db, user_id)
    for entry in DEFAULT_WATCHLIST:
        symbol = str(entry["symbol"])
        asset_type = str(entry["asset_type"])
        sector = fetch_symbol_sector(symbol) if asset_type != "ETF" else None
        group, detected_sector = resolve_group_for_classification(
            db,
            user_id,
            asset_type=asset_type,
            sector=sector,
        )
        item = WatchlistItem(
            user_id=user_id,
            symbol=symbol,
            asset_type=asset_type,
            position=int(entry["position"]),
            group_id=group.id,
            group_source="auto",
            detected_sector=detected_sector,
        )
        db.add(item)
    db.commit()


def list_watchlist_items(
    db: Session,
    user_id: UUID,
    *,
    group_id: UUID | None = None,
) -> list[WatchlistItem]:
    query = db.query(WatchlistItem).filter(WatchlistItem.user_id == user_id)
    if group_id is not None:
        query = query.filter(WatchlistItem.group_id == group_id)
    return query.order_by(
        WatchlistItem.position.asc(),
        WatchlistItem.created_at.asc(),
    ).all()


async def add_watchlist_item(db: Session, user_id: UUID, symbol: str) -> WatchlistItem:
    normalized = normalize_ticker(symbol)
    existing = (
        db.query(WatchlistItem)
        .filter(WatchlistItem.user_id == user_id, WatchlistItem.symbol == normalized)
        .first()
    )
    if existing:
        raise ValueError("Symbol already in watchlist")

    quote = await validate_symbol(normalized)
    asset_type = str(quote.get("asset_type") or "EQUITY")
    sector = fetch_symbol_sector(normalized) if asset_type != "ETF" else None
    group, detected_sector = resolve_group_for_classification(
        db,
        user_id,
        asset_type=asset_type,
        sector=sector,
    )

    max_position = (
        db.query(func.max(WatchlistItem.position))
        .filter(WatchlistItem.user_id == user_id)
        .scalar()
    )
    position = (max_position or -1) + 1

    item = WatchlistItem(
        user_id=user_id,
        symbol=normalized,
        asset_type=asset_type,
        display_name=quote.get("name"),
        position=position,
        group_id=group.id,
        group_source="auto",
        detected_sector=detected_sector,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


def remove_watchlist_item(db: Session, user_id: UUID, item_id: UUID) -> None:
    item = (
        db.query(WatchlistItem)
        .filter(WatchlistItem.id == item_id, WatchlistItem.user_id == user_id)
        .first()
    )
    if item is None:
        raise LookupError("Watchlist item not found")
    db.delete(item)
    db.commit()


def update_watchlist_item_group(
    db: Session,
    user_id: UUID,
    item_id: UUID,
    group_id: UUID,
) -> WatchlistItem:
    item = (
        db.query(WatchlistItem)
        .filter(WatchlistItem.id == item_id, WatchlistItem.user_id == user_id)
        .first()
    )
    if item is None:
        raise LookupError("Watchlist item not found")

    group = get_group_by_id(db, user_id, group_id)
    if group is None:
        raise ValueError("Watchlist group not found")

    assign_item_group_manual(item, group)
    db.commit()
    db.refresh(item)
    return item


async def build_watchlist_with_quotes(items: list[WatchlistItem]) -> list[dict]:
    quotes = await fetch_quotes([item.symbol for item in items])
    quotes_by_symbol = {quote["symbol"]: quote for quote in quotes}
    payload: list[dict] = []
    for item in items:
        payload.append(
            {
                "id": item.id,
                "symbol": item.symbol,
                "asset_type": item.asset_type,
                "display_name": item.display_name,
                "position": item.position,
                "group_id": item.group_id,
                "group_source": item.group_source,
                "detected_sector": item.detected_sector,
                "quote": quotes_by_symbol.get(item.symbol),
            }
        )
    return payload
