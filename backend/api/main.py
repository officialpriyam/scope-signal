import json
import os
import re
import secrets
from pathlib import Path
from typing import Annotated, Literal
from urllib.parse import unquote

from argon2.exceptions import VerifyMismatchError
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy import delete as sql_delete
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError, OperationalError

from . import views
from .account import (
    DB,
    TERMS,
    Actor,
    Signed,
    current,
    digest,
    passwords,
    router,
    verify_session,
)
from .db import (
    Audit,
    Link,
    Login,
    Project,
    Proposal,
    Source,
    User,
    Version,
    now,
)
from .export import brief
from .extract import attempts, ground, providers, tentative
from .files import private_source, sample_document, types
from .runtime import secure_cookie, upload_limit
from .security import BodyLimit, anonymous, throttle

docs_enabled = os.getenv("ENABLE_API_DOCS", "false").lower() == "true"
app = FastAPI(
    docs_url="/docs" if docs_enabled else None,
    openapi_url="/openapi.json" if docs_enabled else None,
    redoc_url=None,
    title="ScopeSignal",
    description="Send X-Scope: 1 on writes and keep the HttpOnly scope cookie for owner operations. Times are Unix seconds.",
)

app.add_middleware(BodyLimit)
app.include_router(router)
examples = {
    row["key"]: row
    for row in json.loads(
        (Path(__file__).resolve().parents[1] / "samples.json").read_text(
            encoding="utf8"
        )
    )
}
sample = examples["cafe"]["request"]
dummy_hash = passwords.hash(secrets.token_urlsafe(32))


@app.middleware("http")
async def guard(request: Request, call_next):
    try:
        anonymous(request)
        h = request.headers
        if request.method not in ("GET", "HEAD"):
            origin = os.getenv("APP_ORIGIN", "").rstrip("/")
            if (
                h.get("x-scope") != "1"
                or h.get("sec-fetch-site") not in (None, "same-origin")
                or (
                    h.get("origin") is not None
                    and (
                        h.get("origin") == "null"
                        or (origin and h.get("origin") != origin)
                    )
                )
            ):
                raise HTTPException(403, "Invalid request origin.")
            if not request.url.path.endswith("/analysis"):
                length = h.get("content-length", "0")
                if not length.isdecimal() or len(length) > 10 or int(length) > 65536:
                    raise HTTPException(413, "Request is too large.")
        result = await call_next(request)
    except HTTPException as exc:
        result = JSONResponse(
            {"detail": exc.detail}, exc.status_code, headers=exc.headers
        )
    result.headers.update(
        {
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer",
            "Cross-Origin-Resource-Policy": "same-origin",
            "X-Frame-Options": "DENY",
        }
    )
    return result


@app.exception_handler(OperationalError)
async def database_unavailable(request, exc):
    return JSONResponse(
        {"detail": "The workspace database is unavailable. Please try again shortly."},
        status_code=503,
        headers={"Retry-After": "30"},
    )


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    return JSONResponse({"detail": "Check field lengths and format."}, 422)


def owned(pid: str, user: Actor, db: DB, request: Request) -> Project:
    query = select(Project).where(Project.id == pid, Project.owner == user.id)
    if request.method != "GET":
        query = query.with_for_update()
    p = db.scalar(query)
    if not p:
        raise HTTPException(404, "Project unavailable or access denied.")
    return p


Owned = Annotated[Project, Depends(owned)]


def record(db, p, user, action, **detail):
    p.updated = now()
    p.revision += 1
    db.add(Audit(project=p.id, actor=user.email, action=action, detail=detail))
    db.commit()


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")
    terms: str | None = None
    email: EmailStr
    password: str = Field(min_length=12, max_length=128)


class Create(Input):
    name: str = Field(min_length=1, max_length=100, pattern=r"^[^\x00]+$")
    brief: Literal["Software / web"]
    sample_key: str | None = None


class EditProject(Input):
    name: str | None = Field(
        default=None, min_length=1, max_length=100, pattern=r"^[^\x00]+$"
    )
    pinned: bool | None = Field(default=None, strict=True)


@app.get("/samples/{key}/{ext}")
def download_sample(key: str, ext: Literal["pdf", "docx", "txt"], request: Request):
    if request.headers.get("x-scope") != "1":
        raise HTTPException(403, "Use the download button in the sample library.")
    if key not in examples:
        raise HTTPException(404, "Unknown sample.")
    return Response(
        sample_document(examples[key]["request"], ext),
        media_type=types[ext],
        headers={"Content-Disposition": f'attachment; filename="{key}.{ext}"'},
    )


