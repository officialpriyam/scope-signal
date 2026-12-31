"""Bound anonymous traffic locally and share per-owner budgets across workers."""

import hashlib
import secrets
from collections import OrderedDict, deque
from math import ceil
from threading import Lock
from time import monotonic

from fastapi import HTTPException
from sqlalchemy import case
from sqlalchemy.dialects.postgresql import insert

from .db import UsageLimit, now

# Anonymous keys are ephemeral. Never retain credentials, tokens or raw addresses.
salt = secrets.token_bytes(16)
hits: OrderedDict[bytes, deque[float]] = OrderedDict()
lock = Lock()


def exceeded(seconds):
    return HTTPException(
        429,
        f"Too many requests. Try again in {seconds} seconds.",
        headers={"Retry-After": str(seconds)},
    )


def throttle(group, identity, limit):
    key = hashlib.blake2b(
        f"{group}:{identity}".encode(), key=salt, digest_size=20
    ).digest()
    with lock:
        t = monotonic()
        window = hits.setdefault(key, deque())
        hits.move_to_end(key)
        if len(hits) > 8192:
            hits.popitem(last=False)
        while window and window[0] <= t - 60:
            window.popleft()
        if len(window) >= limit:
            raise exceeded(max(1, ceil(window[0] + 60 - t)))
        window.append(t)


def anonymous(request):
    address = request.client.host if request.client else "unknown"
    path = request.url.path
    throttle("all", address, 300)
    for prefix, limit in [("/auth/", 30), ("/review", 60), ("/samples/", 60)]:
        if path.startswith(prefix):
            throttle(prefix, address, limit)
            break


def owner_budget(db, user, method, route):
    # One row per owner and group. Spend before the operation, including failed
    # attempts. This is called before any business writes or row locks.
    if route.endswith(("/analysis", "/changes")):
        group, maximum = "ai", 12
    elif route.endswith("/pdf"):
        group, maximum = "exports", 30
    elif method == "POST" and route.endswith("/links"):
        group, maximum = "links", 12
    elif (method, route) in {("POST", "/account/password"), ("DELETE", "/account")}:
        group, maximum = "sensitive", 6
    elif method != "GET" and route not in ("/logout", "/account/terms"):
        group, maximum = "writes", 90
    else:
        return
    current = now()
    counter = UsageLimit
    expired = counter.created <= current - 60
    stmt = insert(counter).values(
        id=f"{user.id}:{group}", owner=user.id, created=current, count=1
    )
    upsert = stmt.on_conflict_do_update(
        index_elements=[counter.id],
        set_={
            "created": case((expired, current), else_=counter.created),
            "count": case((expired, 1), else_=counter.count + 1),
        },
    ).returning(counter.count, counter.created)
    count, start = db.execute(upsert).one()
    if count > maximum:
        db.rollback()
        raise exceeded(max(1, start + 60 - current))
    db.commit()


class BodyLimit:
    """Limit actual body bytes even when the transport omits Content-Length."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["path"].endswith("/analysis"):
            return await self.app(scope, receive, send)
        remaining = 65536

        async def limited():
            nonlocal remaining
            message = await receive()
            remaining -= len(message.get("body", b""))
            if remaining < 0:
                raise HTTPException(413, "Request is too large.")
            return message

        await self.app(scope, limited, send)
