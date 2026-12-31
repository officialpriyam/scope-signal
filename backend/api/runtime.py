"""Deployment settings shared by session and upload handlers."""

import os


def hosted():
    return os.getenv("VERCEL") == "1" and os.getenv("VERCEL_ENV") != "development"


def secure_cookie():
    return hosted() or os.getenv("COOKIE_SECURE") == "true"


def upload_limit():
    configured = int(os.getenv("MAX_BYTES", "5242880"))
    return min(configured, 4 * 1024 * 1024) if hosted() else configured