@app.get("/health")
def health(db: DB):
    return {"ok": db.scalar(text("select 1")) == 1}


@app.post("/auth/{action}")
def auth(
    request: Request,
    action: Literal["login", "register"],
    data: Credentials,
    db: DB,
    response: Response,
):
    email = data.email.lower()
    throttle(action, email, 8)
    if action == "register":
        if data.terms is not None and data.terms != TERMS:
            raise HTTPException(
                428, "Accept the terms and acknowledge the privacy notice."
            )
        user = User(
            email=email,
            password=passwords.hash(data.password),
            terms_version=data.terms,
            accepted_at=now() if data.terms else None,
        )
        db.add(user)
        try:
            db.flush()
        except IntegrityError:
            raise HTTPException(
                409, "Unable to create account. Check your details or sign in."
            ) from None
        db.add(
            Project(owner=user.id, name="Café website", sample=True, sample_key="cafe")
        )
    else:
        found = db.scalar(select(User).where(User.email == email).with_for_update())
        try:
            if (
                not passwords.verify(
                    found.password if found else dummy_hash, data.password
                )
                or not found
            ):
                raise HTTPException(401, "Check email and password.")
        except VerifyMismatchError:
            raise HTTPException(401, "Check email and password.") from None
        user = found
    token = secrets.token_urlsafe(32)
    db.execute(
        sql_delete(Login).where(
            (Login.expires <= now())
            | (Login.id == digest(request.cookies.get("scope", "")))
        )
    )
    db.add(Login(id=digest(token), user=user.id, expires=now() + 43200))
    db.commit()
    response.set_cookie(
        "scope",
        token,
        max_age=43200,
        httponly=True,
        samesite="strict",
        secure=secure_cookie(),
    )
    return {"email": email}


@app.post("/logout")
def logout(request: Request, response: Response, db: DB, user: Signed):
    db.delete(db.get_one(Login, digest(request.cookies["scope"])))
    db.commit()
    response.delete_cookie(
        "scope",
        secure=secure_cookie(),
        httponly=True,
        samesite="strict",
    )
    return {"ok": True}


@app.get("/session")
def session_status(user: Signed) -> dict[str, bool | str]:
    return {"signed": True, "owner_id": user.id}


@app.get("/projects", response_model=views.Home)
def projects(db: DB, user: Actor):
    choices = providers(user.allow_sarvam, user.allow_nvidia)
    return dict(
        email=user.email,
        owner_id=user.id,
        display_name=user.display_name,
        organization=user.organization,
        link_days=user.link_days,
        providers=list(dict.fromkeys(p.label for p in choices)),
        projects=[
            dict(row)
            for row in db.execute(
                select(
                    Project.id,
                    Project.name,
                    Project.updated,
                    Project.version,
                    Project.sample,
                    Project.sample_key,
                    Project.pinned,
                    Project.draft["items"].is_not(None).label("ready"),
                    func.coalesce(
                        func.json_array_length(Project.draft["gaps"]), 0
                    ).label("questions"),
                    select(func.count())
                    .select_from(Proposal)
                    .where(Proposal.project == Project.id, Proposal.state == "pending")
                    .scalar_subquery()
                    .label("pending"),
                )
                .where(Project.owner == user.id)
                .order_by(Project.updated.desc())
            ).mappings()
        ],
        sample=sample,
        live=bool(choices),
        limit=upload_limit(),
        pages=int(os.getenv("MAX_PAGES", "30")),
        length=int(os.getenv("MAX_TEXT", "30000")),
    )


@app.post("/projects")
def create(data: Create, db: DB, user: Actor):
    if data.sample_key is not None and data.sample_key not in examples:
        raise HTTPException(422, "Unknown sample.")
    p = Project(
        name=data.name,
        owner=user.id,
        sample=data.sample_key is not None,
        sample_key=data.sample_key,
    )
    db.add(p)
    db.commit()
    return {"id": p.id}


@app.patch("/projects/{pid}")
def edit_project(data: EditProject, p: Owned, user: Actor, db: DB):
    if (data.pinned is None) == (data.name is None):
        raise HTTPException(422, "Change either the name or the pin.")
    if data.name is not None:
        before = p.name
        p.name = data.name
        if p.draft:
            p.draft = dict(p.draft, name=p.name)
        record(db, p, user, "Renamed project", before=before, after=p.name)
    elif data.pinned is not None:
        p.pinned = data.pinned
        db.commit()
    return {"ok": True}


@app.delete("/projects/{pid}")
def delete(p: Owned, db: DB):
    db.delete(p)
    db.commit()
    return {"ok": True}


