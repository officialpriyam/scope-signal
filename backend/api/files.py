import hashlib
import json
import os
import subprocess
import sys
from functools import lru_cache
from importlib.util import find_spec
from io import BytesIO
from pathlib import Path

from docx import Document
from fastapi import HTTPException
from reportlab.pdfgen.canvas import Canvas

from .db import Source, uid

types = {
    "txt": "text/plain",
    "pdf": "application/pdf",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


def private_source(pid, name, raw, mime):
    ext = name.rsplit(".", 1)[-1].lower()
    if (
        "." not in name
        or len(name) > 180
        or any(c in name for c in "/\\\0")
        or ext not in types
        or types[ext] != mime.split(";")[0]
    ):
        raise HTTPException(
            415, "Choose a PDF, DOCX or UTF-8 TXT with matching file type."
        )
    # Vercel installs wheels outside the system site-packages. Pass only the
    # dependency directory to the isolated interpreter, never the parent's env.
    module = {"pdf": "pymupdf", "docx": "docx"}.get(ext)
    spec = find_spec(module) if module else None
    packages = (
        str(Path(spec.origin).resolve().parents[1]) if spec and spec.origin else ""
    )
    try:
        worker = subprocess.run(
            [
                sys.executable,
                "-I",
                str(Path(__file__).with_name("parse.py")),
                ext,
                os.getenv("MAX_PAGES", "30"),
                os.getenv("MAX_TEXT", "30000"),
                packages,
            ],
            input=raw,
            capture_output=True,
            check=True,
            timeout=15,
            env={
                "OPENBLAS_NUM_THREADS": "1",
                **{
                    k: v
                    for k, v in os.environ.items()
                    if k.upper() in ("SYSTEMROOT", "PATH", "TEMP", "TMP", "WINDIR")
                },
            },
        )
        parts = json.loads(worker.stdout)
    except ValueError, subprocess.SubprocessError:
        raise HTTPException(
            422,
            "Cannot read file. Check format, encryption, page and text limits. Scans require selectable text.",
        ) from None
    return Source(
        id=uid(),
        project=pid,
        name=name,
        original=raw,
        checksum=hashlib.sha256(raw).hexdigest(),
        size=len(raw),
        parts=parts,
    )


@lru_cache(maxsize=24)
def sample_document(request_text: str, ext: str) -> bytes:
    """Only call with a bundled, public example."""
    output = BytesIO()
    if ext == "docx":
        doc = Document()
        doc.core_properties.title = "ScopeSignal sample request"
        doc.add_paragraph(request_text)
        doc.save(output)
    elif ext == "pdf":
        pdf = Canvas(output)
        pdf.setTitle("ScopeSignal sample request")
        pdf.setFont("Helvetica", 12)
        for i, sentence in enumerate(request_text.split(". ")):
            pdf.drawString(
                48, 765 - 24 * i, sentence if sentence.endswith(".") else sentence + "."
            )
        pdf.save()
    else:
        return request_text.encode("utf8")
    return output.getvalue()
