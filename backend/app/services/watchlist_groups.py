import re
import uuid
from uuid import UUID

from sqlalchemy import func
from sqlalchemy.orm import Session

from models.watchlist_group import WatchlistGroup
from models.watchlist_item import WatchlistItem
from services.watchlist_group_classifier import FALLBACK_GROUP_SLUG, classify_group_slug

DEFAULT_GROUPS: list[dict[str, str | int | bool]] = [
    {"slug": "technology", "name": "Technology", "position": 0, "is_system": True},
    {"slug": "financials", "name": "Financials", "position": 1, "is_system": True},
    {"slug": "healthcare", "name": "Healthcare", "position": 2, "is_system": True},
    {"slug": "energy", "name": "Energy", "position": 3, "is_system": True},
    {"slug": "consumer", "name": "Consumer", "position": 4, "is_system": True},
    {"slug": "industrials", "name": "Industrials", "position": 5, "is_system": True},
    {"slug": "real-estate", "name": "Real Estate", "position": 6, "is_system": True},
    {"slug": "utilities", "name": "Utilities", "position": 7, "is_system": True},
    {"slug": "etfs", "name": "ETFs", "position": 8, "is_system": True},
    {"slug": "other", "name": "Other", "position": 9, "is_system": True},
]


def slugify_group_name(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.strip().lower()).strip("-")
    return slug[:64] or "group"


def seed_default_groups(db: Session, user_id: UUID) -> list[WatchlistGroup]:
    existing = (
        db.query(WatchlistGroup)
        .filter(WatchlistGroup.user_id == user_id)
        .count()
    )
    if existing:
        return list_watchlist_groups(db, user_id)

    groups: list[WatchlistGroup] = []
    for entry in DEFAULT_GROUPS:
        group = WatchlistGroup(
            user_id=user_id,
            slug=str(entry["slug"]),
            name=str(entry["name"]),
            position=int(entry["position"]),
            is_system=bool(entry["is_system"]),
        )
        db.add(group)
        groups.append(group)
    db.commit()
    for group in groups:
        db.refresh(group)
    return groups


def list_watchlist_groups(db: Session, user_id: UUID) -> list[WatchlistGroup]:
    return (
        db.query(WatchlistGroup)
        .filter(WatchlistGroup.user_id == user_id)
        .order_by(WatchlistGroup.position.asc(), WatchlistGroup.name.asc())
        .all()
    )


def get_group_by_slug(db: Session, user_id: UUID, slug: str) -> WatchlistGroup | None:
    return (
        db.query(WatchlistGroup)
        .filter(WatchlistGroup.user_id == user_id, WatchlistGroup.slug == slug)
        .first()
    )


def get_group_by_id(db: Session, user_id: UUID, group_id: UUID) -> WatchlistGroup | None:
    return (
        db.query(WatchlistGroup)
        .filter(WatchlistGroup.id == group_id, WatchlistGroup.user_id == user_id)
        .first()
    )


def resolve_group_for_classification(
    db: Session,
    user_id: UUID,
    *,
    asset_type: str,
    sector: str | None,
) -> tuple[WatchlistGroup, str | None]:
    groups = list_watchlist_groups(db, user_id)
    if not groups:
        groups = seed_default_groups(db, user_id)

    slug, detected_sector = classify_group_slug(asset_type=asset_type, sector=sector)
    group = next((g for g in groups if g.slug == slug), None)
    if group is None:
        group = get_group_by_slug(db, user_id, FALLBACK_GROUP_SLUG)
    if group is None:
        groups = seed_default_groups(db, user_id)
        group = get_group_by_slug(db, user_id, FALLBACK_GROUP_SLUG) or groups[0]
    return group, detected_sector


def create_watchlist_group(db: Session, user_id: UUID, name: str) -> WatchlistGroup:
    base_slug = slugify_group_name(name)
    slug = base_slug
    suffix = 2
    while get_group_by_slug(db, user_id, slug):
        slug = f"{base_slug}-{suffix}"[:64]
        suffix += 1

    max_position = (
        db.query(func.max(WatchlistGroup.position))
        .filter(WatchlistGroup.user_id == user_id)
        .scalar()
    )
    position = (max_position or -1) + 1

    group = WatchlistGroup(
        user_id=user_id,
        slug=slug,
        name=name.strip()[:64],
        position=position,
        is_system=False,
    )
    db.add(group)
    db.commit()
    db.refresh(group)
    return group


def delete_watchlist_group(db: Session, user_id: UUID, group_id: UUID) -> None:
    group = get_group_by_id(db, user_id, group_id)
    if group is None:
        raise LookupError("Watchlist group not found")
    if group.is_system:
        raise ValueError("System groups cannot be deleted")

    other_group = get_group_by_slug(db, user_id, FALLBACK_GROUP_SLUG)
    if other_group is None:
        seed_default_groups(db, user_id)
        other_group = get_group_by_slug(db, user_id, FALLBACK_GROUP_SLUG)

    (
        db.query(WatchlistItem)
        .filter(WatchlistItem.user_id == user_id, WatchlistItem.group_id == group.id)
        .update(
            {
                WatchlistItem.group_id: other_group.id if other_group else None,
                WatchlistItem.group_source: "manual",
            },
            synchronize_session=False,
        )
    )
    db.delete(group)
    db.commit()


def assign_item_group_auto(
    item: WatchlistItem,
    group: WatchlistGroup,
    detected_sector: str | None,
) -> None:
    item.group_id = group.id
    item.group_source = "auto"
    item.detected_sector = detected_sector


def assign_item_group_manual(item: WatchlistItem, group: WatchlistGroup) -> None:
    item.group_id = group.id
    item.group_source = "manual"