def rows(db, p, model):
    return db.scalars(
        select(model)
        .where(model.project == p.id)
        .order_by(model.created.desc(), model.id.desc())
    ).all()


@app.get("/projects/{pid}", response_model=views.Workspace)
def workspace(p: Owned, db: DB):
    return dict(
        project=p,
        sources=[
            dict(
                id=s.id,
                name=s.name,
                size=s.size,
                parts=s.parts,
                created=s.created,
                provider=s.provider,
                checksum=s.checksum,
            )
            for s in rows(db, p, Source)
        ],
        links=rows(db, p, Link),
        proposals=rows(db, p, Proposal),
        versions=sorted(rows(db, p, Version), key=lambda v: -v.number),
        events=rows(db, p, Audit),
    )


@app.post(
    "/projects/{pid}/analysis",
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {
                mime: {"schema": {"type": "string", "format": "binary"}}
                for mime in (
                    "application/pdf",
                    "text/plain",
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                )
            },
        }
    },
)
async def analysis(
    p: Owned,
    db: DB,
    user: Actor,
    request: Request,
    stream: bool = False,
    local: bool = False,
):
    """Raw bytes with matching Content-Type and percent-encoded X-Filename. Use stream=true for NDJSON stage events ending with done or error."""
    if local:
        raise HTTPException(
            422, "Local analysis is no longer supported. Use AI analysis."
        )
    if p.draft:
        raise HTTPException(409, "Intake already complete.")
    pid = p.id
    choices = providers(user.allow_sarvam, user.allow_nvidia)
    db.rollback()
    data = bytearray()
    async for block in request.stream():
        if len(data) + len(block) > upload_limit():
            raise HTTPException(413, "File too large.")
        data.extend(block)

    async def stages():
        yield "reading"
        source = await run_in_threadpool(
            private_source,
            pid,
            unquote(request.headers.get("x-filename", "Request.txt")),
            bytes(data),
            request.headers.get("content-type", ""),
        )

        async def extract(provider):
            result = await provider.propose(source.id, source.parts)
            return await run_in_threadpool(ground, result, source.id, source.parts)

        async for event, draft in attempts(choices, extract):
            if draft is None:
                yield event
            else:
                source.provider = event["model"]
                failures = event["failures"]
                yield "checking"
                break
        yield "saving"

        def save():
            current(verify_session(request, db))
            project = db.scalar(
                select(Project)
                .where(Project.id == pid, Project.owner == user.id)
                .with_for_update()
            )
            if not project or project.draft:
                raise HTTPException(409, "Reload this project.")
            project.draft = dict(**draft, file=source.name, name=project.name)
            db.add(source)
            record(
                db,
                project,
                user,
                "Extracted draft",
                provider=source.provider,
                failures=failures,
            )

        await run_in_threadpool(save)
        yield "done"

    if stream:
        return stream_stages(stages())
    async for _ in stages():
        pass
    return None


def stream_stages(stages):
    async def events():
        try:
            async for stage in stages:
                yield (
                    json.dumps(stage if isinstance(stage, dict) else {"stage": stage})
                    + "\n"
                )
        except HTTPException as exc:
            yield (
                json.dumps(
                    {"stage": "error", "detail": exc.detail, "status": exc.status_code}
                )
                + "\n"
            )

    return StreamingResponse(
        events(), media_type="application/x-ndjson", headers={"X-Accel-Buffering": "no"}
    )


@app.post("/projects/{pid}/links")
def issue(p: Owned, user: Actor, db: DB):
    questions = [
        {k: g[k] for k in ("id", "question", "impact")}
        for g in p.draft.get("gaps", [])[:3]
    ]
    if not questions:
        raise HTTPException(409, "No open questions.")
    token = secrets.token_urlsafe(32)
    db.add(
        Link(
            project=p.id,
            digest=digest(token),
            questions=questions,
            expires=now() + 86400 * user.link_days,
        )
    )
    record(db, p, user, "Issued review link", questions=[q["id"] for q in questions])
    return {"token": token}


@app.delete("/projects/{pid}/links/{lid}")
def revoke(lid: str, p: Owned, user: Actor, db: DB):
    link = db.scalar(select(Link).where(Link.project == p.id, Link.id == lid))
    if not link:
        raise HTTPException(404, "Link unavailable.")
    link.revoked = now()
    record(db, p, user, "Revoked link", link=lid)


class Review(Input):
    token: str = Field(min_length=1, max_length=100)


class Reply(Review):
    terms: Literal["1.1"]
    target: str
    kind: Literal["Answer", "Skip", "Not decided"]
    value: str = Field(default="", max_length=500, pattern=r"^[^\x00]*$")


