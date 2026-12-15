"""Original vehicles. Run blender -b -t 2 -P car.py [-- model index]."""

import bpy as b, os, sys, math as m
from mathutils import Vector

pi = m.pi


def material(rgb, metal=0, rough=0.32, light=0):
    mat = b.data.materials.new("finish")
    mat.use_nodes = True
    p = mat.node_tree.nodes.get("Principled BSDF").inputs
    p["Base Color"].default_value = (*rgb, 1)
    p["Roughness"].default_value = rough
    p["Metallic"].default_value = metal
    p["Coat Weight"].default_value = 0.5 if metal else 0.06
    p["Emission Color"].default_value = (*rgb, 1)
    p["Emission Strength"].default_value = light
    return mat


def finish(mat, r=0):
    o = b.context.object
    o.data.materials.append(mat)
    if r:
        bevel = o.modifiers.new("Edges", "BEVEL")
        bevel.width = r
        bevel.segments = 4
        bevel.harden_normals = True
        o.modifiers.new("Normals", "WEIGHTED_NORMAL")
    return o


def box(x, y, z, w, l, h, mat, r=0.012):
    b.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    o = b.context.object
    o.dimensions = (w, l, h)
    b.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(mat, r)


def cyl(x, y, z, r, d, mat, ax=1):
    b.ops.mesh.primitive_cylinder_add(
        vertices=64,
        radius=r,
        depth=d,
        location=(x, y, z),
        rotation=(0 if ax else pi / 2, pi / 2 if ax else 0, 0),
    )
    return finish(mat, 0.005)


