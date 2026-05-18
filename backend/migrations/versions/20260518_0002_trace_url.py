"""add optional trace URL to workflow runs

Revision ID: 20260518_0002
Revises: 20260517_0001
Create Date: 2026-05-18 00:00:00
"""

from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "20260518_0002"
down_revision: str | None = "20260517_0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("workflow_runs", sa.Column("trace_url", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("workflow_runs", "trace_url")