def resolve(data, db):
    hashed = digest(data.token)
    pid = db.scalar(select(Link.project).where(Link.digest == hashed))
    if pid:
        p = db.scalar(select(Project).where(Project.id == pid).with_for_update())
        link = db.scalar(select(Link).where(Link.digest == hashed, Link.project == pid))
        if p and link and not link.revoked and link.expires > now():
            ids = {g["id"] for g in p.draft["gaps"]}
            return p, link, [q for q in link.questions if q["id"] in ids]
    raise HTTPException(410, "Link expired, invalid or revoked. Ask for a new link.")


@app.post("/review", response_model=views.ClientView)
def review(data: Review, db: DB):
    p, link, questions = resolve(data, db)
    return dict(name=p.name, questions=questions)


@app.post("/review/replies")
def reply(data: Reply, db: DB):
    p, link, questions = resolve(data, db)
    q = next((q for q in questions if q["id"] == data.target), None)
    if not q or (data.kind == "Answer" and not data.value):
        raise HTTPException(422, "Check the question and answer.")
    for r in rows(db, p, Proposal):
        if r.link == link.id and r.target == data.target and r.state == "pending":
            r.state = "superseded"
    db.add(
        Proposal(
            project=p.id,
            link=link.id,
            terms_version=data.terms,
            target=data.target,
            before=q["question"],
            after=data.value if data.kind == "Answer" else data.kind,
            kind=data.kind,
            state="pending" if data.kind == "Answer" else "recorded",
            version=p.version,
        )
    )
    p.revision += 1
    db.commit()
    return {"ok": True}


class Revision(Input):
    revision: int


def fresh(p, data):
    if p.revision != data.revision:
        raise HTTPException(409, "The project changed. Refresh before continuing.")


class Decide(Revision):
    accept: bool
    as_addition: bool = False


@app.post("/projects/{pid}/decisions/{rid}")
def decide(rid: str, data: Decide, p: Owned, user: Actor, db: DB):
    fresh(p, data)
    r = db.scalar(
        select(Proposal).where(
            Proposal.project == p.id, Proposal.id == rid, Proposal.state == "pending"
        )
    )
    if not r:
        raise HTTPException(404, "Decision unavailable.")
    suggested = r.kind
    if data.as_addition:
        if not data.accept or r.link or suggested not in ("Modified", "Contradictory"):
            raise HTTPException(
                422, "Only replacement proposals can be accepted separately."
            )
        r.kind = "Added"
        r.target = ""
    r.state = "accepted" if data.accept else "rejected"
    if data.accept:
        items = p.draft["items"]
        gaps = p.draft["gaps"]
        if r.link:
            gap = next((g for g in gaps if g["id"] == r.target), None)
            if not gap:
                raise HTTPException(409, "Already resolved.")
            gaps = [g for g in gaps if g != gap]
            for other in rows(db, p, Proposal):
                if (
                    other.link
                    and other.target == r.target
                    and other.id != rid
                    and other.state == "pending"
                ):
                    other.state = "superseded"
            if (
                re.search(r"\b(ordering|orders?|checkout)\b", gap["question"], re.I)
                and re.search(
                    r"\b(ordering|orders?|checkout)\b",
                    items[gap["related"]]["quote"],
                    re.I,
                )
                and items[gap["related"]]["status"] == "TENTATIVE"
            ):
                items = [
                    dict(x, approval="SUPERSEDED")
                    if x["id"] == str(gap["related"])
                    else x
                    for x in items
                ]
        elif r.kind in ("Modified", "Contradictory"):
            items = [
                dict(x, approval="SUPERSEDED") if x["id"] == r.target else x
                for x in items
            ]
        item = dict(
            id=r.id,
            title=(r.before + " — " if r.link else "") + r.after,
            quote=r.after,
            source=r.id,
            part=0,
            start=0,
            end=len(r.after),
            location="Client answer" if r.link else "Later message",
            status="TENTATIVE" if tentative(r.after) else "STATED",
            approval="DRAFT",
            kind="Decision" if r.link else "Change",
            reason="Reviewed by " + user.email,
        )
        p.draft = dict(p.draft, items=[*items, item], gaps=gaps)
    record(
        db,
        p,
        user,
        r.state.title() + " " + r.kind,
        before=r.before,
        after=r.after,
        proposal=r.id,
        suggested=suggested,
        version=r.version,
    )


class Approval(Revision):
    confirmed: list[str] = Field(min_length=1)
    explicit: Literal[True]


