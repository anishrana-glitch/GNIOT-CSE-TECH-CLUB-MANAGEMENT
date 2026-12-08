"""Add a unique College ID to student profiles.

Revision ID: c24a8f1d9e31
Revises: b5803c49ce10
Create Date: 2026-12-08

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c24a8f1d9e31"
down_revision: Union[str, None] = "b5803c49ce10"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Nullable during rollout so existing rows can be populated before requiring a value.
    op.add_column(
        "student_profiles",
        sa.Column("college_id", sa.String(length=50), nullable=True),
    )
    op.create_index(
        "ix_student_profiles_college_id",
        "student_profiles",
        ["college_id"],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index("ix_student_profiles_college_id", table_name="student_profiles")
    op.drop_column("student_profiles", "college_id")
