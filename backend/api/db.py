import os
import secrets
import time

from dotenv import load_dotenv
from sqlalchemy import JSON, ForeignKey, UniqueConstraint, create_engine, event
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column
from sqlalchemy.pool import NullPool

from .runtime import hosted

load_dotenv()


def postgres_url(value: str):
    url = make_url(value)
    if url.drivername in {"postgresql", "postgres"}:
        url = url.set(drivername="postgresql+psycopg")
    if url.drivername != "postgresql+psycopg":
        raise ValueError("ScopeSignal requires a postgresql+psycopg:// connection.")
    return url


def database_url():
    # The Vercel integration owns the pooled URL and rotates it independently.
    if hosted() and os.getenv("SCOPE_DATABASE_URL"):
        return postgres_url(os.environ["SCOPE_DATABASE_URL"])
    return postgres_url(
        os.getenv("DATABASE_URL", "postgresql+psycopg://localhost/scopesignal")
    )


engine = create_engine(
    database_url(),
    poolclass=NullPool if hosted() else None,
    connect_args={"prepare_threshold": None, "connect_timeout": 10} if hosted() else {},
    pool_pre_ping=True,
    hide_parameters=True,
)


def database():
    with Session(engine, expire_on_commit=False) as db:
        yield db


def uid():
    return secrets.token_hex(16)


def now():
    return int(time.time())


class Base(DeclarativeBase):
    id: Mapped[str] = mapped_column(primary_key=True, default=uid)
    created: Mapped[int] = mapped_column(default=now)


class User(Base):
    __tablename__ = "users"
    email: Mapped[str] = mapped_column(unique=True)
    password: Mapped[str]
    display_name: Mapped[str] = mapped_column(server_default="")
    organization: Mapped[str] = mapped_column(server_default="")
    allow_nvidia: Mapped[bool] = mapped_column(server_default="false")
    allow_sarvam: Mapped[bool] = mapped_column(server_default="true")
    link_days: Mapped[int] = mapped_column(server_default="7")
    accepted_at: Mapped[int | None]
    terms_version: Mapped[str | None]


class UsageLimit(Base):
    __tablename__ = "usage_limits"
    owner: Mapped[str] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    count: Mapped[int]


class Login(Base):
    __tablename__ = "sessions"
    user: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    expires: Mapped[int]


class Project(Base):
    __tablename__ = "projects"
    owner: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str]
    sample: Mapped[bool] = mapped_column(default=False)
    sample_key: Mapped[str | None]
    pinned: Mapped[bool] = mapped_column(default=False, server_default="false")
    updated: Mapped[int] = mapped_column(default=now, onupdate=now)
    revision: Mapped[int] = mapped_column(default=0)
    version: Mapped[int] = mapped_column(default=0)
    draft: Mapped[dict] = mapped_column(JSON, default=dict)


class Child(Base):
    __abstract__ = True
    project: Mapped[str] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), index=True
    )


class Source(Child):
    __tablename__ = "sources"
    name: Mapped[str]
    checksum: Mapped[str]
    original: Mapped[bytes] = mapped_column(deferred=True)
    size: Mapped[int]
    parts: Mapped[list] = mapped_column(JSON)
    provider: Mapped[str]


class Link(Child):
    __tablename__ = "links"
    digest: Mapped[str] = mapped_column(unique=True)
    questions: Mapped[list] = mapped_column(JSON)
    expires: Mapped[int]
    revoked: Mapped[int | None]


class Proposal(Child):
    __tablename__ = "proposals"
    terms_version: Mapped[str | None]
    link: Mapped[str | None] = mapped_column(ForeignKey("links.id", ondelete="CASCADE"))
    kind: Mapped[str]
    before: Mapped[str]
    after: Mapped[str]
    version: Mapped[int]
    target: Mapped[str]
    state: Mapped[str] = mapped_column(default="pending")


class Version(Child):
    __tablename__ = "versions"
    __table_args__ = (UniqueConstraint("project", "number"),)
    number: Mapped[int]
    actor: Mapped[str]
    snapshot: Mapped[dict] = mapped_column(JSON)


class Audit(Child):
    __tablename__ = "events"
    actor: Mapped[str]
    action: Mapped[str]
    detail: Mapped[dict] = mapped_column(JSON)


@event.listens_for(Version, "before_update")
@event.listens_for(Audit, "before_update")
def immutable(*args):
    raise ValueError("Append only")