@app.post("/projects/{pid}/versions")
def approve(data: Approval, p: Owned, user: Actor, db: DB):
    fresh(p, data)
    if not p.draft or any(r.state == "pending" for r in rows(db, p, Proposal)):
        raise HTTPException(409, "Finish pending reviews first.")
    selected = set(data.confirmed)
    if not selected <= {
        x["id"]
        for x in p.draft["items"]
        if x["status"] != "CONFLICTING" and x["approval"] != "SUPERSEDED"
    }:
        raise HTTPException(422, "Review unresolved items.")
    snap = dict(
        p.draft,
        items=[
            dict(x, approval="CONFIRMED") if x["id"] in selected else x
            for x in p.draft["items"]
        ],
    )
    previous = rows(db, p, Version)
    if any(v.number == p.version and v.snapshot == snap for v in previous):
        raise HTTPException(409, "No change since the last approval.")
    p.version += 1
    db.add(Version(project=p.id, number=p.version, actor=user.email, snapshot=snap))
    record(
        db,
        p,
        user,
        "Approved version",
        before=p.version - 1,
        after=p.version,
        confirmed=data.confirmed,
    )
    return {"number": p.version}


@app.get("/projects/{pid}/versions/{number}/pdf")
def export(number: int, p: Owned, db: DB, request: Request):
    if request.headers.get("x-scope") != "1":
        raise HTTPException(403, "Use the download button in your workspace.")
    v = db.scalar(
        select(Version).where(Version.project == p.id, Version.number == number)
    )
    if not v:
        raise HTTPException(404, "Version unavailable.")
    return Response(
        brief(v),
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename=ScopeSignal-v{number}.pdf"
        },
    )


class Message(Revision):
    message: str = Field(min_length=1, max_length=2000, pattern=r"^[^\x00]+$")


def resolve_comparison(result, statements, baseline):
    if [r.statement for r in result.changes] != list(range(len(statements))):
        raise HTTPException(
            422,
            "The AI comparison missed or repeated a statement. Retry with a shorter message.",
        )
    for r in result.changes:
        if (
            r.baseline >= len(baseline)
            or (r.kind in ("Modified", "Contradictory") and r.baseline < 0)
            or (r.kind in ("Added", "Unrelated") and r.baseline != -1)
        ):
            raise HTTPException(
                422, "The AI comparison referenced an invalid approved item. Retry."
            )
        yield (
            r.kind,
            baseline[r.baseline] if r.baseline >= 0 else {},
            statements[r.statement],
        )


@app.post("/projects/{pid}/changes")
async def changes(
    p: Owned, user: Actor, db: DB, data: Message, request: Request, stream: bool = False
):
    """Classify exact message statements against confirmed titles. Save only after rechecking the revision."""
    fresh(p, data)
    v = db.scalar(
        select(Version).where(Version.project == p.id, Version.number == p.version)
    )
    if not v:
        raise HTTPException(409, "Approve a version first.")
    baseline = [x for x in v.snapshot["items"] if x["approval"] == "CONFIRMED"]
    statements = [
        x.strip() for x in re.split(r"(?<=[.!?])\s+|\n+", data.message) if x.strip()
    ]
    if not 1 <= len(statements) <= 25:
        raise HTTPException(422, "Provide 1 to 25 short statements.")
    pid, owner = p.id, user.id
    choices = providers(user.allow_sarvam, user.allow_nvidia)
    db.rollback()

    async def compare(provider):
        result = await provider.compare([x["title"] for x in baseline], statements)
        try:
            return list(resolve_comparison(result, statements, baseline))
        except HTTPException as exc:
            if exc.status_code != 422:
                raise
            raise ValueError("Invalid comparison") from None

    def save(results, model, failures):
        current(verify_session(request, db))
        project = db.scalar(
            select(Project)
            .where(Project.id == pid, Project.owner == owner)
            .with_for_update()
        )
        if not project:
            raise HTTPException(404, "Project unavailable.")
        fresh(project, data)
        for kind, item, clause in results:
            db.add(
                Proposal(
                    project=pid,
                    version=project.version,
                    kind=kind,
                    before=item.get("title", ""),
                    after=clause,
                    target=item.get("id", ""),
                )
            )
        record(
            db,
            project,
            user,
            "Compared message",
            version=project.version,
            count=len(results),
            provider=model,
            failures=failures,
        )

    async def stages():
        async for event, results in attempts(choices, compare):
            if results is None:
                yield event
            else:
                await run_in_threadpool(
                    save, results, event["model"], event["failures"]
                )
                yield {
                    "stage": "done",
                    "provider": event["model"],
                    "failures": event["failures"],
                }

    if stream:
        return stream_stages(stages())
    async for event in stages():
        if event["stage"] == "done":
            return {"provider": event["provider"], "failures": event["failures"]}
