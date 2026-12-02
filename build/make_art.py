#!/usr/bin/env python3
"""Generate unit icons + portal cover art from genuine Rusted Warfare sprites."""
import os
from PIL import Image, ImageDraw, ImageFilter

SRC = "/workspace/games/rusted_warfare_port/Rusted Warfare/assets/units"
GAME = "/workspace/games/assets/game"
IMG = "/workspace/games/assets/img"
os.makedirs(IMG, exist_ok=True)
os.makedirs(GAME + "/icons", exist_ok=True)


def frame(path, n):
    im = Image.open(os.path.join(SRC, path)).convert("RGBA")
    fw = im.width // n
    return im.crop((0, 0, fw, im.height))


units = {
    "tank": ("tanks/tank.png", 3),
    "laser": ("laser_tank/laser_tank.png", 3),
    "mammoth": ("mammoth_tank/mammoth_tank.png", 3),
    "heli": ("helicopter/helicopter.png", 1),
    "harvester": ("extractor/extractor.png", 4),
    "hq": ("laboratory/base.png", 1),
}
for name, (p, n) in units.items():
    im = frame(p, n)
    scale = 3
    im = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
    im.save(f"{GAME}/icons/{name}.png")

# cover: terrain slice + units
terrain = Image.open(GAME + "/terrain.jpg").convert("RGB")
W, H = 1200, 675
# crop a representative chunk of the map (west base area)
crop = terrain.crop((80, 700, 80 + int(2600 * 0.55), 700 + int(2600 * 0.55 * H / W)))
cover = crop.resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))
cover = cover.point(lambda v: int(min(255, v * 0.92 + 8)))
cover = cover.convert("RGBA")

# dark blue tactical grade
overlay = Image.new("RGBA", (W, H), (6, 14, 24, 86))
cover = Image.alpha_composite(cover, overlay)

# vignette
vig = Image.new("L", (W, H), 0)
d = ImageDraw.Draw(vig)
d.ellipse([-W * 0.35, -H * 0.5, W * 1.35, H * 1.5], fill=90)
vig = vig.filter(ImageFilter.GaussianBlur(160))
black = Image.new("RGBA", (W, H), (0, 0, 0, 255))
cover = Image.composite(cover, black, vig.point(lambda v: 255 - (v // 2)))

# glow blobs
glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.ellipse([640, 250, 1080, 690], fill=(50, 130, 255, 60))
gd.ellipse([820, 330, 1010, 540], fill=(255, 140, 40, 60))
gd.ellipse([180, 380, 520, 720], fill=(255, 90, 40, 38))
glow = glow.filter(ImageFilter.GaussianBlur(70))
cover = Image.alpha_composite(cover, glow)


def paste_unit(img, name, scale, cx, cy, angle=0, shadow=True, alpha=255):
    im = frame(units[name][0], units[name][1])
    im = im.resize((int(im.width * scale), int(im.height * scale)), Image.NEAREST)
    if angle:
        im = im.rotate(angle, expand=True, resample=Image.NEAREST)
    if shadow:
        sh = Image.new("RGBA", im.size, (0, 0, 0, 0))
        sh.paste((0, 0, 0, 110), (0, 0), im)
        sh = sh.filter(ImageFilter.GaussianBlur(6))
        img.alpha_composite(sh, (int(cx - im.width / 2) + 8, int(cy - im.height / 2) + 12))
    if alpha < 255:
        a = im.getchannel("A").point(lambda v: v * alpha // 255)
        im.putalpha(a)
    img.alpha_composite(im, (int(cx - im.width / 2), int(cy - im.height / 2)))
    return im


# vehicles
paste_unit(cover, "mammoth", 7.0, 880, 430, angle=-12)
paste_unit(cover, "laser", 6.0, 620, 480, angle=8)
paste_unit(cover, "tank", 5.0, 470, 400, angle=-4)
paste_unit(cover, "heli", 4.2, 330, 210, angle=18)
paste_unit(cover, "harvester", 4.6, 1030, 240, angle=6)

def paste_turret(img, path, frames, scale, cx, cy, angle):
    im = frame(path, frames)
    im = im.resize((int(im.width * scale), int(im.height * scale)), Image.NEAREST)
    im = im.rotate(angle, expand=True, resample=Image.NEAREST)
    img.alpha_composite(im, (int(cx - im.width / 2), int(cy - im.height / 2)))

paste_turret(cover, "mammoth_tank/mammoth_tank_turret.png", 1, 7.0, 880, 430, 18)
paste_turret(cover, "laser_tank/laser_tank_turret.png", 1, 6.0, 620, 480, -22)
paste_turret(cover, "tanks/tank_turret.png", 1, 5.0, 470, 400, 14)

# dust trail
dust = Image.new("RGBA", (W, H), (0, 0, 0, 0))
dd = ImageDraw.Draw(dust)
for i, (x, y, r) in enumerate([(700, 520, 60), (740, 540, 46), (780, 552, 34), (820, 560, 24)]):
    dd.ellipse([x - r, y - r * 0.6, x + r, y + r * 0.6], fill=(190, 150, 110, 26))
cover = Image.alpha_composite(cover, dust.filter(ImageFilter.GaussianBlur(22)))

# scanlines for a slightly retro feel
scan = Image.new("RGBA", (W, H), (0, 0, 0, 0))
sd = ImageDraw.Draw(scan)
for y in range(0, H, 4):
    sd.line([(0, y), (W, y)], fill=(0, 0, 0, 18))
cover = Image.alpha_composite(cover, scan)

cover.convert("RGB").save(f"{IMG}/rw-cover.jpg", quality=88, optimize=True)
cover.resize((600, 338), Image.LANCZOS).convert("RGB").save(f"{IMG}/rw-thumb.jpg", quality=84, optimize=True)
cover.crop((0, 0, W, 420)).resize((1200, 420), Image.LANCZOS).convert("RGB").save(f"{IMG}/rw-banner.jpg", quality=86, optimize=True)
print("assets done", os.listdir(IMG))
