"""Keep NVIDIA processing opt-in for each account."""

import sqlalchemy as sa
from alembic import op

revision = "f615ae742ed2"
down_revision = "e41fb7cc2081"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "users",
        sa.Column("allow_nvidia", sa.Boolean(), nullable=False, server_default="false"),
    )


def downgrade():
    op.drop_column("users", "allow_nvidia")
