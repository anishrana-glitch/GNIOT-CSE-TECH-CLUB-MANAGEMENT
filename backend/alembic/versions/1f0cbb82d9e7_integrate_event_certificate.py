"""Add integrated certificate settings, review metadata, and mail delivery state.

Revision ID: 1f0cbb82d9e7
Revises: 2a7f5fcb1e31
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "1f0cbb82d9e7"
down_revision: Union[str, None] = "2a7f5fcb1e31"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("certificates", sa.Column("email_status", sa.String(30), nullable=False, server_default="not_sent"))
    op.add_column("certificates", sa.Column("email_error", sa.Text(), nullable=True))

    op.add_column("certificate_templates", sa.Column("template_key", sa.String(120), nullable=True))
    op.add_column("certificate_templates", sa.Column("category", sa.String(60), nullable=True))
    op.add_column("certificate_templates", sa.Column("tags", sa.String(500), nullable=False, server_default=""))
    op.add_column("certificate_templates", sa.Column("description", sa.Text(), nullable=True))
    op.add_column("certificate_templates", sa.Column("submitted_by", sa.String(120), nullable=True))
    op.add_column("certificate_templates", sa.Column("original_filename", sa.String(255), nullable=True))
    op.add_column("certificate_templates", sa.Column("review_note", sa.String(500), nullable=True))
    op.add_column("certificate_templates", sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("certificate_templates", sa.Column("reviewed_by_user_id", sa.Integer(), nullable=True))
    with op.batch_alter_table("certificate_templates") as batch_op:
        batch_op.create_foreign_key(
            "fk_certificate_templates_reviewer",
            "users",
            ["reviewed_by_user_id"],
            ["id"],
            ondelete="SET NULL",
        )

    op.create_table(
        "certificate_mail_accounts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(80), nullable=False),
        sa.Column("host", sa.String(255), nullable=False),
        sa.Column("port", sa.SmallInteger(), nullable=False),
        sa.Column("secure", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("username", sa.String(254), nullable=False),
        sa.Column("encrypted_password", sa.String(1024), nullable=False),
        sa.Column("password_iv", sa.String(64), nullable=False),
        sa.Column("password_auth_tag", sa.String(64), nullable=False),
        sa.Column("from_email", sa.String(254), nullable=False),
        sa.Column("from_name", sa.String(120), nullable=False, server_default=""),
        sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )

    op.create_table(
        "event_certificate_settings",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("event_id", sa.Integer(), sa.ForeignKey("events.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("heading", sa.String(120), nullable=False, server_default="Certificate of Participation"),
        sa.Column("organization", sa.String(160), nullable=False, server_default=""),
        sa.Column("style", sa.String(20), nullable=False, server_default="classic"),
        sa.Column("accent_color", sa.String(7), nullable=False, server_default="#b28a44"),
        sa.Column("signatory_name", sa.String(120), nullable=False, server_default=""),
        sa.Column("signatory_title", sa.String(120), nullable=False, server_default=""),
        sa.Column("template_positions", sa.JSON(), nullable=False),
        sa.Column("background_key", sa.String(255), nullable=True),
        sa.Column("certificate_template_id", sa.Integer(), sa.ForeignKey("certificate_templates.id", ondelete="SET NULL"), nullable=True),
        sa.Column("mail_account_id", sa.Integer(), sa.ForeignKey("certificate_mail_accounts.id", ondelete="SET NULL"), nullable=True),
        sa.Column("email_subject", sa.String(200), nullable=True),
        sa.Column("email_body", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )


def downgrade() -> None:
    op.drop_table("event_certificate_settings")
    op.drop_table("certificate_mail_accounts")
    with op.batch_alter_table("certificate_templates") as batch_op:
        batch_op.drop_constraint("fk_certificate_templates_reviewer", type_="foreignkey")
        batch_op.drop_column("reviewed_by_user_id")
        batch_op.drop_column("reviewed_at")
        batch_op.drop_column("review_note")
        batch_op.drop_column("original_filename")
        batch_op.drop_column("submitted_by")
        batch_op.drop_column("description")
        batch_op.drop_column("tags")
        batch_op.drop_column("category")
        batch_op.drop_column("template_key")
    op.drop_column("certificates", "email_error")
    op.drop_column("certificates", "email_status")
