from datetime import UTC, datetime
from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer


def brief(v):
    buf = BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        title="ScopeSignal | Project brief",
        leftMargin=48,
        rightMargin=48,
        topMargin=54,
        bottomMargin=56,
    )
    styles = getSampleStyleSheet()
    styles["Heading2"].textColor = "#00675e"
    styles["BodyText"].leading = 15
    story = []

    def line(s, style="BodyText"):
        story.append(Paragraph(escape(s), styles[style]))

    data = v.snapshot
    line(f"SCOPESIGNAL    /    PROJECT BRIEF    /    V{v.number}", "Heading2")
    line(data["name"], "Heading1")
    line(
        f"Approved by {v.actor} on {datetime.fromtimestamp(v.created, UTC):%d %b %Y, %H:%M UTC}"
    )
    for section, approved in [
        ("Confirmed scope", True),
        ("Outside approval · unresolved or excluded", False),
    ]:
        line(section, "Heading2")
        for item in data["items"]:
            if (item["approval"] == "CONFIRMED") == approved:
                line(
                    f"{item['status']}   /   {item['kind']}   /   {item['approval']}",
                    "Heading4",
                )
                line(item["title"])
                line(
                    f"{item['location']} · chars {item['start'] + 1}-{item['end']} · {item['quote']}",
                    "Italic",
                )
                line(item["reason"])
    line("Open questions and dependencies", "Heading2")
    for g in data["gaps"]:
        line(g["question"], "Heading4")
        line(g["impact"])
    story.append(Spacer(1, 18))
    line("Source · " + data["file"])

    def footer(c, d):
        c.setFont("Helvetica", 9)
        c.drawString(48, 32, "ScopeSignal   /   Private brief")
        c.drawRightString(547, 32, f"V{v.number}    /    {d.page}")

    doc.build(story, onFirstPage=footer, onLaterPages=footer)
    return buf.getvalue()