def line(points, mat, size=0.01):
    cu = b.data.curves.new("trim", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = size
    cu.bevel_resolution = 2
    sp = cu.splines.new("POLY")
    sp.points.add(len(points) - 1)
    for p, v in zip(sp.points, points):
        p.co = (*v, 1)
    o = b.data.objects.new("trim", cu)
    b.context.collection.objects.link(o)
    o.data.materials.append(mat)


def loft(sections, mat, sub=2):
    # Closed, longitudinal body; each ring runs clockwise as viewed from behind.
    verts = []
    faces = []
    for y, half in sections:
        ring = half + [(-x, z) for x, z in reversed(half)]
        n = len(ring)
        k = len(verts)
        verts.extend((x, y, z) for x, z in ring)
        if k:
            for i in range(n):
                j = (i + 1) % n
                faces.append((k - n + i, k - n + j, k + j, k + i))
    faces.extend([tuple(reversed(range(n))), tuple(range(k, k + n))])
    mesh = b.data.meshes.new("coachwork")
    mesh.from_pydata(verts, [], faces)
    o = b.data.objects.new("coachwork", mesh)
    b.context.collection.objects.link(o)
    o.data.materials.append(mat)
    b.context.view_layer.objects.active = o
    mod = o.modifiers.new("smooth", "SUBSURF")
    mod.levels = mod.render_levels = sub
    b.ops.object.modifier_apply(modifier=mod.name)
    for f in o.data.polygons:
        f.use_smooth = True
    return o


def build(i):
    b.ops.wm.read_factory_settings(use_empty=True)
    s = b.context.scene
    s.render.engine = "CYCLES"
    s.cycles.samples = 6
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 4
    s.render.film_transparent = True
    s.world = b.data.worlds.new("Dusk")
    s.world.use_nodes = True
    nt = s.world.node_tree
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    env.image = b.data.images.load(os.path.abspath("scenery/sunset.hdr"))
    nt.links.new(env.outputs[0], nt.nodes["Background"].inputs[0])
    nt.nodes["Background"].inputs[1].default_value = 0.47
    coords = nt.nodes.new("ShaderNodeTexCoord")
    rot = nt.nodes.new("ShaderNodeVectorRotate")
    rot.inputs["Angle"].default_value = pi
    nt.links.new(coords.outputs["Generated"], rot.inputs["Vector"])
    nt.links.new(rot.outputs[0], env.inputs[0])
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    sport = i == 0
    truck = i == 2
    wagon = i == 1
    r, w, ax, end, base, belt, roof = [
        (0.31, 1, 1.37, 2.24, 0.14, 0.86, 1.25),
        (0.366, 0.955, 1.36, 2.22, 0.21, 1.06, 1.62),
        (0.465, 1.06, 1.68, 2.68, 0.37, 1.32, 1.96),
    ][i]
    paint = material(
        [(0.26, 0.39, 0.66), (0.86, 0.23, 0.025), (0.032, 0.21, 0.23)][i], 0.78, 0.16
    )
    gun = material((0.062, 0.07, 0.092), 0.87, 0.24)
    chrome = material((0.52, 0.53, 0.58), 0.88, 0.18)
    rubber = material((0.012, 0.013, 0.017), 0, 0.68)
    trim = material((0.007, 0.009, 0.014), 0.27)
    glass = material((0.006, 0.012, 0.028), 0.64, 0.115)
    red = material((0.58, 0.003, 0.001), 0.32, 0.2, 1.4)
    led = material((1, 0.033, 0.005), 0.1, 0.15, 6)
    white = material((0.91, 0.96, 1), 0.3, 0.16, 2)
    bronze = material((0.43, 0.235, 0.088), 0.83)
    black = material((0.003, 0.003, 0.005))
    sections = []
    for y in [
        -end,
        -end + 0.025,
        -end + 0.17,
        -ax - 0.25,
        -ax,
        -ax + 0.4,
        -0.56,
        0.04,
        0.8,
        ax,
        ax + 0.35,
        end - 0.18,
        end - 0.04,
        end,
    ]:
        width = w * (
            1
            - (0.072 if sport else 0.04) * max(0, (abs(y) - end + 0.32) / 0.32)
            - (0.085 if sport else 0.023) * max(0, 1 - abs(y) / ax)
        )
        h = (
            belt
            + (0.1 if sport else 0.04) * m.exp(-(((abs(y) - ax) / 0.46) ** 2))
            - (0.22 if sport else 0.09) * max(0, (y - end + 0.66) / 0.66)
        )
        a = width
        sections.append(
            (
                y,
                [
                    (0.18, h - 0.02),
                    (0.59 * a, h - 0.013),
                    (0.84 * a, h + 0.033),
                    (0.954 * a, h + 0.015),
                    (a, h - 0.065),
                    (a, h - 0.13),
                    (0.98 * a, h - 0.17),
                    (0.96 * a, base + 0.14),
                    (0.985 * a, base + 0.065),
                    (0.94 * a, base),
                    (0.6 * a, base),
                ],
            )
        )
    body = loft(sections, paint)
    for sy in [-ax, ax]:
        cutter = cyl(0, sy, r, r + 0.046, 3, trim)
        cutter.modifiers.clear()
        b.context.view_layer.objects.active = body
        mod = body.modifiers.new("wheel arches", "BOOLEAN")
        mod.operation = "DIFFERENCE"
        mod.object = cutter
        b.ops.object.modifier_apply(modifier=mod.name)
        b.data.objects.remove(cutter, do_unlink=True)
        cyl(0, sy, r, r + 0.043, w * 1.72, black)
    box(0, 0, base, 1.77 * w, 2 * end - 0.1, 0.08, trim)
    # Greenhouse, roof, pillars and weatherstrips
    tail = [-1.6, -2.14, -1.02][i]
    top = [-0.48, -1.68, -0.93][i]
    front = [0.34, 0.4, 0.4][i]
    nose = [1.29, 1.18, 1.2][i]
    cabin = []
    for y, f in [
        (tail, 0),
        (tail + 0.05, 0.11),
        (top - 0.14, 0.85),
        (top, 1),
        (top + 0.22, 1.04),
        (front - 0.14, 1.04),
        (front, 1),
        (front + 0.12, 0.88),
        (nose - 0.09, 0.13),
        (nose, 0),
    ]:
        z = belt + (roof - belt) * f
        u = w * (0.87 - 0.2 * f)
        cabin.append(
            (
                y,
                [
                    (0.2, z),
                    (0.78 * u, z - 0.012),
                    (0.96 * u, z - 0.045),
                    (u, z - 0.065),
                    (0.86 * w, belt + 0.015),
                    (0.91 * w, belt - 0.08),
                    (0.44, belt - 0.15),
                ],
            )
        )
    loft(cabin, glass)
    box(
        0,
        (top + front) / 2,
        roof - 0.005,
        w * 1.31,
        front - top + 0.055,
        0.072,
        gun if sport else paint,
        0.035,
    )
    for sign in [-1, 1]:

        def edge(path, mat, size):
            line([(sign * w * x, y, z) for x, y, z in path], mat, size)

        edge(
            [
                (0.86, tail, belt),
                (0.66, top, roof - 0.05),
                (0.65, front, roof - 0.042),
                (0.86, nose, belt),
            ],
            paint,
            0.036,
        )
        edge([(0.88, tail, belt), (0.89, nose, belt)], gun, 0.02)
        if not sport:
            for y in ([-1.28, -0.38] if wagon else [-0.46]):
                edge([(0.846, y, belt), (0.673, y, roof - 0.034)], trim, 0.051)
            edge(
                [
                    (0.60, top, roof),
                    (0.6, top + 0.13, roof + 0.1),
                    (0.6, front - 0.18, roof + 0.1),
                    (0.6, front, roof),
                ],
                gun,
                0.032,
            )
            for y in [top + 0.21, front - 0.25]:
                box(0, y, roof + 0.105, w * 1.42, 0.09, 0.05, trim)
        edge([(0.87, 0.86, belt + 0.04), (1.08, 0.83, belt + 0.135)], trim, 0.031)
        box(sign * w * 1.078, 0.8, belt + 0.154, 0.238, 0.15, 0.11, gun, 0.05)
        box(
            sign * w * 0.927,
            0,
            base + 0.043,
            0.098,
            2 * ax - 2 * r - 0.06,
            0.106,
            trim,
            0.026,
        )
        for y in ([-0.54] if sport else [-0.7, 0.04]):
            width = 0.915 if sport else 0.985
            box(sign * w * width, y, belt - 0.102, 0.037, 0.165, 0.032, gun)
            edge(
                [
                    (width, y - 0.085, belt - 0.067),
                    (width, y - 0.09, base + 0.21),
                    (0.96, y, base + 0.09),
                ],
                trim,
                0.005,
            )
        for sy in [-ax, ax]:
            arc = [
                (
                    sign * w * (0.99 if not sport else 0.974),
                    sy + (r + 0.043) * m.cos(a * pi / 40),
                    r + (r + 0.043) * m.sin(a * pi / 40),
                )
                for a in range(-5, 46)
            ]
            line(arc, paint if sport else trim, 0.014 if sport else 0.049)
        if sport:
            edge(
                [
                    (0.955, -0.82, base + 0.075),
                    (0.97, -0.66, base + 0.23),
                    (0.97, -0.57, base + 0.37),
                    (0.964, -0.41, base + 0.41),
                ],
                gun,
                0.043,
            )
            edge(
                [
                    (0.983, -0.8, base + 0.035),
                    (0.964, -0.32, base + 0.041),
                    (0.967, 0.96, base + 0.05),
                ],
                chrome,
                0.008,
            )
        if truck:
            box(sign * 1.04, 0, 0.33, 0.198, 2.12, 0.084, gun)
    if truck:
        box(0, -1.79, belt + 0.02, 1.68, 1.43, 0.05, trim)
        box(0, -1.059, 1.46, 1.66, 0.08, 0.28, paint)
        for x in [-0.89, 0.89]:
            box(x, -1.8, belt + 0.044, 0.09, 1.55, 0.058, gun)
        for x in [-0.56, -0.34, -0.12, 0.12, 0.34, 0.56]:
            box(x, 0.05, roof + 0.19, 0.18, 0.12, 0.12, trim)
            box(x, -0.011, roof + 0.19, 0.14, 0.02, 0.08, white)
    if wagon:
        box(0, top - 0.12, roof - 0.008, 1.52, 0.32, 0.053, trim)
    # Fascias, diffuser, lamps and spoiler
    y = -end
    h = belt - 0.114
    box(0, y - 0.014, h, 1.81 * w, 0.091, 0.195 if sport else 0.224, trim, 0.052)
    box(0, y - 0.02, base + 0.071, 1.91 * w, 0.18, 0.17, gun, 0.044)
    box(0, y - 0.034, base + 0.112, 1.36 * w, 0.194, 0.15, trim, 0.038)
    for j in range(-3, 4):
        box(0.125 * j, y - 0.071, base + 0.061, 0.012, 0.19, 0.16, gun)
    for sign in [-1, 1]:
        if sport:
            box(
                0.59 * sign, y + 0.31, belt + 0.13, 0.049, 0.18, 0.385, gun, 0.015
            ).rotation_euler.x = 0.32
            box(0.961 * sign, y + 0.19, belt + 0.32, 0.034, 0.34, 0.154, trim)
        if truck:
            box(0.864 * sign, y - 0.052, h - 0.067, 0.161, 0.102, 0.41, red, 0.03)
            for dz in [0, -0.17]:
                box(0.864 * sign, y - 0.111, h + dz, 0.126, 0.024, 0.044, led)
        else:
            box(0.622 * sign, y - 0.063, h, 0.471, 0.046, 0.09, red, 0.025)
            for j in range(9):
                box(
                    sign * (0.43 + 0.048 * j),
                    y - 0.09,
                    h,
                    0.029,
                    0.012,
                    0.056,
                    led,
                    0.004,
                ).rotation_euler.y = (
                    sign * 0.33
                )
            if wagon:
                box(0.843 * sign, y - 0.042, h + 0.076, 0.04, 0.07, 0.24, red)
        for j in range(2 if sport else 1):
            x = (0.597 + 0.125 * j) * sign
            cyl(x, y - 0.091, base + 0.123, 0.064, 0.173, chrome, 0)
            cyl(x, y - 0.182, base + 0.123, 0.053, 0.012, black, 0)
        box(
            0.62 * sign,
            end - 0.015,
            belt - (0.245 if sport else 0.138),
            0.39,
            0.082,
            0.086,
            white,
        )
    if sport:
        box(0, y + 0.19, belt + 0.317, 1.94, 0.27, 0.055, gun, 0.025)
    box(0, y - 0.097, h + 0.029, 1.67, 0.022, 0.015, led, 0.006)
    box(0, y - 0.07, h - 0.055, 0.38, 0.012, 0.049, gun)
    box(0, y - 0.03, h - 0.193, 0.47, 0.057, 0.118, trim)
    box(0, y - 0.063, h - 0.193, 0.426, 0.012, 0.1, chrome)
    b.ops.object.text_add(location=(0, y - 0.074, h - 0.193), rotation=(pi / 2, 0, 0))
    txt = b.context.object.data
    txt.body = ["V E L A", "K E S T R E L", "T A L U S"][i]
    txt.size = 0.059
    txt.align_x = txt.align_y = "CENTER"
    txt.offset = 0.001
    finish(black)
    # Model one detailed wheel, then instance it at all four corners.
    before = set(b.data.objects)
    rw = [0.235, 0.224, 0.219][i]
    depth = 0.31 if truck else 0.272
    cyl(0, 0, 0, r, depth, rubber)
    cyl(depth / 2, 0, 0, rw + 0.012, 0.023, gun)
    cyl(depth / 2 + 0.011, 0, 0, rw - 0.013, 0.012, black)
    cyl(depth / 2 + 0.019, 0, 0, rw * 0.74, 0.009, gun)
    for n in range(10):
        a = 2 * pi * n / 10
        box(
            depth / 2 + 0.032,
            rw * 0.53 * m.cos(a),
            rw * 0.53 * m.sin(a),
            0.043,
            rw * 0.93,
            0.022 if sport else 0.047,
            bronze if wagon else chrome if sport else gun,
            0.006,
        ).rotation_euler.x = (
            a + 0.13
        )
    cyl(depth / 2 + 0.05, 0, 0, 0.065, 0.044, gun)
    for n in range(6):
        cyl(
            depth / 2 + 0.074,
            0.046 * m.cos(n * pi / 3),
            0.046 * m.sin(n * pi / 3),
            0.008,
            0.011,
            chrome,
        )
    for n in range(38 if not sport else 0):
        a = n * 2 * pi / 38
        box(
            0, r * m.cos(a), r * m.sin(a), depth + 0.014, 0.013, 0.045, rubber, 0
        ).rotation_euler.x = a
    wheel = set(b.data.objects) - before
    for o in wheel:
        for x, sy in [(1, -ax), (1, ax), (-1, -ax), (-1, ax)]:
            part = o.copy()
            b.context.collection.objects.link(part)
            part.location += Vector((w - depth * 0.48, sy, r))
            if x < 0:
                part.location.x *= -1
                part.scale.x *= -1
        b.data.objects.remove(o, do_unlink=True)
    for loc, power, color, size in [
        ((-5, 3, 3), 1600, (1, 0.4, 0.18), 3),
        ((2, -4, 6), 245, (0.58, 0.68, 1), 5),
        ((4, 0.5, 2.5), 170, (1, 0.62, 0.44), 3),
    ]:
        b.ops.object.light_add(type="AREA", location=loc)
        l = b.context.object
        l.rotation_euler = (-l.location).to_track_quat("-Z", "Y").to_euler()
        l.data.energy = power
        l.data.size = size
        l.data.color = color
    b.ops.object.camera_add()
    c = s.camera = b.context.object
    for n in ["hero", 0, 8, 16, 26]:
        hero = n == "hero"
        a = m.radians(38 if hero else n)
        c.location = (
            11 * m.sin(a),
            -11 * m.cos(a),
            roof * 0.5 + (2.2 if hero else 5.42),
        )
        c.rotation_euler = (
            (Vector((0, 0, roof * 0.5)) - c.location)
            .to_track_quat("-Z", "Y")
            .to_euler()
        )
        c.data.type = "PERSP" if hero else "ORTHO"
        c.data.lens = 60 if truck else 71
        c.data.ortho_scale = 5.1
        s.render.resolution_x = 1200 if hero else 448
        s.render.resolution_y = 720 if hero else 408
        s.render.filepath = os.path.abspath("assets/v%d_%s.png" % (i, n))
        b.ops.render.render(write_still=True)


for i in ([int(sys.argv[-1])] if "--" in sys.argv else range(3)):
    build(i)
