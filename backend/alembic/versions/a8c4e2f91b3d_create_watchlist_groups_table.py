"""create watchlist groups table

Revision ID: a8c4e2f91b3d
Revises: f54019321867
Create Date: 2026-07-07 18:45:00.000000

"""
from typing import Sequence, Union
import uuid

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "a8c4e2f91b3d"
down_revision: Union[str, Sequence[str], None] = "f54019321867"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

DEFAULT_GROUPS = [
    ("technology", "Technology", 0),
    ("financials", "Financials", 1),
    ("healthcare", "Healthcare", 2),
    ("energy", "Energy", 3),
    ("consumer", "Consumer", 4),
    ("industrials", "Industrials", 5),
    ("real-estate", "Real Estate", 6),
    ("utilities", "Utilities", 7),
    ("etfs", "ETFs", 8),
    ("other", "Other", 9),
]

TECH_SYMBOLS = {"AAPL", "MSFT", "NVDA"}


def upgrade() -> None:
    op.create_table(
        "watchlist_groups",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("slug", sa.String(length=64), nullable=False),
        sa.Column("name", sa.String(length=64), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("is_system", sa.Boolean(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "slug", name="uq_watchlist_group_user_slug"),
    )
    op.create_index(
        op.f("ix_watchlist_groups_user_id"),
        "watchlist_groups",
        ["user_id"],
        unique=False,
    )

    op.add_column("watchlist_items", sa.Column("group_id", sa.UUID(), nullable=True))
    op.add_column(
        "watchlist_items",
        sa.Column("group_source", sa.String(length=8), server_default="auto", nullable=False),
    )
    op.add_column(
        "watchlist_items",
        sa.Column("detected_sector", sa.String(length=128), nullable=True),
    )
    op.create_index(
        op.f("ix_watchlist_items_group_id"),
        "watchlist_items",
        ["group_id"],
        unique=False,
    )
    op.create_foreign_key(
        "fk_watchlist_items_group_id",
        "watchlist_items",
        "watchlist_groups",
        ["group_id"],
        ["id"],
        ondelete="SET NULL",
    )

    conn = op.get_bind()
    users = conn.execute(sa.text("SELECT id FROM users")).fetchall()
    for (user_id,) in users:
        group_ids: dict[str, uuid.UUID] = {}
        for slug, name, position in DEFAULT_GROUPS:
            group_id = uuid.uuid4()
            group_ids[slug] = group_id
            conn.execute(
                sa.text(
                    """
                    INSERT INTO watchlist_groups (id, user_id, slug, name, position, is_system)
                    VALUES (:id, :user_id, :slug, :name, :position, true)
                    """
                ),
                {
                    "id": group_id,
                    "user_id": user_id,
                    "slug": slug,
                    "name": name,
                    "position": position,
                },
            )

        items = conn.execute(
            sa.text(
                "SELECT id, symbol, asset_type FROM watchlist_items WHERE user_id = :user_id"
            ),
            {"user_id": user_id},
        ).fetchall()

        for item_id, symbol, asset_type in items:
            if (asset_type or "").upper() == "ETF":
                group_slug = "etfs"
                detected_sector = None
            elif symbol in TECH_SYMBOLS:
                group_slug = "technology"
                detected_sector = "Technology"
            else:
                group_slug = "other"
                detected_sector = None

            conn.execute(
                sa.text(
                    """
                    UPDATE watchlist_items
                    SET group_id = :group_id,
                        group_source = 'auto',
                        detected_sector = :detected_sector
                    WHERE id = :item_id
                    """
                ),
                {
                    "group_id": group_ids[group_slug],
                    "detected_sector": detected_sector,
                    "item_id": item_id,
                },
            )


def downgrade() -> None:
    op.drop_constraint("fk_watchlist_items_group_id", "watchlist_items", type_="foreignkey")
    op.drop_index(op.f("ix_watchlist_items_group_id"), table_name="watchlist_items")
    op.drop_column("watchlist_items", "detected_sector")
    op.drop_column("watchlist_items", "group_source")
    op.drop_column("watchlist_items", "group_id")
    op.drop_index(op.f("ix_watchlist_groups_user_id"), table_name="watchlist_groups")
    op.drop_table("watchlist_groups")
