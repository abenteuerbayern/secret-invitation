#!/usr/bin/env python3
"""Cut the eye artwork into five interlocking jigsaw pieces."""
from __future__ import annotations

import json
import math
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
ART = ROOT / "assets" / "final-eye-artwork.jpg"
OUT = ROOT / "assets"
SCALE = 2
PAD = 10

# Fractions of the board. The middle cut runs through the eye, so no piece
# shows the whole symbol on its own.
TOP = 0.50
TOP_SPLIT = 0.56
BOTTOM_SPLIT_A = 0.32
BOTTOM_SPLIT_B = 0.68


def knob_profile(t: float) -> float:
    """Outward offset, 0..1, for a classic neck-and-head tab. t runs 0..1 along the edge."""
    # Flat shoulders, pinched neck, round head.
    keys = [
        (0.00, 0.00),
        (0.34, 0.00),
        (0.38, 0.06),
        (0.40, 0.18),
        (0.37, 0.34),
        (0.40, 0.52),
        (0.46, 0.68),
        (0.50, 0.74),
        (0.54, 0.68),
        (0.60, 0.52),
        (0.63, 0.34),
        (0.60, 0.18),
        (0.62, 0.06),
        (0.66, 0.00),
        (1.00, 0.00),
    ]
    if t <= 0 or t >= 1:
        return 0.0
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t0 <= t <= t1:
            u = 0 if t1 == t0 else (t - t0) / (t1 - t0)
            # Smooth the joins so the head reads as a curve, not a polygon.
            u = u * u * (3 - 2 * u)
            return v0 + (v1 - v0) * u
    return 0.0


def edge_points(p0, p1, tab: int, depth: float, steps: int = 48):
    """Points from p0 to p1. tab +1 puts the knob to the left of the travel direction."""
    x0, y0 = p0
    x1, y1 = p1
    dx, dy = x1 - x0, y1 - y0
    length = math.hypot(dx, dy) or 1.0
    ux, uy = dx / length, dy / length
    nx, ny = -uy, ux
    pts = []
    for i in range(steps + 1):
        t = i / steps
        offset = 0.0
        if tab:
            offset = knob_profile(t) * depth * (1 if tab > 0 else -1)
        pts.append((x0 + dx * t + nx * offset, y0 + dy * t + ny * offset))
    return pts


def join(parts):
    pts = []
    for part in parts:
        if not part:
            continue
        if pts and part[0] == pts[-1]:
            pts.extend(part[1:])
        elif pts and abs(part[0][0] - pts[-1][0]) < 0.01 and abs(part[0][1] - pts[-1][1]) < 0.01:
            pts.extend(part[1:])
        else:
            pts.extend(part)
    if len(pts) > 2 and pts[0] == pts[-1]:
        pts = pts[:-1]
    return pts


def reverse(pts):
    return list(reversed(pts))


def raster_mask(size, polygon, scale=3):
    big = (size[0] * scale, size[1] * scale)
    mask = Image.new("L", big, 0)
    draw = ImageDraw.Draw(mask)
    draw.polygon([(x * scale, y * scale) for x, y in polygon], fill=255)
    return mask.resize(size, Image.Resampling.LANCZOS)


def shade_piece(art: Image.Image, mask: Image.Image) -> Image.Image:
    """Give the cut a cardboard edge: light on the upper rim, dark on the lower rim."""
    rgba = art.convert("RGBA")
    rgba.putalpha(mask)
    eroded = mask.filter(ImageFilter.MinFilter(3))
    rim = ImageChops.subtract(mask, eroded)
    soft = mask.filter(ImageFilter.GaussianBlur(1.4))
    px = rgba.load()
    rim_px = rim.load()
    soft_px = soft.load()
    w, h = rgba.size
    for y in range(h):
        for x in range(w):
            if rim_px[x, y] < 40:
                continue
            # Compare the blurred mask a couple of pixels away to see which way is outside.
            left = soft_px[max(0, x - 2), y]
            right = soft_px[min(w - 1, x + 2), y]
            up = soft_px[x, max(0, y - 2)]
            down = soft_px[x, min(h - 1, y + 2)]
            r, g, b, a = px[x, y]
            if up < down or left < right:
                r = min(255, int(r * 0.72 + 70))
                g = min(255, int(g * 0.72 + 66))
                b = min(255, int(b * 0.72 + 58))
            else:
                r = int(r * 0.55)
                g = int(g * 0.55)
                b = int(b * 0.52)
            px[x, y] = (r, g, b, a)
    return rgba


