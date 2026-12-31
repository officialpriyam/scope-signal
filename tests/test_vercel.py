from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from backend.api.db import database, postgres_url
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


def test_signed_out_routes_do_not_need_a_database():
    from backend.api.vercel import service

    class Offline:
        def scalar(self, *args, **kwargs):
            raise OperationalError("private statement", {}, Exception("private host"))

    service.dependency_overrides[database] = Offline
    try:
        client = TestClient(app)
        for path in ("/api/projects", "/api/session"):
            assert client.get(path).status_code == 401
        client.cookies.set("scope", "existing-session")
        for path in ("/api/health", "/api/projects", "/api/session"):
            response = client.get(path)
            assert response.status_code == 503
            assert response.headers["retry-after"] == "30"
            assert "private" not in response.text
    finally:
        del service.dependency_overrides[database]


def test_hosted_database_precedence(monkeypatch):
    from backend.api.db import database_url

    monkeypatch.setenv("DATABASE_URL", "postgresql://localhost/scopesignal")
    monkeypatch.setenv(
        "SCOPE_DATABASE_URL", "postgresql://pool.example.org/db?sslmode=require"
    )
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("VERCEL_ENV", "production")
    assert database_url().host == "pool.example.org"
    assert database_url().query["sslmode"] == "require"
    monkeypatch.setenv("VERCEL_ENV", "development")
    assert database_url().host == "localhost"
    monkeypatch.setenv("VERCEL_ENV", "preview")
    monkeypatch.delenv("SCOPE_DATABASE_URL")
    assert database_url().host == "localhost"
