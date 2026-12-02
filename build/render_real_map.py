#!/usr/bin/env python3
"""Render the real Rusted Warfare skirmish map (TMX Ground+Items layers) to a
single terrain backdrop, exactly like the PC game shows it."""
import base64
import gzip
import json
import os
import re
import sys
import zlib

from PIL import Image

TMX_DIR = "/tmp/rwx/Rusted Warfare/assets/maps/skirmish"
TS_DIR = "/tmp/rwx/Rusted Warfare/assets/tilesets"
MAP_NAME = sys.argv[1] if len(sys.argv) > 1 else "Hills_(2p)_[By Tstis & KPSS].tmx"
# find file containing the name
cand = [f for f in os.listdir(TMX_DIR) if f.endswith(".tmx") and MAP_NAME.split(";")[-1].replace("[p2]", "") in f]
print("candidates", cand[:5])
tmx_path = os.path.join(TMX_DIR, cand[0])
OUT = "/workspace/public/games/assets/game"
TILE = 20
FLIP_H, FLIP_V, FLIP_D = 0x80000000, 0x40000000, 0x20000000


def parse(tmx_path):
    s = open(tmx_path, encoding="utf-8").read()
    head = re.search(r'<map[^>]*width="(\d+)" height="(\d+)"', s)
    mw, mh = int(head.group(1)), int(head.group(2))
    tilesets = {}

    def read_ts(fg, name, body):
        img = re.search(r'<image source="([^"]*)"(?: trans="([0-9a-fA-F]{6})")?', body)
        props = {}
        for pm in re.finditer(r'<tile id="(\d+)">\s*<properties>(.*?)</properties>', body, re.S):
            props[int(pm.group(1))] = re.findall(r'name="([^"]*)"', pm.group(2))
        tilesets[int(fg)] = dict(name=name, img=img.group(1) if img else None,
                                 trans=img.group(2) if img and img.group(2) else None,
                                 tw=int(m.group(3)) if False else 20, th=20,
                                 count=int(m.group(5)), cols=int(m.group(6)), props=props)

    for m in re.finditer(
        r'<tileset firstgid="(\d+)" name="([^"]*)" tilewidth="(\d+)" tileheight="(\d+)" tilecount="(\d+)" columns="(\d+)">(.*?)</tileset>',
        s, re.S):
        fg, name, ttw, tth, count, cols, body = m.groups()
        img = re.search(r'<image source="([^"]*)"(?: trans="([0-9a-fA-F]{6})")?', body)
        props = {}
        for pm in re.finditer(r'<tile id="(\d+)">\s*<properties>(.*?)</properties>', body, re.S):
            props[int(pm.group(1))] = re.findall(r'name="([^"]*)"', pm.group(2))
        tilesets[int(fg)] = dict(name=name, img=img.group(1) if img else None,
                                 trans=img.group(2) if img and img.group(2) else None,
                                 tw=int(ttw), th=int(tth), count=int(count), cols=int(cols),
                                 props=props)
    # external .tsx tilesets
    for m in re.finditer(r'<tileset firstgid="(\d+)" source="([^"]+)"/>', s):
        fg, src = int(m.group(1)), m.group(2)
        p = os.path.join(TS_DIR, src)
        if not os.path.exists(p):
            continue
        body = open(p, encoding="utf-8").read()
        tm = re.search(r'<tileset[^>]*name="([^"]*)"[^>]*tilewidth="(\d+)" tileheight="(\d+)"', body)
        if not tm:
            continue
        name, ttw, tth = tm.groups()
        tc = re.search(r'tilecount="(\d+)"', body)
        cl = re.search(r'columns="(\d+)"', body)
        img = re.search(r'<image source="([^"]*)"(?: trans="([0-9a-fA-F]{6})")?', body)
        props = {}
        for pm in re.finditer(r'<tile id="(\d+)">\s*<properties>(.*?)</properties>', body, re.S):
            props[int(pm.group(1))] = re.findall(r'name="([^"]*)"', pm.group(2))
        # derive count/cols from the actual image when tsx omits them
        img_src = img.group(1) if img else None
        iw = ih = 0
        if img_src:
            p_img = resolve(img_src)
            if p_img:
                _im = Image.open(p_img)
                iw, ih = _im.size
        cols = int(cl.group(1)) if cl else (max(1, iw // int(ttw)) if iw else 1)
        count = int(tc.group(1)) if tc else (cols * max(1, ih // int(tth)) if ih else 1)
        tilesets[fg] = dict(name=name, img=img_src,
                            trans=img.group(2) if img and img.group(2) else None,
                            tw=int(ttw), th=int(tth), count=count, cols=cols,
                            props=props)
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
            raw = zlib.decompress(raw)
        layers[name] = list(_short(raw))
    return mw, mh, tilesets, layers


def _short(raw):
    # RW maps may store 16-bit gids when all gids < 65536
    if len(raw) % 4 == 0:
        vals32 = struct32 = list(_u32(raw))
        # heuristics: 32-bit if any high word nonzero
        u16 = list(_u16(raw))
        if len(u16) == len(vals32) * 2:
            # check second words all zero
            if all(u16[i * 2 + 1] == 0 for i in range(len(vals32))):
                return vals32
        return vals32
    return list(_u16(raw))


def _u32(raw):
    import struct
    return struct.unpack('<%dI' % (len(raw) // 4), raw)


def _u16(raw):
    import struct
    return struct.unpack('<%dH' % (len(raw) // 2), raw)


def resolve(rel):
    cands = [
        os.path.join(TS_DIR, rel),
        os.path.join(TS_DIR, "bitmaps", os.path.basename(rel)),
        os.path.join(TS_DIR, "ridges", "bitmaps", os.path.basename(rel)),
        os.path.join(TS_DIR, "terrain", "bitmaps", os.path.basename(rel)),
        os.path.join(os.path.dirname(tmx_path), rel),
        os.path.join(os.path.dirname(tmx_path), "..", rel),
    ]
    for c in cands:
        if os.path.exists(c):
            return c
    return None


imgs = {}


def get_img(rel, trans):
    key = (rel, trans)
    if key not in imgs:
        p = resolve(rel)
        if not p:
            imgs[key] = None
        else:
            im = Image.open(p).convert("RGBA")
            if trans:
                tr = tuple(int(trans[i:i + 2], 16) for i in (0, 2, 4))
                px = im.load()
                for y in range(im.height):
                    for x in range(im.width):
                        r, g, b, a = px[x, y]
                        if (r, g, b) == tr:
                            px[x, y] = (0, 0, 0, 0)
            imgs[key] = im
    return imgs[key]


def main():
    mw, mh, tilesets, layers = parse(tmx_path)
    gids = layers.get('Ground', []) + layers.get('Items', [])
    print("map", mw, "x", mh, "tilesets", len(tilesets), "layers", list(layers))
    out = Image.new("RGBA", (mw * TILE, mh * TILE), (0, 0, 0, 255))
    missing = set()
    for li, lname in enumerate(('Ground', 'Items')):
        gl = layers.get(lname)
        if not gl:
            continue
        for i, gid in enumerate(gl):
            if gid == 0:
                continue
            g = gid & 0x0FFFFFFF
            fgs = sorted(f for f in tilesets if f <= g)
            if not fgs:
                continue
            fg = fgs[-1]
            ts = tilesets[fg]
            idx = g - fg
            if idx >= ts['count']:
                continue
            im = get_img(ts['img'], ts['trans'])
            if im is None:
                missing.add(ts['img'])
                continue
            col, row = idx % ts['cols'], idx // ts['cols']
            tile = im.crop((col * ts['tw'], row * ts['th'], (col + 1) * ts['tw'], (row + 1) * ts['th']))
            if gid & FLIP_H:
                tile = tile.transpose(Image.FLIP_LEFT_RIGHT)
            if gid & FLIP_V:
                tile = tile.transpose(Image.FLIP_TOP_BOTTOM)
            if gid & FLIP_D:
                tile = tile.transpose(Image.ROTATE_90).transpose(Image.FLIP_LEFT_RIGHT)
            x, y = (i % mw) * TILE, (i // mw) * TILE
            out.alpha_composite(tile, (x, y))
    print("missing tileset images:", sorted(missing)[:8])
    # background fill for empty = use most common border tile color (grass)
    rgb = out.convert("RGB")
    # RW maps show black outside playable area; fill remaining black with dark grass
    rgb.save(OUT + "/terrain.jpg", quality=85, optimize=True)
    rgb.resize((min(640, mw * TILE), min(640, mh * TILE)), Image.LANCZOS).save(OUT + "/terrain_mini.jpg", quality=80)
    meta = dict(w=mw, h=mh, tile=TILE, name=cand[0])
    json.dump(meta, open(OUT + "/terrain_meta.json", "w"))
    print("saved", rgb.size, os.path.getsize(OUT + "/terrain.jpg"))


main()