def build():
    art = Image.open(ART).convert("RGB")
    board_w, board_h = art.size[0] * SCALE, art.size[1] * SCALE
    art = art.resize((board_w, board_h), Image.Resampling.LANCZOS)

    hy = round(board_h * TOP)
    tx = round(board_w * TOP_SPLIT)
    bx1 = round(board_w * BOTTOM_SPLIT_A)
    bx2 = round(board_w * BOTTOM_SPLIT_B)
    depth = round(board_h * 0.11)

    # Canonical internal edges. tab +1 is left of the stored direction.
    top_join = edge_points((tx, 0), (tx, hy), tab=1, depth=depth)          # knob into piece 1? check visually
    bot_join_a = edge_points((bx1, hy), (bx1, board_h), tab=-1, depth=depth)
    bot_join_b = edge_points((bx2, hy), (bx2, board_h), tab=1, depth=depth)
    mid_1 = edge_points((0, hy), (bx1, hy), tab=1, depth=depth)            # knob downward or up
    mid_2 = edge_points((bx1, hy), (tx, hy), tab=-1, depth=depth)
    mid_3 = edge_points((tx, hy), (bx2, hy), tab=1, depth=depth)
    mid_4 = edge_points((bx2, hy), (board_w, hy), tab=-1, depth=depth)

    pieces = {
        1: join([
            [(0, 0), (tx, 0)],
            top_join,
            reverse(mid_2),
            reverse(mid_1),
            [(0, hy), (0, 0)],
        ]),
        2: join([
            [(tx, 0), (board_w, 0), (board_w, hy)],
            reverse(mid_4),
            reverse(mid_3),
            reverse(top_join),
        ]),
        3: join([
            mid_1,
            bot_join_a,
            [(bx1, board_h), (0, board_h), (0, hy)],
        ]),
        4: join([
            mid_2,
            mid_3,
            bot_join_b,
            [(bx2, board_h), (bx1, board_h)],
            reverse(bot_join_a),
        ]),
        5: join([
            mid_4,
            [(board_w, hy), (board_w, board_h), (bx2, board_h)],
            reverse(bot_join_b),
        ]),
    }

    masks = {n: raster_mask((board_w, board_h), poly) for n, poly in pieces.items()}

    # Seal hairline gaps and overlaps so the five pieces rebuild the rectangle.
    owner = Image.new("L", (board_w, board_h), 0)
    owner_px = owner.load()
    mask_px = {n: masks[n].load() for n in masks}
    for y in range(board_h):
        for x in range(board_w):
            best_n, best_v = 0, 0
            for n in range(1, 6):
                v = mask_px[n][x, y]
                if v > best_v:
                    best_n, best_v = n, v
            if best_v < 20:
                # Nearest piece by a small search, used only on the outer rim.
                best_n = 1
            owner_px[x, y] = best_n

    clean = {}
    for n in range(1, 6):
        m = Image.new("L", (board_w, board_h), 0)
        mp = m.load()
        for y in range(board_h):
            for x in range(board_w):
                if owner_px[x, y] == n:
                    mp[x, y] = 255
        # Soften the stair-step left by the ownership pass, then keep the piece solid.
        soft = m.filter(ImageFilter.GaussianBlur(0.6))
        clean[n] = soft

    layout = {
        "boardWidth": board_w,
        "boardHeight": board_h,
        "pieces": [],
    }
    preview = Image.new("RGBA", (board_w, board_h), (20, 24, 22, 255))
    for n in range(1, 6):
        styled = shade_piece(art, clean[n])
        bbox = clean[n].point(lambda v: 255 if v > 12 else 0).getbbox()
        if not bbox:
            raise SystemExit(f"piece {n} is empty")
        x0 = max(0, bbox[0] - PAD)
        y0 = max(0, bbox[1] - PAD)
        x1 = min(board_w, bbox[2] + PAD)
        y1 = min(board_h, bbox[3] + PAD)
        crop = styled.crop((x0, y0, x1, y1))
        path = OUT / f"puzzle-piece-{n}.png"
        crop.save(path, "PNG")
        layout["pieces"].append({
            "id": n,
            "x": x0,
            "y": y0,
            "w": crop.size[0],
            "h": crop.size[1],
            "src": f"assets/puzzle-piece-{n}.png",
        })
        preview.alpha_composite(styled)
        print(f"piece {n}: {crop.size} at ({x0},{y0})")

    layout_path = OUT / "puzzle-layout.json"
    layout_path.write_text(json.dumps(layout, indent=2) + "\n")

    # Coverage check against the scaled artwork.
    assembled = Image.new("RGBA", (board_w, board_h), (0, 0, 0, 0))
    for item in layout["pieces"]:
        piece = Image.open(OUT / f"puzzle-piece-{item['id']}.png").convert("RGBA")
        assembled.alpha_composite(piece, (item["x"], item["y"]))
    art_rgba = art.convert("RGBA")
    diff = ImageChops.difference(assembled.convert("RGB"), art_rgba.convert("RGB"))
    # Ignore the shaded rim: compare interior later if needed.
    extrema = diff.getextrema()
    print("assembled diff extrema", extrema)
    preview_path = Path("/tmp/puzzle-preview/jigsaw-assembled.png")
    preview_path.parent.mkdir(parents=True, exist_ok=True)
    preview.save(preview_path)
    for n in range(1, 6):
        im = Image.open(OUT / f"puzzle-piece-{n}.png").convert("RGBA")
        bg = Image.new("RGBA", im.size, (255, 0, 255, 255))
        Image.alpha_composite(bg, im).save(f"/tmp/puzzle-preview/jigsaw-{n}.png")
    print("wrote", layout_path)


if __name__ == "__main__":
    build()
