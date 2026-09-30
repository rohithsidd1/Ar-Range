#!/usr/bin/env python3
"""Rasterize AR Range brand masters into iOS AppIcon + Android launcher densities."""

from __future__ import annotations

import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BRAND = ROOT / "assets" / "brand"
IOS = ROOT / "ios" / "ARRangeScanner" / "Images.xcassets" / "AppIcon.appiconset"
ANDROID_RES = ROOT / "android" / "app" / "src" / "main" / "res"

IOS_SIZES = {
    "icon-20@2x.png": 40,
    "icon-20@3x.png": 60,
    "icon-29@2x.png": 58,
    "icon-29@3x.png": 87,
    "icon-40@2x.png": 80,
    "icon-40@3x.png": 120,
    "icon-60@2x.png": 120,
    "icon-60@3x.png": 180,
    "icon-1024.png": 1024,
}

ANDROID_LEGACY = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}

ANDROID_FG = {
    "mipmap-mdpi": 108,
    "mipmap-hdpi": 162,
    "mipmap-xhdpi": 216,
    "mipmap-xxhdpi": 324,
    "mipmap-xxxhdpi": 432,
}


def paeth(a: int, b: int, c: int) -> int:
    p = a + b - c
    pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
    if pa <= pb and pa <= pc:
        return a
    if pb <= pc:
        return b
    return c


