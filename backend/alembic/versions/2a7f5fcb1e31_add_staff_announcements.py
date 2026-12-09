"""Add staff announcements and link notifications to their source.

Revision ID: 2a7f5fcb1e31
Revises: e7b5a4c9d301
Create Date: 2026-12-08
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "2a7f5fcb1e31"
down_revision: Union[str, None] = "e7b5a4c9d301"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "announcements",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("creator_user_id", sa.Integer(), nullable=True),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("audience_type", sa.String(length=30), nullable=False),
        sa.Column("audience_role_name", sa.String(length=50), nullable=True),
        sa.Column("audience_event_id", sa.Integer(), nullable=True),
        sa.Column("recipient_count", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["creator_user_id"], ["users.id"], ondelete="SET NULL"
        ),
        sa.ForeignKeyConstraint(
            ["audience_event_id"], ["events.id"], ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_announcements_id", "announcements", ["id"], unique=False)
    op.create_index(
        "ix_announcements_creator_user_id",
        "announcements",
        ["creator_user_id"],
        unique=False,
    )
    op.create_index(
        "ix_announcements_audience_event_id",
        "announcements",
        ["audience_event_id"],
        unique=False,
    )

    with op.batch_alter_table("notifications") as batch_op:
        batch_op.add_column(sa.Column("announcement_id", sa.Integer(), nullable=True))
        batch_op.create_foreign_key(
            "fk_notifications_announcement_id_announcements",
            "announcements",
            ["announcement_id"],
            ["id"],
            ondelete="SET NULL",
        )
        batch_op.create_index(
            "ix_notifications_announcement_id", ["announcement_id"], unique=False
        )


def downgrade() -> None:
    with op.batch_alter_table("notifications") as batch_op:
        batch_op.drop_index("ix_notifications_announcement_id")
        batch_op.drop_constraint(
            "fk_notifications_announcement_id_announcements", type_="foreignkey"
        )
        batch_op.drop_column("announcement_id")

    op.drop_index("ix_announcements_audience_event_id", table_name="announcements")
    op.drop_index("ix_announcements_creator_user_id", table_name="announcements")
    op.drop_index("ix_announcements_id", table_name="announcements")
    op.drop_table("announcements")
