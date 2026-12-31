import hashlib
import os
from typing import Annotated, Literal

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session

from .db import Link, Login, Project, User, database, now
from .runtime import secure_cookie
from .security import owner_budget

router = APIRouter()
DB = Annotated[Session, Depends(database)]
passwords = PasswordHasher()
TERMS = "1.1"


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def verify_session(request: Request, db: DB, lock=False) -> User:
    token = request.cookies.get("scope")
    if not token:
        raise HTTPException(401, "Sign in to continue.")
    key = digest(token)
    query = (
        select(User)
        .join(Login, Login.user == User.id)
        .where(Login.id == key, Login.expires > now())
    )
    if lock:
        query = query.with_for_update(of=User)
    user = db.scalar(query.execution_options(populate_existing=True))
    if not user:
        raise HTTPException(401, "Sign in to continue.")
    return user


def signed_in(request: Request, db: DB) -> User:
    user = verify_session(request, db)
    route = request.scope["route"].path
    owner_budget(db, user, request.method, route)
    if request.method != "GET" or route.endswith("/pdf"):
        user = verify_session(request, db, lock=route.startswith("/account"))
    return user


Signed = Annotated[User, Depends(signed_in)]


def current(user: Signed) -> User:
    if user.terms_version != TERMS or not user.accepted_at:
        raise HTTPException(428, "Review the current terms to continue.")
    return user


Actor = Annotated[User, Depends(current)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Consent(Strict):
    terms: Literal["1.1"]


class Profile(Strict):
    display_name: str = Field(max_length=70, pattern=r"^[^\x00-\x1f]*$")
    organization: str = Field(max_length=100, pattern=r"^[^\x00-\x1f]*$")
    allow_sarvam: bool = Field(strict=True)
    allow_nvidia: bool = Field(default=False, strict=True)
    link_days: Literal[1, 3, 7, 14]


class Secret(Strict):
    password: str = Field(min_length=12, max_length=128)


class Change(Secret):
    new_password: str = Field(min_length=12, max_length=128)


class Removal(Secret):
    confirm: Literal["DELETE"]


class Account(Profile):
    email: str
    created: int
    accepted_at: int | None
    terms_version: str | None
    sessions: int
    active_links: int
    nvidia: bool
    sarvam: bool
    openrouter: bool


def check(user, data):
    try:
        passwords.verify(user.password, data.password)
    except VerifyMismatchError:
        raise HTTPException(403, "Current password is incorrect.") from None


def owned_ids(user):
    return select(Project.id).where(Project.owner == user.id)


@router.get("/account", response_model=Account)
def account(user: Signed, db: DB):
    return dict(
        email=user.email,
        created=user.created,
        display_name=user.display_name,
        organization=user.organization,
        terms_version=user.terms_version,
        accepted_at=user.accepted_at,
        link_days=user.link_days,
        allow_sarvam=user.allow_sarvam,
        allow_nvidia=user.allow_nvidia,
        nvidia=bool(os.getenv("NVIDIA_API_KEY")),
        sessions=db.scalar(
            select(func.count())
            .select_from(Login)
            .where(Login.user == user.id, Login.expires > now())
        ),
        active_links=db.scalar(
            select(func.count())
            .select_from(Link)
            .where(
                Link.project.in_(owned_ids(user)),
                Link.revoked.is_(None),
                Link.expires > now(),
            )
        ),
        sarvam=bool(os.getenv("SARVAM_API_KEY")),
        openrouter=bool(os.getenv("OPENROUTER_API_KEY")),
    )


@router.post("/account/terms")
def consent(data: Consent, user: Signed, db: DB):
    if user.terms_version != TERMS or not user.accepted_at:
        user.terms_version = data.terms
        user.accepted_at = now()
        db.commit()
    return {"ok": True}


@router.patch("/account")
def profile(data: Profile, user: Actor, db: DB):
    user.display_name = data.display_name.strip()
    user.organization = data.organization.strip()
    user.link_days = data.link_days
    user.allow_sarvam = data.allow_sarvam
    if "allow_nvidia" in data.model_fields_set:
        user.allow_nvidia = data.allow_nvidia
    db.commit()
    return {"ok": True}


@router.post("/account/password")
def change_password(data: Change, user: Actor, db: DB, response: Response):
    check(user, data)
    if data.password == data.new_password:
        raise HTTPException(422, "Choose a different password.")
    user.password = passwords.hash(data.new_password)
    db.execute(delete(Login).where(Login.user == user.id))
    db.commit()
    response.delete_cookie(
        "scope",
        secure=secure_cookie(),
        httponly=True,
        samesite="strict",
    )
    return {"ok": True}


@router.delete("/account/sessions")
def revoke_sessions(user: Actor, db: DB, request: Request):
    db.execute(
        delete(Login).where(
            Login.user == user.id, Login.id != digest(request.cookies["scope"])
        )
    )
    db.commit()
    return {"ok": True}


@router.delete("/account/links")
def revoke_links(user: Actor, db: DB):
    db.execute(
        update(Link)
        .where(
            Link.project.in_(owned_ids(user)),
            Link.revoked.is_(None),
            Link.expires > now(),
        )
        .values(revoked=now())
    )
    db.commit()
    return {"ok": True}


@router.delete("/account")
def remove(data: Removal, user: Signed, db: DB, response: Response):
    check(user, data)
    db.execute(delete(Project).where(Project.owner == user.id))
    db.delete(user)
    db.commit()
    response.delete_cookie(
        "scope",
        secure=secure_cookie(),
        httponly=True,
        samesite="strict",
    )
    return {"ok": True}