def read_png(path: Path) -> tuple[int, int, list[tuple[int, int, int, int]]]:
    data = path.read_bytes()
    assert data[:8] == b"\x89PNG\r\n\x1a\n"
    i = 8
    idat = b""
    plte = None
    trns = None
    w = h = bit = ct = 0
    while i < len(data):
        ln = struct.unpack(">I", data[i : i + 4])[0]
        typ = data[i + 4 : i + 8]
        chunk = data[i + 8 : i + 8 + ln]
        i += 12 + ln
        if typ == b"IHDR":
            w, h, bit, ct, _c, _f, _n = struct.unpack(">IIBBBBB", chunk)
        elif typ == b"PLTE":
            plte = [chunk[j : j + 3] for j in range(0, len(chunk), 3)]
        elif typ == b"tRNS":
            trns = chunk
        elif typ == b"IDAT":
            idat += chunk
        elif typ == b"IEND":
            break
    raw = zlib.decompress(idat)
    if ct == 3:
        pal = [(c[0], c[1], c[2]) for c in (plte or [])]
        row_bytes = (w * bit + 7) // 8
        stride = row_bytes + 1
        prev = bytearray(row_bytes)
        rows: list[bytearray] = []
        for y in range(h):
            ft = raw[y * stride]
            row = bytearray(raw[y * stride + 1 : (y + 1) * stride])
            if ft == 1:
                for x in range(len(row)):
                    left = row[x - 1] if x else 0
                    row[x] = (row[x] + left) & 255
            elif ft == 2:
                for x in range(len(row)):
                    row[x] = (row[x] + prev[x]) & 255
            elif ft == 3:
                for x in range(len(row)):
                    left = row[x - 1] if x else 0
                    row[x] = (row[x] + ((left + prev[x]) // 2)) & 255
            elif ft == 4:
                for x in range(len(row)):
                    a = row[x - 1] if x else 0
                    b = prev[x]
                    c = prev[x - 1] if x else 0
                    row[x] = (row[x] + paeth(a, b, c)) & 255
            rows.append(row)
            prev = row

        def index_at(x: int, y: int) -> int:
            row = rows[y]
            if bit == 8:
                return row[x]
            if bit == 4:
                b = row[x // 2]
                return (b >> 4) if x % 2 == 0 else (b & 0xF)
            if bit == 2:
                b = row[x // 4]
                shift = 6 - 2 * (x % 4)
                return (b >> shift) & 3
            if bit == 1:
                b = row[x // 8]
                shift = 7 - (x % 8)
                return (b >> shift) & 1
            raise ValueError(bit)

        pixels = []
        for y in range(h):
            for x in range(w):
                idx = index_at(x, y)
                r, g, b = pal[idx]
                a = 255
                if trns is not None and idx < len(trns):
                    a = trns[idx]
                pixels.append((r, g, b, a))
        return w, h, pixels

    raise ValueError(f"unsupported png {path} color type {ct}")


def write_png(path: Path, w: int, h: int, pixels: list[tuple[int, int, int, int]], alpha: bool) -> None:
    def chunk(tag: bytes, payload: bytes) -> bytes:
        return (
            struct.pack(">I", len(payload))
            + tag
            + payload
            + struct.pack(">I", zlib.crc32(tag + payload) & 0xFFFFFFFF)
        )

    raw = bytearray()
    if alpha:
        ct = 6
        for y in range(h):
            raw.append(0)
            for x in range(w):
                r, g, b, a = pixels[y * w + x]
                raw.extend((r, g, b, a))
    else:
        ct = 2
        for y in range(h):
            raw.append(0)
            for x in range(w):
                r, g, b, _a = pixels[y * w + x]
                raw.extend((r, g, b))
    ihdr = struct.pack(">IIBBBBB", w, h, 8, ct, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)


def resize(src: list[tuple[int, int, int, int]], sw: int, sh: int, tw: int, th: int) -> list[tuple[int, int, int, int]]:
    out: list[tuple[int, int, int, int]] = []
    for y in range(th):
        y0 = y * sh / th
        y1 = (y + 1) * sh / th
        for x in range(tw):
            x0 = x * sw / tw
            x1 = (x + 1) * sw / tw
            xa, xb = int(x0), min(sw, int(x1) + 1)
            ya, yb = int(y0), min(sh, int(y1) + 1)
            tr = tg = tb = ta = twt = 0.0
            for sy in range(ya, yb):
                for sx in range(xa, xb):
                    l = max(x0, sx)
                    r = min(x1, sx + 1)
                    t = max(y0, sy)
                    b = min(y1, sy + 1)
                    wt = max(0.0, r - l) * max(0.0, b - t)
                    pr, pg, pb, pa = src[sy * sw + sx]
                    tr += pr * wt
                    tg += pg * wt
                    tb += pb * wt
                    ta += pa * wt
                    twt += wt
            if twt <= 0:
                out.append((0, 0, 0, 0))
            else:
                out.append(
                    (
                        int(tr / twt + 0.5),
                        int(tg / twt + 0.5),
                        int(tb / twt + 0.5),
                        int(ta / twt + 0.5),
                    )
                )
    return out


def opaque(pixels: list[tuple[int, int, int, int]]) -> list[tuple[int, int, int, int]]:
    return [(r, g, b, 255) for r, g, b, _a in pixels]


def circle_mask(pixels: list[tuple[int, int, int, int]], size: int) -> list[tuple[int, int, int, int]]:
    cx = cy = (size - 1) / 2
    r = size / 2
    out = []
    for y in range(size):
        for x in range(size):
            pr, pg, pb, pa = pixels[y * size + x]
            d = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
            if d <= r - 1:
                a = pa
            elif d >= r:
                a = 0
            else:
                a = int(pa * (r - d) + 0.5)
            out.append((pr, pg, pb, a))
    return out


def fit_mark(src: list[tuple[int, int, int, int]], sw: int, sh: int, canvas: int, frac: float) -> list[tuple[int, int, int, int]]:
    minx, miny, maxx, maxy = sw, sh, 0, 0
    for y in range(sh):
        for x in range(sw):
            if src[y * sw + x][3] > 12:
                minx = min(minx, x)
                miny = min(miny, y)
                maxx = max(maxx, x)
                maxy = max(maxy, y)
    bw, bh = maxx - minx + 1, maxy - miny + 1
    crop = []
    for y in range(miny, maxy + 1):
        for x in range(minx, maxx + 1):
            crop.append(src[y * sw + x])
    target = int(canvas * frac)
    scale = min(target / bw, target / bh)
    tw, th = max(1, int(bw * scale + 0.5)), max(1, int(bh * scale + 0.5))
    scaled = resize(crop, bw, bh, tw, th)
    ox, oy = (canvas - tw) // 2, (canvas - th) // 2
    out = [(0, 0, 0, 0)] * (canvas * canvas)
    for y in range(th):
        for x in range(tw):
            out[(oy + y) * canvas + (ox + x)] = scaled[y * tw + x]
    return out


def main() -> None:
    app_w, app_h, app = read_png(BRAND / "icon-app.png")
    _mw, _mh, mark_dark = read_png(BRAND / "icon-mark-dark.png")

    IOS.mkdir(parents=True, exist_ok=True)
    for name, size in IOS_SIZES.items():
        pix = resize(app, app_w, app_h, size, size)
        write_png(IOS / name, size, size, opaque(pix), alpha=False)
        print("ios", name, size)

    for folder, size in ANDROID_LEGACY.items():
        dest = ANDROID_RES / folder
        dest.mkdir(parents=True, exist_ok=True)
        pix = resize(app, app_w, app_h, size, size)
        write_png(dest / "ic_launcher.png", size, size, opaque(pix), alpha=False)
        write_png(dest / "ic_launcher_round.png", size, size, circle_mask(opaque(pix), size), alpha=True)
        print("android legacy", folder, size)

    for folder, size in ANDROID_FG.items():
        dest = ANDROID_RES / folder
        dest.mkdir(parents=True, exist_ok=True)
        fg = fit_mark(mark_dark, 1024, 1024, size, 0.62)
        write_png(dest / "ic_launcher_foreground.png", size, size, fg, alpha=True)
        print("android fg", folder, size)


if __name__ == "__main__":
    main()
