"""Remember pinned projects and the sample used for intake."""

import sqlalchemy as sa
from alembic import op

revision = "b02cf413c991"
down_revision = "a47c18c23d98"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "projects",
        sa.Column("pinned", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column("projects", sa.Column("sample_key", sa.String(), nullable=True))
    op.execute("UPDATE projects SET sample_key='cafe' WHERE sample")


def downgrade():
    op.drop_column("projects", "sample_key")
    op.drop_column("projects", "pinned")
