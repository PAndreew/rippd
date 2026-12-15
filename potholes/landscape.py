"""Bake road materials, irregular impact bowls and vegetation. Requires Pillow and NumPy."""

from PIL import Image, ImageDraw, ImageFilter, ImageOps
import numpy as np, math as m, random as rr, os

rr.seed(134)
rng = np.random.default_rng(42)
rand = rr.random
os.makedirs("art", exist_ok=True)


def pic(name):
    return Image.open("scenery/" + name + ".jpg").convert("RGB")


def img(a):
    return Image.fromarray(np.uint8(np.clip(a, 0, 255)))


def save(a, name, q=90):
    a.save("art/" + name + ".webp", quality=q, method=4)


def lum(name, size):
    return np.array(pic(name).convert("L").resize(size), dtype="f")


def noise(sz, w, h=None):
    return (
        np.array(
            img(rng.normal(128, 43, (h or w, w))).resize(sz, Image.Resampling.BICUBIC),
            dtype="f",
        )
        - 128
    )


# Use only the landscape, not the car, in the supplied image. Extend the edges for camera yaw.
scene = pic("reference").crop((0, 21, 585, 276))
# Remove a foreground pine from the distant panorama so it doesn't stick to the sky.
yy, xx = np.indices((255, 585))
src = np.array(scene, dtype="f")
alpha = np.clip((xx - 174) / 34, 0, 1) * np.clip((445 - xx) / 120, 0, 1)
u = np.minimum(584, xx + 127)
scene = img(src * (1 - alpha[:, :, None]) + src[yy, u] * alpha[:, :, None])
scene = scene.resize((1720, 540), Image.Resampling.LANCZOS)
a = Image.new("RGB", (3160, 540))
a.paste(scene, (720, 0))
flip = ImageOps.mirror(scene)
a.paste(flip, (2440, 0))
a.paste(flip, (-1000, 0))
save(a, "pass", 94)
a = np.array(pic("valley").resize((3160, 540)), dtype="f")
a = a * [1.23, 0.9, 0.79] + [15, 5, 14]
save(img(a), "basin", 93)
for d in range(2):
    size = (1024, 2048)
    y, x = np.indices(size[::-1], dtype="f")
    x /= 1024
    y /= 2048
    texture = np.tile(lum("gravel_road" if d else "asphalt_02", (1024, 1024)), (2, 1))
    texture -= texture.mean()
    wear = lum("road_damaged", size)
    wear -= wear.mean()
    fine = noise(size, 1024, 2048) * 0.16 + noise(size, 134, 212) * 0.095
    trackmarks = sum(
        np.exp(-(((x - t) / 0.043) ** 2)) for t in [0.18, 0.315, 0.68, 0.82]
    )
    v = (
        texture * 1.14
        + wear * 0.48
        + fine
        - trackmarks * 8
        + noise(size, 120, 2) * 0.083
    )
    edge = np.abs(x - 0.5)
    v -= np.clip((edge - 0.445) * 18, 0, 1) * 18
    if not d:
        paint = np.clip(
            (0.006 - abs(edge - 0.454) + noise(size, 600, 400) * 0.000017) * 1500, 0, 1
        ) * np.clip(0.77 + wear * 0.016 + fine * 0.024, 0, 1)
        center = np.clip((0.005 - abs(edge - 0.008)) * 1800, 0, 1) * np.clip(
            0.67 + wear * 0.025 + fine * 0.021, 0, 1
        )
        a = (
            (v + paint * 141)[:, :, None]
            + [81, 76, 87]
            + center[:, :, None] * [158, 106, 38]
        )
    else:
        a = v[:, :, None] + [161, 103, 71]
    # Gravel and leaf litter on broken edges
    b = lum("forest_ground_04", size)
    w = np.clip(
        (edge - 0.458) * 22 + noise(size, 26, 82) * 0.0035 + fine * 0.018, 0, 1
    )[:, :, None]
    a = a * (1 - w) + (b[:, :, None] * [1.36, 0.97, 0.75]) * w
    save(img(a), "road" + str(d), 91)
    a = np.asarray(pic("grass_path_2" if d else "forest_ground_04"), dtype="f")
    a = a * ([0.95, 0.68, 0.55] if d else [1.32, 1.08, 0.72]) + [0, -6, 5]
    save(img(a), "earth" + str(d), 83)
