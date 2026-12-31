"""Profile, processing preferences and versioned terms consent."""

import sqlalchemy as sa
from alembic import op

revision = "d307efbd680a"
down_revision = "b02cf413c991"
branch_labels = None
depends_on = None


def upgrade():
    for name in ["display_name", "organization"]:
        op.add_column(
            "users", sa.Column(name, sa.String(), nullable=False, server_default="")
        )
    op.add_column(
        "users",
        sa.Column(
            "allow_sarvam", sa.Boolean(), nullable=False, server_default=sa.true()
        ),
    )
    op.add_column(
        "users",
        sa.Column("link_days", sa.Integer(), nullable=False, server_default="7"),
    )
    op.add_column("users", sa.Column("accepted_at", sa.Integer(), nullable=True))
    for table in ("users", "proposals"):
        op.add_column(table, sa.Column("terms_version", sa.String(), nullable=True))


def downgrade():
    op.drop_column("proposals", "terms_version")
    for name in [
        "terms_version",
        "accepted_at",
        "link_days",
        "allow_sarvam",
        "organization",
        "display_name",
    ]:
        op.drop_column("users", name)
