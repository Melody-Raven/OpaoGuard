#!/usr/bin/env python3
"""Render a Rusted Warfare (Tiled) map Ground+Items layer to a PNG backdrop,
and emit a JSON collision/ore/spawn description.

Usage: python3 render_map.py "<map>.tmx" <outdir>
"""
import base64
import gzip
import json
import os
import re
import struct
import sys

from PIL import Image

FLIP_H = 0x80000000
FLIP_V = 0x40000000
FLIP_D = 0x20000000


def local(t):
    return t & 0x0FFFFFFF


def parse_tmx(path):
    s = open(path, encoding="utf-8").read()
    head = re.search(r'<map[^>]*width="(\d+)" height="(\d+)"[^>]*tilewidth="(\d+)" tileheight="(\d+)"', s)
    mw, mh, tw, th = map(int, head.groups())

    tilesets = {}
    for m in re.finditer(
        r'<tileset firstgid="(\d+)" name="([^"]*)" tilewidth="(\d+)" tileheight="(\d+)" tilecount="(\d+)" columns="(\d+)">(.*?)</tileset>',
        s, re.S):
        fg, name, ttw, tth, count, cols, body = m.groups()
        img = re.search(r'<image source="([^"]*)"', body)
        margin = re.search(r'margin="(\d+)"', body)
        spacing = re.search(r'spacing="(\d+)"', body)
        props = {}
        for pm in re.finditer(r'<tile id="(\d+)">\s*<properties>(.*?)</properties>', body, re.S):
            props[int(pm.group(1))] = re.findall(r'name="([^"]*)"', pm.group(2))
        tilesets[int(fg)] = dict(name=name, img=img.group(1) if img else None,
                                 tw=int(ttw), th=int(tth), count=int(count), cols=int(cols),
                                 margin=int(margin.group(1)) if margin else 0,
                                 spacing=int(spacing.group(1)) if spacing else 0, props=props)

    layers = {}
    for m in re.finditer(r'<layer name="([^"]*)"[^>]*>(.*?)</layer>', s, re.S):
        name, body = m.groups()
        dm = re.search(r'<data encoding="base64" compression="([^"]*)">(.*?)</data>', body, re.S)
        if not dm:
            continue
        comp, data = dm.group(1), dm.group(2).strip()
        raw = base64.b64decode(data)
        if comp == 'gzip':
            raw = gzip.decompress(raw)
        elif comp == 'zlib':
            import zlib
            raw = zlib.decompress(raw)
        gids = list(struct.unpack('<%dI' % (len(raw) // 4), raw))
        layers[name] = gids
    return mw, mh, tw, th, tilesets, layers


def tile_image(tilesets, gid):
    g = local(gid)
    if g == 0:
        return None
    fg = None
    for f in sorted(tilesets):
        if f <= g:
            fg = f
    if fg is None:
        return None
    ts = tilesets[fg]
    idx = g - fg
    if ts['img'] is None or idx < 0 or idx >= ts['count']:
        return None
    col = idx % ts['cols']
    row = idx // ts['cols']
    x = ts['margin'] + col * (ts['tw'] + ts['spacing'])
    y = ts['margin'] + row * (ts['th'] + ts['spacing'])
    return ts['img'], x, y, ts['tw'], ts['th'], idx


def main():
    tmx = sys.argv[1]
    outdir = sys.argv[2]
    os.makedirs(outdir, exist_ok=True)
    mw, mh, tw, th, tilesets, layers = parse_tmx(tmx)
    base = os.path.dirname(tmx)

    imgs = {}
    ts_base = os.path.normpath(os.path.join(base, '..', '..', 'tilesets'))
    def get_img(rel):
        if rel not in imgs:
            p = os.path.normpath(os.path.join(base, rel))
            if not os.path.exists(p):
                p = os.path.normpath(os.path.join(ts_base, rel))
            imgs[rel] = Image.open(p).convert('RGBA')
        return imgs[rel]

    out = Image.new('RGBA', (mw * tw, mh * th), (0, 0, 0, 255))
    water = [[0] * mw for _ in range(mh)]
    ore = []
    for lname in ('Ground', 'Items'):
        gids = layers.get(lname)
        if not gids:
            continue
        for i, gid in enumerate(gids):
            if not gid:
                continue
            info = tile_image(tilesets, gid)
            if not info:
                continue
            rel, sx, sy, w, h, idx = info
            fx, fy = i % mw, i // mw
            tile = get_img(rel).crop((sx, sy, sx + w, sy + h))
            if gid & FLIP_H:
                tile = tile.transpose(Image.FLIP_LEFT_RIGHT)
            if gid & FLIP_V:
                tile = tile.transpose(Image.FLIP_TOP_BOTTOM)
            out.alpha_composite(tile, (fx * tw, fy * th))
            # classify
            ts = None
            for f in sorted(tilesets):
                if f <= local(gid):
                    ts = tilesets[f]
            nm = ts['name'].lower() if ts else ''
            props = ts['props'].get(idx, []) if ts else []
            if 'water' in props or 'water' in nm:
                water[fy][fx] = 1
            if 'res_pool' in props:
                ore.append((fx, fy))

    # scale down to max 1400px
    maxpx = 1400
    scale = min(1.0, maxpx / max(out.size))
    if scale < 1.0:
        out = out.resize((int(out.width * scale), int(out.height * scale)), Image.LANCZOS)
    out.convert('RGB').save(os.path.join(outdir, 'map.jpg'), quality=88, optimize=True)

    # water grid at 1/2 tile resolution for lighter payload
    step = 2
    gw, gh = (mw + step - 1) // step, (mh + step - 1) // step
    grid = []
    for gy in range(gh):
        row = []
        for gx in range(gw):
            cnt = 0
            tot = 0
            for yy in range(gy * step, min(mh, gy * step + step)):
                for xx in range(gx * step, min(mw, gx * step + step)):
                    tot += 1
                    cnt += water[yy][xx]
            row.append(1 if cnt * 2 >= tot else 0)
        grid.append(row)

    # cluster ore tiles
    patches = []
    seen = set()
    for (x, y) in ore:
        if (x, y) in seen:
            continue
        stack = [(x, y)]
        pts = []
        seen.add((x, y))
        while stack:
            cx, cy = stack.pop()
            pts.append((cx, cy))
            for dx in range(-3, 4):
                for dy in range(-3, 4):
                    nx, ny = cx + dx, cy + dy
                    if (nx, ny) in ore and (nx, ny) not in seen:
                        seen.add((nx, ny))
                        stack.append((nx, ny))
        if len(pts) >= 2:
            patches.append((sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts), len(pts)))

    meta = dict(width=mw, height=mh, tile=tw, img_w=out.width, img_h=out.height,
                water=grid, ore=[[round(a, 1), round(b, 1), c] for a, b, c in patches])
    json.dump(meta, open(os.path.join(outdir, 'map.json'), 'w'))
    print('map', mw, mh, 'ore patches', len(patches), 'water cells', sum(map(sum, grid)), 'out', out.size)


if __name__ == '__main__':
    main()
