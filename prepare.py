#!/usr/bin/env python3
"""Create the six QR codes for a public base URL.

Usage:
  python3 prepare.py https://your-public-site.example

The site must already be reachable at that address. Each guest card points
to one personal page. The host card points to the shared finale.
"""
import sys
from pathlib import Path

try:
    import qrcode
except ImportError:
    raise SystemExit('Install once: python3 -m pip install "qrcode[pil]"')

if len(sys.argv) != 2:
    raise SystemExit("Usage: python3 prepare.py https://your-public-site.example")

base = sys.argv[1].rstrip("/")
if not (base.startswith("https://") or base.startswith("http://")):
    raise SystemExit("The address must start with http:// or https://")


out = Path(__file__).resolve().parent / "qr-codes"
out.mkdir(exist_ok=True)

targets = [(f"person-{n}-qr.png", f"{base}/pages/person-{n}.html") for n in range(1, 6)]
targets.append(("together-qr.png", f"{base}/together.html"))

for name, url in targets:
    qr = qrcode.QRCode(
        error_correction=qrcode.constants.ERROR_CORRECT_H,
        box_size=12,
        border=4,
    )
    qr.add_data(url)
    qr.make(fit=True)
    qr.make_image(fill_color="black", back_color="white").save(out / name)
    print(f"{name}: {url}")

print(f"Saved QR codes in {out}")
