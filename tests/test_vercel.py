from fastapi.testclient import TestClient

from backend.api.db import postgres_url
from backend.api.runtime import secure_cookie, upload_limit
from backend.api.vercel import app


def test_vercel_routes(monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("VERCEL_ENV", "production")
    monkeypatch.setenv("COOKIE_SECURE", "false")
    monkeypatch.setenv("MAX_BYTES", "5242880")
    client = TestClient(app)
    assert client.get("/api/health").json() == {"ok": True}
    assert client.get("/health").status_code == 404
    assert client.post("/api/auth/login", json={}).status_code == 403
    assert (
        client.post("/api/auth/login", json={}, headers={"X-Scope": "1"}).status_code
        == 422
    )
    assert secure_cookie()
    assert upload_limit() == 4194304
    monkeypatch.setenv("MAX_BYTES", "2000")
    assert upload_limit() == 2000
    monkeypatch.setenv("VERCEL_ENV", "development")
    assert not secure_cookie()


def test_managed_postgres_urls():
    for scheme in ("postgres", "postgresql", "postgresql+psycopg"):
        url = postgres_url(f"{scheme}://db.example.org/db?sslmode=require")
        assert url.drivername == "postgresql+psycopg"
        assert url.query["sslmode"] == "require"
