"""Shared per-owner request counters, removed with the account."""

import sqlalchemy as sa
from alembic import op

revision = "e41fb7cc2081"
down_revision = "d307efbd680a"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "usage_limits",
        sa.Column("id", sa.String(), primary_key=True),
        sa.Column("created", sa.Integer(), nullable=False),
        sa.Column(
            "owner",
            sa.String(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
        sa.Column("count", sa.Integer(), nullable=False),
    )


def downgrade():
    op.drop_table("usage_limits")
