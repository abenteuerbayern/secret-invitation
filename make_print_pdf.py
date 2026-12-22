#!/usr/bin/env python3
"""Build the printable A4 card PDF for the secret invitation."""
from pathlib import Path

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "print" / "invitation-cards.pdf"
QR = ROOT / "qr-codes"

GREEN = (0.122, 0.541, 0.322)
INK = (0.102, 0.110, 0.102)
MUTED = (0.28, 0.28, 0.28)
LINE = (0.45, 0.43, 0.40)

GUEST_CARDS = [
    (1, "Scan the code. Solve your clue alone. Keep the word until you are together."),
    (2, "Scan the code. Solve your clue alone. Keep the word until you are together."),
    (3, "Scan the code. Solve your clue alone. Keep the word until you are together."),
    (4, "Scan the code. Solve your clue alone. Keep the word until you are together."),
    (5, "Scan the code. This card has no question. Keep the piece until you are together."),
]


def wrap(text, font, size, width):
    words = text.split()
    lines = []
    current = ""
    for word in words:
        trial = word if not current else current + " " + word
        if pdfmetrics.stringWidth(trial, font, size) <= width:
            current = trial
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


def draw_guest_card(c, x, y, w, h, number, text):
    c.setStrokeColorRGB(*LINE)
    c.setDash(3, 2)
    c.setLineWidth(0.8)
    c.roundRect(x, y, w, h, 6, stroke=1, fill=0)
    c.setDash()

    c.setFillColorRGB(*GREEN)
    c.setFont("Times-Bold", 16)
    title = f"Trail {number}"
    c.drawCentredString(x + w / 2, y + h - 22, title)

    c.setFillColorRGB(*INK)
    c.setFont("Times-Roman", 9)
    lines = wrap(text, "Times-Roman", 9, w - 18)
    text_y = y + h - 38
    for line in lines:
        c.drawCentredString(x + w / 2, text_y, line)
        text_y -= 12

    qr_size = 42 * mm
    qr_x = x + (w - qr_size) / 2
    qr_y = y + 22
    c.drawImage(
        str(QR / f"person-{number}-qr.png"),
        qr_x,
        qr_y,
        width=qr_size,
        height=qr_size,
        mask="auto",
        preserveAspectRatio=True,
    )

    c.setFillColorRGB(*INK)
    c.setFont("Times-Bold", 9)
    c.drawCentredString(x + w / 2, y + 10, f"Fragment {number} of 5")


def draw_guest_page(c, page_w, page_h):
    margin = 12 * mm
    gap = 5 * mm
    header_h = 16 * mm
    card_w = (page_w - 2 * margin - gap) / 2
    card_h = (page_h - 2 * margin - header_h - 2 * gap) / 3

    c.setFillColorRGB(*GREEN)
    c.setFont("Times-Bold", 11)
    c.drawString(margin, page_h - margin - 4, "Five trails")
    c.setFillColorRGB(*MUTED)
    c.setFont("Times-Roman", 9)
    c.drawString(margin, page_h - margin - 16, "Cut on the dashed lines. Give each person only their own card.")

    positions = []
    for row in range(3):
        top = page_h - margin - header_h - row * (card_h + gap)
        y = top - card_h
        positions.append((margin, y))
        positions.append((margin + card_w + gap, y))

    for (number, text), (x, y) in zip(GUEST_CARDS, positions):
        draw_guest_card(c, x, y, card_w, card_h, number, text)

    # The sixth slot stays empty so all five cards keep the same size.


def draw_host_page(c, page_w, page_h):
    margin = 16 * mm
    c.setFillColorRGB(*GREEN)
    c.setFont("Times-Bold", 12)
    c.drawCentredString(page_w / 2, page_h - margin - 6, "Host card")
    c.setFillColorRGB(*INK)
    c.setFont("Times-Bold", 18)
    c.drawCentredString(page_w / 2, page_h - margin - 28, "Open only when everyone is here")
    c.setFillColorRGB(*MUTED)
    c.setFont("Times-Roman", 10)
    c.drawCentredString(page_w / 2, page_h - margin - 44, "Keep this card. Do not hand it out with the five trails.")

    card_w = 110 * mm
    card_h = 108 * mm
    x = (page_w - card_w) / 2
    y = (page_h - card_h) / 2 - 6 * mm

    c.setStrokeColorRGB(*LINE)
    c.setDash(3, 2)
    c.setLineWidth(0.9)
    c.roundRect(x, y, card_w, card_h, 8, stroke=1, fill=0)
    c.setDash()

    c.setFillColorRGB(*GREEN)
    c.setFont("Times-Bold", 16)
    c.drawCentredString(page_w / 2, y + card_h - 22, "The last door")

    c.setFillColorRGB(*INK)
    c.setFont("Times-Roman", 10)
    lines = wrap(
        "When all five are here, scan this code together.",
        "Times-Roman",
        10,
        card_w - 24,
    )
    text_y = y + card_h - 40
    for line in lines:
        c.drawCentredString(page_w / 2, text_y, line)
        text_y -= 13

    qr_size = 62 * mm
    qr_y = text_y - 8 - qr_size
    c.drawImage(
        str(QR / "together-qr.png"),
        (page_w - qr_size) / 2,
        qr_y,
        width=qr_size,
        height=qr_size,
        mask="auto",
        preserveAspectRatio=True,
    )
    c.setFillColorRGB(*INK)
    c.setFont("Times-Bold", 11)
    c.drawCentredString(page_w / 2, qr_y - 16, "Four words. Five pieces.")


def main():
    missing = [QR / f"person-{n}-qr.png" for n in range(1, 6)] + [QR / "together-qr.png"]
    missing = [p for p in missing if not p.exists()]
    if missing:
        raise SystemExit("Missing QR codes: " + ", ".join(p.name for p in missing))

    OUT.parent.mkdir(exist_ok=True)
    page_w, page_h = A4
    c = canvas.Canvas(str(OUT), pagesize=A4)
    c.setTitle("Secret invitation print cards")
    c.setAuthor("Secret invitation")
    draw_guest_page(c, page_w, page_h)
    c.showPage()
    draw_host_page(c, page_w, page_h)
    c.save()
    print(OUT)


if __name__ == "__main__":
    main()
