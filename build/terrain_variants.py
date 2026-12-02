#!/usr/bin/env python3
"""Create terrain variants and compare."""
import os
from PIL import Image, ImageEnhance, ImageFilter

PREV = "/workspace/build/../public/games/assets/game/terrain.jpg".replace("/build/..", "")
BASE = "/workspace/public/games/assets/game"
PREVIEW = BASE + "/terrain.jpg"
OUT = "/workspace/build/terrain_variants"
os.makedirs(OUT, exist_ok=True)

cur = Image.open(BASE + "/terrain.jpg").convert("RGB")
prev = Image.open(PREVIEW).convert("RGB").resize((160, 160), Image.LANCZOS).resize(cur.size, Image.LANCZOS)
prev = ImageEnhance.Color(prev).enhance(1.25)
prev = ImageEnhance.Contrast(prev).enhance(1.12)
prev = ImageEnhance.Brightness(prev).enhance(0.92)

# v1: smooth preview base + 35% texture
v1 = Image.blend(prev, cur, 0.34)
v1 = v1.filter(ImageFilter.GaussianBlur(0.4))
v1 = ImageEnhance.Sharpness(v1).enhance(1.25)
v1.save(OUT + "/v1.jpg", quality=84, optimize=True)
v1.resize((512, 512), Image.LANCZOS).save(OUT + "/v1_small.jpg", quality=83)

# v2: current texture softened
v2 = cur.filter(ImageFilter.GaussianBlur(0.9))
v2 = Image.blend(prev, v2, 0.55)
v2 = ImageEnhance.Contrast(v2).enhance(1.08)
v2.save(OUT + "/v2.jpg", quality=84, optimize=True)
v2.resize((512, 512), Image.LANCZOS).save(OUT + "/v2_small.jpg", quality=83)

# v3: mostly preview, slight tiling detail, warmer
v3 = Image.blend(prev, cur, 0.18)
v3 = v3.filter(ImageFilter.GaussianBlur(0.6))
v3 = ImageEnhance.Sharpness(v3).enhance(1.4)
v3 = ImageEnhance.Brightness(v3).enhance(1.02)
v3.save(OUT + "/v3.jpg", quality=84, optimize=True)
v3.resize((512, 512), Image.LANCZOS).save(OUT + "/v3_small.jpg", quality=83)
print("ok", [f for f in os.listdir(OUT)])
