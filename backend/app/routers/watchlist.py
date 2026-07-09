from datetime import UTC, datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from core.database import get_db
from models.user import User
from schemas.market import MarketQuote
from schemas.watchlist import (
    WatchlistGroupCreate,
    WatchlistGroupResponse,
    WatchlistItemCreate,
    WatchlistItemResponse,
    WatchlistItemUpdate,
    WatchlistResponse,
)
from services.auth import get_current_user
from services.watchlist import (
    add_watchlist_item,
    build_watchlist_with_quotes,
    list_watchlist_items,
    remove_watchlist_item,
    update_watchlist_item_group,
)
from services.watchlist_groups import (
    create_watchlist_group,
    delete_watchlist_group,
    list_watchlist_groups,
)

router = APIRouter(tags=["watchlist"])


def _to_response_items(items: list[dict]) -> list[WatchlistItemResponse]:
    response_items: list[WatchlistItemResponse] = []
    for item in items:
        quote_data = item.get("quote")
        quote = MarketQuote.model_validate(quote_data) if quote_data else None
        response_items.append(
            WatchlistItemResponse(
                id=item["id"],
                symbol=item["symbol"],
                asset_type=item["asset_type"],
                display_name=item["display_name"],
                position=item["position"],
                group_id=item.get("group_id"),
                group_source=item.get("group_source") or "auto",
                detected_sector=item.get("detected_sector"),
                quote=quote,
            )
        )
    return response_items


@router.get("/groups", response_model=list[WatchlistGroupResponse])
def get_watchlist_groups(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[WatchlistGroupResponse]:
    groups = list_watchlist_groups(db, current_user.id)
    return [WatchlistGroupResponse.model_validate(group) for group in groups]


@router.post(
    "/groups",
    response_model=WatchlistGroupResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_group(
    payload: WatchlistGroupCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WatchlistGroupResponse:
    group = create_watchlist_group(db, current_user.id, payload.name)
    return WatchlistGroupResponse.model_validate(group)


@router.delete("/groups/{group_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_group(
    group_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    try:
        delete_watchlist_group(db, current_user.id, group_id)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("", response_model=WatchlistResponse)
async def get_watchlist(
    group_id: UUID | None = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WatchlistResponse:
    groups = list_watchlist_groups(db, current_user.id)
    items = list_watchlist_items(db, current_user.id, group_id=group_id)
    payload = await build_watchlist_with_quotes(items)
    return WatchlistResponse(
        groups=[WatchlistGroupResponse.model_validate(group) for group in groups],
        items=_to_response_items(payload),
        updated_at=datetime.now(UTC),
    )


@router.post("", response_model=WatchlistItemResponse, status_code=status.HTTP_201_CREATED)
async def create_watchlist_item(
    payload: WatchlistItemCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WatchlistItemResponse:
    try:
        item = await add_watchlist_item(db, current_user.id, payload.symbol)
    except ValueError as exc:
        message = str(exc)
        status_code = (
            status.HTTP_409_CONFLICT
            if "already" in message.lower()
            else status.HTTP_404_NOT_FOUND
        )
        raise HTTPException(status_code=status_code, detail=message) from exc

    quotes = await build_watchlist_with_quotes([item])
    response_item = _to_response_items(quotes)[0]
    return response_item


@router.patch("/{item_id}", response_model=WatchlistItemResponse)
async def patch_watchlist_item(
    item_id: UUID,
    payload: WatchlistItemUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WatchlistItemResponse:
    try:
        item = update_watchlist_item_group(
            db,
            current_user.id,
            item_id,
            payload.group_id,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    quotes = await build_watchlist_with_quotes([item])
    return _to_response_items(quotes)[0]


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_watchlist_item(
    item_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    try:
        remove_watchlist_item(db, current_user.id, item_id)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
