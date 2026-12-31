"""Adapt Vercel Services' preserved /api prefix to the existing ASGI routes."""

from fastapi import FastAPI
from starlette.responses import Response

from .main import app as service


class Prefix:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http":
            path = scope["path"]
            if not path.startswith("/api/"):
                return await Response(status_code=404)(scope, receive, send)
            scope = dict(scope, path=path[4:])
            if scope.get("raw_path"):
                scope["raw_path"] = scope["raw_path"][4:]
        await self.app(scope, receive, send)


app = FastAPI(openapi_url=None)
app.add_middleware(Prefix)
app.mount("/", service)
