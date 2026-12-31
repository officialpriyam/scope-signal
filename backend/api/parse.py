"""Isolated parser. JSON output only; no filesystem extraction."""

import io
import json
import sys
import zipfile


def parse(raw, ext, pages, limit):
    parts: list[dict] = []

    def add(label, value):
        nonlocal limit
        limit -= len(value)
        if limit < 0 or len(parts) >= 2000 or "\0" in value:
            raise ValueError()
        if value.strip():
            parts.append(dict(label=label, text=value))

    if ext == "txt":
        t = raw.decode("utf-8-sig")
        if t.startswith(("MZ", "%PDF", "PK\x03")) or any(
            ord(x) < 32 and x not in "\n\t\r" for x in t
        ):
            raise ValueError()
        add("Text", t)
    elif ext == "pdf" and raw.startswith(b"%PDF-") and b"%%EOF" in raw[-1024:]:
        import pymupdf

        with pymupdf.open(stream=raw, filetype="pdf") as doc:
            if (
                doc.needs_pass
                or doc.is_repaired
                or len(doc) > pages
                or doc.metadata.get("encryption")
            ):
                raise ValueError()
            for n, page in enumerate(doc):
                add(f"Page {n + 1}", page.get_text())
    elif ext == "docx" and raw.startswith(b"PK\x03\x04"):
        from docx import Document

        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            if (
                len(z.filelist) > 500
                or sum(x.file_size for x in z.filelist) > 20000000
                or "word/document.xml" not in z.namelist()
            ):
                raise ValueError()
            for entry in z.filelist:
                if entry.flag_bits & 1 or entry.filename.lower().endswith(".bin"):
                    raise ValueError()
                if entry.filename.endswith(
                    (".xml", ".rels")
                ) and b"<!DOCTYPE" in z.read(entry):
                    raise ValueError()
        document = Document(io.BytesIO(raw))
        for n, p in enumerate(document.paragraphs):
            add(f"Paragraph {n + 1}", p.text)
        for n, table in enumerate(document.tables):
            for i, row in enumerate(table.rows):
                for j, cell in enumerate(row.cells):
                    add(f"Table {n + 1}, row {i + 1}, cell {j + 1}", cell.text)
    if not parts:
        raise ValueError()
    return parts


if __name__ == "__main__":
    try:
        if len(sys.argv) > 4 and sys.argv[4]:
            sys.path.insert(0, sys.argv[4])
        if sys.platform == "linux":
            import resource

            resource.setrlimit(resource.RLIMIT_AS, (1024**3, 1024**3))
            resource.setrlimit(resource.RLIMIT_CPU, (10, 10))
        sys.stdout.buffer.write(
            json.dumps(
                parse(
                    sys.stdin.buffer.read(),
                    sys.argv[1],
                    int(sys.argv[2]),
                    int(sys.argv[3]),
                )
            ).encode()
        )
    except Exception:
        sys.exit(1)
