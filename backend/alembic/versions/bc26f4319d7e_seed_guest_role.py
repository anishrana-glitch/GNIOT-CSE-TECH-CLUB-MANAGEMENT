"""Ensure the Guest role exists after schema migration.

Revision ID: bc26f4319d7e
Revises: 91d4f06ac8b2
Create Date: 2026-12-15
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "bc26f4319d7e"
down_revision: Union[str, None] = "91d4f06ac8b2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    roles = sa.table(
        "roles",
        sa.column("name", sa.String(length=50)),
        sa.column("description", sa.Text()),
    )
    guest_exists = bind.execute(
        sa.select(roles.c.name).where(roles.c.name == "guest")
    ).first()
    if not guest_exists:
        op.bulk_insert(
            roles,
            [
                {
                    "name": "guest",
                    "description": "Registered account without verified GNIOT student email",
                }
            ],
        )


def downgrade() -> None:
    pass
