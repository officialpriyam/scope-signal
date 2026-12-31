import os
import secrets

import pytest
from alembic import command
from alembic.config import Config
from dotenv import load_dotenv
from sqlalchemy.engine import make_url
from sqlalchemy.schema import CreateSchema, DropSchema

load_dotenv()
test_url = os.getenv("TEST_DATABASE_URL")
if not test_url:
    raise pytest.UsageError(
        "Set TEST_DATABASE_URL to a dedicated PostgreSQL test database."
    )
target = make_url(test_url)
app_url = make_url(
    os.getenv("DATABASE_URL", "postgresql+psycopg://localhost/scopesignal")
)
if (
    target.drivername != "postgresql+psycopg"
    or not target.database
    or target.database == app_url.database
):
    raise pytest.UsageError("Use a separate PostgreSQL database name for tests.")

schema = "scope_test_" + secrets.token_hex(12)
os.environ["OPENROUTER_API_KEY"] = ""
os.environ["SARVAM_API_KEY"] = ""
os.environ["NVIDIA_API_KEY"] = ""
os.environ["OPENROUTER_FALLBACK_MODEL"] = ""
os.environ["COOKIE_SECURE"] = "false"
os.environ["DATABASE_URL"] = target.update_query_dict(
    {"options": f"-csearch_path={schema}"}
).render_as_string(hide_password=False)


def pytest_sessionstart(session):
    from backend.api.db import engine

    with engine.begin() as conn:
        conn.execute(CreateSchema(schema))
    try:
        command.upgrade(Config("alembic.ini"), "head")
    except Exception:
        cleanup()
        raise


def cleanup():
    from backend.api.db import engine

    with engine.begin() as conn:
        conn.execute(DropSchema(schema, cascade=True))
    engine.dispose()


def pytest_sessionfinish(session, exitstatus):
    cleanup()
