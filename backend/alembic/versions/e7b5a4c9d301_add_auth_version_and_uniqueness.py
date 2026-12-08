"""Add token revocation version and prevent duplicate RBAC/attendance links.

Revision ID: e7b5a4c9d301
Revises: 8d82d8804b1f
Create Date: 2026-12-08

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "e7b5a4c9d301"
down_revision: Union[str, None] = "8d82d8804b1f"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("auth_version", sa.Integer(), server_default="0", nullable=False),
    )
    op.create_index(
        "uq_role_permissions_role_permission",
        "role_permissions",
        ["role_id", "permission_id"],
        unique=True,
    )
    op.create_index(
        "uq_user_roles_user_role",
        "user_roles",
        ["user_id", "role_id"],
        unique=True,
    )
    op.create_index(
        "uq_attendance_session_student",
        "attendance_records",
        ["session_id", "student_user_id"],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index("uq_attendance_session_student", table_name="attendance_records")
    op.drop_index("uq_user_roles_user_role", table_name="user_roles")
    op.drop_index(
        "uq_role_permissions_role_permission", table_name="role_permissions"
    )
    op.drop_column("users", "auth_version")
