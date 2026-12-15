"""Add GNIOT email ownership verification and per-address send locks.

Revision ID: 91d4f06ac8b2
Revises: 1f0cbb82d9e7
Create Date: 2026-12-15
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "91d4f06ac8b2"
down_revision: Union[str, None] = "1f0cbb82d9e7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "student_profiles",
        sa.Column("gniot_email", sa.String(length=255), nullable=True),
    )
    op.add_column(
        "student_profiles",
        sa.Column("gniot_email_verified_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index(
        "ix_student_profiles_gniot_email",
        "student_profiles",
        ["gniot_email"],
        unique=True,
    )
    op.create_table(
        "gniot_email_verifications",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("code_hash", sa.String(length=64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("attempt_count", sa.Integer(), server_default="0", nullable=False),
        sa.Column("consumed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_gniot_email_verifications_email",
        "gniot_email_verifications",
        ["email"],
        unique=False,
    )
    op.create_index(
        "ix_gniot_email_verifications_user_id",
        "gniot_email_verifications",
        ["user_id"],
        unique=False,
    )
    op.create_table(
        "gniot_email_verification_locks",
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.PrimaryKeyConstraint("email"),
    )


def downgrade() -> None:
    op.drop_table("gniot_email_verification_locks")
    op.drop_index(
        "ix_gniot_email_verifications_user_id",
        table_name="gniot_email_verifications",
    )
    op.drop_index(
        "ix_gniot_email_verifications_email",
        table_name="gniot_email_verifications",
    )
    op.drop_table("gniot_email_verifications")
    op.drop_index("ix_student_profiles_gniot_email", table_name="student_profiles")
    op.drop_column("student_profiles", "gniot_email_verified_at")
    op.drop_column("student_profiles", "gniot_email")