# Relief decals. XY coordinates match physics.rim; sharp broken upper edge, rough inward slope, stone floor.
size = (384, 384)
py, px = np.indices(size, dtype="f") / 384 * 2.6 - 1.3
ang = np.arctan2(py, px)
length = np.hypot(px, py)
for n in range(8):
    rim = (
        0.94
        + 0.094 * np.sin(3 * ang + n)
        + 0.065 * np.cos(5 * ang + 2 * n)
        + 0.05 * np.sin(8 * ang - n)
        + 0.032 * np.cos(13 * ang + n)
        + 0.028 * np.sin(21 * ang - 2 * n)
    )
    grain = noise(size, 340)
    coarse = noise(size, 87)
    med = noise(size, 32)
    fine = coarse * 0.34 + grain * 0.32 + med * 0.15
    r = length / rim + fine * 0.001
    rock = lum("forest_ground_04", size)
    rock -= rock.mean()
    slope = np.clip((r - 0.61) * 2.65, 0, 1)
    lit = np.clip((px + py) * 0.65, -1, 1)
    lip = np.exp(-(((r - 1.022) / 0.048) ** 2))
    shadow = np.clip((r - 0.76) * 9, 0, 1) * np.clip((1 - r) * 9, 0, 1)
    v = (
        83
        + fine * 0.66
        + rock * 0.72
        + slope * (12 + lit * 93 + coarse * 0.65)
        + lip * (57 + grain * 0.65)
        - shadow * 25
    )
    alpha = np.clip((1.11 - r) * 16 + coarse * 0.007 + grain * 0.006, 0, 1)
    # Transparent central floor is composited over a depth-dependent color in the renderer.
    a = img(v[:, :, None] + [8, 1, 1])
    a.putalpha(img(255 * alpha))
    save(a, "scar" + str(n), 91)


# Tufts, deciduous crowns and pines: fractal branch skeletons with lit leaf clusters.
def vegetation(n):
    a = Image.new("RGBA", (1900, 1730))
    g = ImageDraw.Draw(a)
    pine = n < 2

    def tint(color, k):
        return tuple(max(0, min(255, round(v * k))) for v in color)

    pal = [
        (44, 40, 44),
        (72, 54, 46),
        (170, 60, 24),
        (218, 106, 28),
        (125, 57, 38),
        (120, 97, 57),
    ][n]

    def bunch(x, y, rad, brightness):
        for j in range(92):
            angle = rand() * 6.28
            r = rad * rand() ** 0.59
            dx = m.cos(angle) * r
            dy = m.sin(angle) * r * 0.75
            z = 1.5 + rand() * 5
            col = tint(
                pal, (0.62 + 0.51 * rand() - 0.44 * (dx + dy) / rad) * brightness
            )
            if rand() < 0.06 and dx < 0:
                col = tint((242, 143, 69), brightness)
            g.polygon(
                [
                    (x + dx - z, y + dy),
                    (x + dx, y + dy - z),
                    (x + dx + z * 1.4, y + dy + z * 0.4),
                    (x + dx, y + dy + z),
                ],
                col,
            )

    def branch(x, y, ang, ln, th, depth):
        for j in range(3):
            angle = ang + (rand() - 0.5) * 0.49
            xx = x + m.sin(angle) * ln / 3
            yy = y - m.cos(angle) * ln / 3
            g.line((x, y, xx, yy), (47, 30, 31), max(1, int(th)))
            g.line(
                (x - th * 0.37, y, xx - th * 0.37, yy),
                (109, 64, 43),
                max(1, int(th * 0.14)),
            )
            x, y = xx, yy
        if not depth:
            bunch(x, y, 34 + rand() * 21, 0.42 + 0.45 * rand() + 0.48 * (1 - y / 1100))
            return
        for side in [-1, 0, 1]:
            branch(
                x,
                y,
                ang * 0.78 + side * (0.29 + rand() * 0.56),
                ln * (0.52 + rand() * 0.32),
                th * 0.58,
                depth - 1,
            )

    if pine:
        g.polygon([(430, 1200), (450, 73), (468, 1200)], (48, 28, 30))
        g.line((435, 1200, 450, 125), (142, 78, 43), 4)
        for j in range(164):
            y = 912 - j * 5.1 + rand() * 50
            side = (-1) ** j
            reach = side * (20 + y * (0.17 + 0.19 * rand()))
            l = rand() * 0.36 + 0.68
            for u in range(1, 14):
                f = u / 13
                x = 450 + reach * f
                h = y + f * y * 0.12 - 70 * f**3
                g.line((450, y, x, h), (43, 26, 31), 2)
                bunch(x, h, 12 + rand() * (15 + y * 0.023), l + f * 0.23)
    else:
        branch(950, 1710, 0, 295 + rand() * 65, 38, 5)
    a = a.crop(a.getbbox())
    save(
        a.resize((int(a.width * 680 / a.height), 680), Image.Resampling.LANCZOS),
        "tree" + str(n),
        89,
    )


for i in range(6):
    vegetation(i)
for i in range(2):
    a = Image.new("RGBA", (720, 280))
    g = ImageDraw.Draw(a)
    for _ in range(2700):
        x = rand() * 720
        y = 259 + rand() * 19
        h = (rand() ** 3 * 183 + 26) * m.sin(x * m.pi / 720)
        dx = (rand() - 0.5) * 138
        col = rr.choice(
            [(72, 41, 34), (148, 79, 31), (200, 132, 52), (74, 62, 38), (238, 175, 96)]
        )
        g.polygon(
            [(x - 2, y), (x + 2, y), (x + dx * 0.33, y - h * 0.61), (x + dx, y - h)],
            col,
        )
    alpha = np.asarray(a.getchannel("A"), dtype="f")
    alpha *= np.clip((276 - np.arange(280)[:, None]) / 63, 0, 1)
    a.putalpha(img(alpha))
    save(a.resize((460, 179)), "tuft" + str(i))
