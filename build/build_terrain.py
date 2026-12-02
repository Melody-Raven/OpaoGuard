#!/usr/bin/env python3
"""Build terrain texture + collision data for the web port from the official
Rusted Warfare map preview and its terrain tilesets."""
import json
import os
import random

from PIL import Image, ImageDraw, ImageFilter

ASSETS = "/workspace/games/rusted_warfare_port/Rusted Warfare/assets"
MAP_PREVIEW = ASSETS + "/maps/skirmish/[p2]Hills_(2p)_[By Tstis & KPSS]_map.png"
OUT = "/workspace/build/terrain"
TILES_W, TILES_H = 130, 130
TILE = 20
SCALE = 1  # output px per tile = TILE

KEY = (0, 138, 118)  # 0x008A76 transparency key used by RW tilesets

os.makedirs(OUT, exist_ok=True)
random.seed(7)

prev = Image.open(MAP_PREVIEW).convert("RGB").resize((TILES_W, TILES_H), Image.LANCZOS)


def load_atlas(name):
    im = Image.open(os.path.join(ASSETS, "tilesets/bitmaps", name)).convert("RGBA")
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if (r, g, b) == KEY:
                px[x, y] = (0, 0, 0, 0)
    return im


dirt = load_atlas("dirt.png")
grass = load_atlas("longgrass.png")
stone = load_atlas("mountain2mountain_ridge.png")

def atlas_tiles(im, tw=TILE):
    cols = im.width // tw
    rows = im.height // tw
    tiles = []
    for r in range(rows):
        for c in range(cols):
            t = im.crop((c * tw, r * tw, (c + 1) * tw, (r + 1) * tw))
            bbox = t.getbbox()
            if bbox and (bbox[2] - bbox[0]) > tw * 0.5:
                tiles.append(t)
    return tiles


dirt_tiles = atlas_tiles(dirt)
grass_tiles = atlas_tiles(grass)
print("dirt tiles", len(dirt_tiles), "grass tiles", len(grass_tiles))

W, H = TILES_W * TILE, TILES_H * TILE
out = Image.new("RGB", (W, H), (120, 84, 66))
draw = ImageDraw.Draw(out)

kind_grid = []
for y in range(TILES_H):
    row = []
    for x in range(TILES_W):
        r, g, b = prev.getpixel((x, y))
        if g > r + 12:
            k = 2  # grass
        elif (r + g + b) / 3 > 165:
            k = 3  # ridge / cliff (still walkable)
        else:
            k = 1  # dirt
        row.append(k)
    kind_grid.append(row)

base_colors = {1: (128, 90, 70), 2: (47, 84, 33), 3: (170, 128, 112)}
for y in range(TILES_H):
    for x in range(TILES_W):
        k = kind_grid[y][x]
        base = base_colors[k]
        jitter = random.randint(-6, 6)
        draw.rectangle([x * TILE, y * TILE, (x + 1) * TILE - 1, (y + 1) * TILE - 1],
                       fill=(max(0, base[0] + jitter), max(0, base[1] + jitter), max(0, base[2] + jitter)))
        pool = dirt_tiles if k != 2 else grass_tiles
        if k == 3:
            pool = dirt_tiles
        t = random.choice(pool) if pool else None
        if t is not None:
            out.paste(t, (x * TILE, y * TILE), t)

# a few decorative rocks/trees at ridge boundaries
for _ in range(320):
    x = random.randrange(W)
    y = random.randrange(H)
    k = kind_grid[y // TILE][x // TILE]
    if k == 3:
        draw.ellipse([x - 2, y - 2, x + 2, y + 2], fill=(70, 60, 52))

out = out.filter(ImageFilter.GaussianBlur(0.3))
out.save(os.path.join(OUT, "terrain.jpg"), quality=82, optimize=True)
out.resize((640, 640), Image.LANCZOS).save(os.path.join(OUT, "terrain_mini.jpg"), quality=78)

meta = {
    "tiles_w": TILES_W,
    "tiles_h": TILES_H,
    "tile": TILE,
    "blocked": [],  # all ground walkable on this map
    "ridge": [[1 if kind_grid[y][x] == 3 else 0 for x in range(TILES_W)] for y in range(TILES_H)],
}
json.dump(meta, open(os.path.join(OUT, "terrain.json"), "w"))
print("terrain size", out.size, os.path.getsize(os.path.join(OUT, "terrain.jpg")))
