"""Models El vaivén in Blender and exports it for the game.

    npx tsx scripts/assets/vaiven-layout.mts /tmp/vaiven.json
    python scripts/assets/vaiven-model.py /tmp/vaiven.json \
        apps/client/public/models/vaiven.glb

Needs Blender's own Python package (pip install bpy==5.3.1, Python 3.13).
Collisions stay in packages/shared/src/vaiven-arena.ts: this only changes what
is seen, so every slab keeps the exact outline the simulation uses. Colours and
soft contact shadows are stored per vertex, so the model needs no textures.
"""

import json
import math
import random
import sys

import bpy  # First: it is what makes bmesh and mathutils importable.
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

layout = json.load(open(sys.argv[1]))
output = sys.argv[2]
random.seed(7)

FLOOR, FLOOR_EDGE, SIDE = "#7c7192", "#5f5575", "#4a415c"
RAMP, BRIDGE = "#8a7fa0", "#6e6484"
YELLOW, YELLOW_DARK = "#eda51f", "#b97412"
PINK, PINK_DARK = "#e0409c", "#9c2a70"
BLUE, BLUE_DARK = "#1f66d8", "#1c4fa8"
RED, WHITE, INK = "#e5383b", "#f6f1e7", "#2b2633"
PILLAR, PIPE, PIPE_DARK = "#585066", "#7d6a73", "#4c3f47"
POOP = "#7a4322"


def linear(hex_color):
    def channel(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    h = hex_color.lstrip("#")
    return tuple(channel(int(h[i : i + 2], 16)) for i in (0, 2, 4))


def at(x, y, z):
    """Game coordinates (y up) to Blender ones (z up)."""
    return Vector((x, -z, y))


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def paint_material(name, roughness, metallic=0.0):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes = material.node_tree.nodes
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    color = nodes.new("ShaderNodeVertexColor")
    color.layer_name = "Color"
    material.node_tree.links.new(color.outputs[0], shader.inputs["Base Color"])
    return material


MATT = paint_material("matt", 0.82)
SHINY = paint_material("shiny", 0.28)


class Part:
    """A mesh under construction; every face carries its own colour."""

    def __init__(self):
        self.bm = bmesh.new()
        self.color = self.bm.loops.layers.float_color.new("Color")

    def paint(self, faces, hex_color):
        rgb = (*linear(hex_color), 1)
        for face in faces:
            for loop in face.loops:
                loop[self.color] = rgb

    def _add(self, build, matrix, hex_color):
        before = set(self.bm.faces)
        build()
        fresh = [f for f in self.bm.faces if f not in before]
        verts = list({v for f in fresh for v in f.verts})
        if matrix is not None:
            bmesh.ops.transform(self.bm, matrix=matrix, verts=verts)
        self.paint(fresh, hex_color)
        return fresh

    def box(self, size, matrix, hex_color, bevel=0.0):
        def build():
            made = bmesh.ops.create_cube(self.bm, size=1)["verts"]
            bmesh.ops.scale(self.bm, vec=size, verts=made)
            if bevel:
                edges = list({e for v in made for e in v.link_edges})
                bmesh.ops.bevel(
                    self.bm, geom=edges, offset=bevel, segments=2, affect="EDGES",
                    profile=0.6,
                )

        return self._add(build, matrix, hex_color)

    def lathe(self, profile, matrix, hex_color, steps=28, scale=(1, 1)):
        """Turns a (radius, height) outline around the vertical axis."""

        def build():
            rings = []
            for r, h in profile:
                if r < 1e-4:
                    rings.append([self.bm.verts.new((0, 0, h))])
                else:
                    rings.append([
                        self.bm.verts.new((
                            r * math.cos(i * math.tau / steps) * scale[0],
                            r * math.sin(i * math.tau / steps) * scale[1],
                            h,
                        ))
                        for i in range(steps)
                    ])
            for low, high in zip(rings, rings[1:]):
                for i in range(steps):
                    j = (i + 1) % steps
                    ring = [low[i % len(low)], low[j % len(low)],
                            high[j % len(high)], high[i % len(high)]]
                    unique = list(dict.fromkeys(ring))
                    if len(unique) > 2:
                        self.bm.faces.new(unique)

        return self._add(build, matrix, hex_color)

    def torus(self, radius, tube, matrix, hex_color, steps=36, sides=8):
        profile = [
            (radius + tube * math.cos(a), tube * math.sin(a))
            for a in (i * math.tau / sides for i in range(sides + 1))
        ]
        faces = self.lathe(profile, matrix, hex_color, steps)
        bmesh.ops.remove_doubles(
            self.bm, verts=list({v for f in faces for v in f.verts}), dist=1e-5
        )

    def slab(self, polygon, top, thickness, hex_color):
        """A flat or sloped plate: polygon in game x/z, top(x, z) in metres."""

        def build():
            up = [self.bm.verts.new(at(x, top(x, z), z)) for x, z in polygon]
            down = [
                self.bm.verts.new(at(x, top(x, z) - thickness, z))
                for x, z in polygon
            ]
            self.bm.faces.new(up)
            self.bm.faces.new(list(reversed(down)))
            n = len(up)
            for i in range(n):
                j = (i + 1) % n
                self.bm.faces.new([up[j], up[i], down[i], down[j]])

        faces = self._add(build, None, hex_color)
        bmesh.ops.recalc_face_normals(self.bm, faces=faces)
        return faces

    def finish(self, name, material=MATT, smooth=35, location=None):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces[:])
        mesh = bpy.data.meshes.new(name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        mesh.materials.append(material)
        mesh.color_attributes.active_color = mesh.color_attributes["Color"]
        mesh.color_attributes.render_color_index = 0
        mesh.shade_smooth()
        mesh.set_sharp_from_angle(angle=math.radians(smooth))
        thing = bpy.data.objects.new(name, mesh)
        if location is not None:
            thing.location = location
        scene.collection.objects.link(thing)
        return thing


def plane(part):
    return lambda x, z: part["top"] + part["slopeX"] * x + part["slopeZ"] * z


def centroid(polygon):
    return (
        sum(p[0] for p in polygon) / len(polygon),
        sum(p[1] for p in polygon) / len(polygon),
    )


def inset(polygon, distance):
    """Shrinks a convex polygon by the same distance on every side."""
    cx, cz = centroid(polygon)
    lines = []
    for i, (ax, az) in enumerate(polygon):
        bx, bz = polygon[(i + 1) % len(polygon)]
        length = math.hypot(bx - ax, bz - az)
        nx, nz = -(bz - az) / length, (bx - ax) / length
        if nx * (cx - ax) + nz * (cz - az) < 0:
            nx, nz = -nx, -nz
        lines.append((nx, nz, nx * ax + nz * az + distance))
    result = []
    for i in range(len(lines)):
        a, b = lines[i - 1], lines[i]
        det = a[0] * b[1] - a[1] * b[0]
        result.append((
            (a[2] * b[1] - a[1] * b[2]) / det,
            (a[0] * b[2] - a[2] * b[0]) / det,
        ))
    return result


# --- Slabs: same outline as the collider, chamfered lip and a lighter middle.
slabs = []
for part in [*layout["surfaces"], *layout["solids"]]:
    top = plane(part)
    polygon = [tuple(p) for p in part["polygon"]]
    thing = Part()
    walk = part["role"] in ("floor", "ramp")
    if walk:
        color = RAMP if part["role"] == "ramp" else (
            BRIDGE if "bridge" in part["id"] else FLOOR
        )
        faces = thing.slab(polygon, top, part["thickness"], SIDE)
        lid = max(faces, key=lambda f: f.normal.z)
        bmesh.ops.bevel(
            thing.bm, geom=list(lid.edges), offset=0.045, segments=2,
            affect="EDGES", profile=0.5,
        )
        lid = max(
            thing.bm.faces, key=lambda f: (round(f.normal.z, 3), f.calc_area())
        )
        bmesh.ops.inset_region(thing.bm, faces=[lid], thickness=0.2)
        for face in thing.bm.faces:
            if face.normal.z > 0.5:
                thing.paint([face], FLOOR_EDGE)
        thing.paint([lid], color)
        # Cut into a grid so the contact shadows have somewhere to live.
        for axis in (0, 1):
            for step in range(-32, 33):
                point = Vector((0, 0, 0))
                point[axis] = step * 0.7 + 0.31
                normal = Vector((0, 0, 0))
                normal[axis] = 1
                geometry = thing.bm.verts[:] + thing.bm.edges[:] + thing.bm.faces[:]
                bmesh.ops.bisect_plane(
                    thing.bm, geom=geometry, plane_co=point, plane_no=normal
                )
    else:
        rail = part["role"] == "rail"
        faces = thing.slab(
            polygon, top, part["thickness"], YELLOW if rail else INK
        )
        edges = [e for e in thing.bm.edges]
        bmesh.ops.bevel(
            thing.bm, geom=edges, offset=0.05, segments=2, affect="EDGES",
            profile=0.6,
        )
    slabs.append(thing.finish(part["id"], MATT, 50))

# --- Painted trims: yellow thresholds at both ends of every ramp.
trim = Part()
for part in layout["surfaces"]:
    if part["role"] != "ramp":
        continue
    top = plane(part)
    a, b, c, d = part["polygon"]
    for (p, q), (r, s) in (((a, d), (b, c)), ((b, c), (a, d))):
        def mix(u, v, t):
            return (u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t)

        length = math.hypot(r[0] - p[0], r[1] - p[1])
        near, far = 0.12 / length, 0.55 / length
        strip = [mix(p, r, near), mix(q, s, near), mix(q, s, far), mix(p, r, far)]
        corners = [
            mix(strip[0], strip[1], 0.05), mix(strip[1], strip[0], 0.05),
            mix(strip[2], strip[3], 0.05), mix(strip[3], strip[2], 0.05),
        ]
        trim.slab(corners, lambda x, z: top(x, z) + 0.012, 0.011, YELLOW)
# A frame around each hub pad and a target under the loot.
for pad in layout["trampolines"]:
    trim.lathe(
        [(1.5, 0), (1.5, 0.012), (1.38, 0.012), (1.38, 0)],
        Matrix.Translation(at(pad["x"], pad["y"], pad["z"])), YELLOW, 40,
    )
floor = layout["rotor"]["floor"]
for outer, inner, color in ((1.3, 1.16, YELLOW), (0.95, 0.0, YELLOW_DARK),
                            (0.8, 0.0, YELLOW)):
    height = 0.01 if outer > 0.9 else 0.016
    trim.lathe(
        [(outer, 0), (outer, height), (inner, height)]
        + ([(inner, 0)] if inner else []),
        Matrix.Translation(at(0, floor, 0)), color, 48,
    )
# Warning track where the bar sweeps.
for radius in (layout["rotor"]["inner"], layout["rotor"]["length"] + 0.1):
    for i in range(24):
        turn = Matrix.Rotation(i * math.tau / 24, 4, "Z")
        place = Matrix.Translation(at(0, floor + 0.008, 0)) @ turn
        trim.box(
            (0.1, radius * math.tau / 48, 0.014),
            place @ Matrix.Translation((radius, 0, 0)),
            RED if i % 2 else WHITE,
        )
trims = trim.finish("trims", MATT)

# --- Pillars down into the sewer.
pillars = Part()
DEEP = -9.5
for part in layout["surfaces"]:
    if part["role"] != "floor":
        continue
    x, z = centroid(part["polygon"])
    top = plane(part)(x, z) - part["thickness"]
    wide = {"center": 1.5}.get(part["id"], 0.34 if "bridge" in part["id"] else 0.8)
    spots = [(x, z)]
    if part["id"].startswith("base"):
        spots = [(x, z - 3.6), (x, z + 3.6)]
    for px, pz in spots:
        pillars.lathe(
            [
                (0, top), (wide * 1.55, top), (wide * 1.55, top - 0.14),
                (wide * 1.05, top - 0.5), (wide, top - 0.6), (wide, -7.2),
                (wide * 1.5, DEEP),
            ],
            Matrix.Translation(at(px, 0, pz)), PILLAR, 20,
        )
        pillars.torus(
            wide * 1.04, 0.07,
            Matrix.Translation(at(px, top - 1.1, pz)), YELLOW_DARK, 20, 6,
        )
pillar = pillars.finish("pillars", MATT)

# --- Contact shadows on everything that never moves.
fixed = [*slabs, trims, pillar]
soup_verts, soup_faces = [], []
for thing in fixed:
    base = len(soup_verts)
    soup_verts += [v.co.copy() for v in thing.data.vertices]
    soup_faces += [[base + i for i in p.vertices] for p in thing.data.polygons]
tree = BVHTree.FromPolygons(soup_verts, soup_faces)


def hemisphere(count):
    golden = math.pi * (3 - math.sqrt(5))
    for i in range(count):
        z = math.sqrt((i + 0.5) / count)
        r = math.sqrt(1 - z * z)
        yield Vector((r * math.cos(i * golden), r * math.sin(i * golden), z))


RAYS = list(hemisphere(40))


def shade(thing, distance=2.2, strength=0.62):
    mesh = thing.data
    colors = mesh.color_attributes["Color"].data
    cache = {}
    for polygon in mesh.polygons:
        normal = polygon.normal.copy()
        turn = Vector((0, 0, 1)).rotation_difference(normal)
        for loop in polygon.loop_indices:
            vertex = mesh.loops[loop].vertex_index
            key = (vertex, tuple(round(c, 1) for c in normal))
            if key not in cache:
                # Slightly inside the face, so corners do not hide themselves.
                point = mesh.vertices[vertex].co.lerp(polygon.center, 0.04)
                point = point + normal * 0.02
                hidden = 0.0
                for ray in RAYS:
                    hit = tree.ray_cast(point, turn @ ray, distance)
                    if hit[0] is not None:
                        hidden += 1 - hit[3] / distance
                cache[key] = 1 - strength * hidden / len(RAYS) * 1.6
            light = max(0.3, cache[key])
            if thing is pillar:
                # Pillars sink into the dark.
                light *= max(0.18, min(1, 1 + mesh.vertices[vertex].co.z / 9))
            r, g, b, a = colors[loop].color
            colors[loop].color = (r * light, g * light, b * light, a)


for thing in fixed:
    if thing is not trims:
        shade(thing)

# --- Props: each is modelled at the origin and placed by the game.
UP = Matrix.Identity(4)


def move(x, y, z):
    return Matrix.Translation(at(x, y, z))


# Toilet, facing +x in the game.
toilet = Part()
toilet.lathe(
    [(0, 0), (0.36, 0), (0.38, 0.04), (0.3, 0.12), (0.24, 0.3), (0.3, 0.46),
     (0.47, 0.62), (0.52, 0.72), (0.52, 0.78), (0.4, 0.78), (0.34, 0.68),
     (0.2, 0.5), (0, 0.46)],
    UP, WHITE, 32, (1.12, 0.95),
)
toilet.torus(0.46, 0.055, move(0, 0.8, 0) @ Matrix.Scale(1.1, 4, (1, 0, 0)),
             "#ffd45a", 32, 8)
toilet.lathe([(0, 0.6), (0.3, 0.6)], UP, "#56a8d8", 24, (1.12, 0.95))
toilet.box((0.34, 1.05, 0.85), move(-0.72, 1.05, 0), WHITE, 0.06)
toilet.box((0.4, 1.13, 0.1), move(-0.72, 1.52, 0), "#e6dfd2", 0.03)
toilet.lathe([(0, 0.05), (0.09, 0.05), (0.1, 0)], move(-0.72, 1.57, 0), YELLOW, 16)
toilet.box((0.3, 0.5, 0.55), move(-0.5, 0.36, 0), WHITE, 0.08)
toilet.finish("toilet", SHINY)
# The lid turns on its hinge: flat when closed, upright when open.
lid = Part()
lid.lathe(
    [(0, 0.07), (0.3, 0.065), (0.5, 0.045), (0.53, 0.02), (0.52, 0), (0, 0)],
    Matrix.Translation((0.52, 0, 0)), WHITE, 32, (1.06, 0.95),
)
lid.finish("toilet-lid", SHINY)

# Arch banner between the two posts, which are solids of the map.
arch = Part()
squares, rows, size = 14, 3, 6.44 / 14
for i in range(squares):
    for j in range(rows):
        arch.box(
            (0.12, size, size),
            move(0, 3.05 + (j + 0.5) * size, -3.22 + (i + 0.5) * size),
            WHITE if (i + j) % 2 else INK,
        )
for y in (3.0, 3.1 + rows * size):
    arch.box((0.22, 6.9, 0.12), move(0, y, 0), YELLOW, 0.03)
arch.finish("arch", MATT)
for letter in "AB":
    curve = bpy.data.curves.new(letter, "FONT")
    curve.body = letter
    curve.size, curve.extrude, curve.bevel_depth = 2.1, 0.12, 0.035
    curve.offset = 0.03
    curve.align_x, curve.align_y = "CENTER", "CENTER"
    source = bpy.data.objects.new(letter, curve)
    scene.collection.objects.link(source)
    bpy.context.view_layer.update()
    mesh = bpy.data.meshes.new_from_object(
        source.evaluated_get(bpy.context.evaluated_depsgraph_get())
    )
    bpy.data.objects.remove(source)
    sign = Part()
    sign.bm.from_mesh(mesh)
    # Stand it up facing +x in the game.
    bmesh.ops.transform(
        sign.bm, verts=sign.bm.verts,
        matrix=Matrix.Rotation(math.pi / 2, 4, "Z")
        @ Matrix.Rotation(math.pi / 2, 4, "X"),
    )
    layer = sign.bm.loops.layers.float_color.get("Color")
    sign.color = layer or sign.bm.loops.layers.float_color.new("Color")
    sign.paint(sign.bm.faces, "#ffffff")
    sign.finish(f"letter-{letter.lower()}", MATT)

# Trampoline: sunk mat, padded rim and springs.
R = layout["trampolines"][0]["radius"]
pad = Part()
pad.lathe(
    [(0, 0.03), (R * 0.4, 0.035), (R * 0.72, 0.06), (R * 0.8, 0.075)],
    UP, BLUE, 36,
)
pad.lathe([(R * 0.5, 0.05), (R * 0.42, 0.045)], UP, WHITE, 36)
for i in range(18):
    spin = Matrix.Rotation(i * math.tau / 18, 4, "Z")
    pad.box((R * 0.16, 0.035, 0.02),
            spin @ Matrix.Translation((R * 0.84, 0, 0.085)), WHITE)
pad.lathe([(R * 0.8, 0.02), (R * 0.9, 0.02)], UP, BLUE_DARK, 36)
pad.torus(R * 0.97, 0.085, move(0, 0.07, 0), YELLOW, 40, 8)
pad.finish("trampoline", SHINY)

# Lift: top at the origin.
lift = layout["lifts"][0]
platform = Part()
platform.box((lift["halfX"] * 2, lift["halfZ"] * 2, 0.42), move(0, -0.21, 0),
             PINK_DARK, 0.06)
platform.box((lift["halfX"] * 2 - 0.3, lift["halfZ"] * 2 - 0.3, 0.02),
             move(0, 0.0, 0), PINK, 0.008)
for end, turn in ((0.62, 0), (-0.62, math.pi)):
    arrow = Matrix.Translation(at(0, 0.02, end)) @ Matrix.Rotation(turn, 4, "Z")
    for side in (-1, 1):
        platform.box(
            (0.62, 0.17, 0.02),
            arrow @ Matrix.Translation((side * 0.19, 0, 0))
            @ Matrix.Rotation(side * 0.75, 4, "Z"), WHITE,
        )
platform.lathe([(0.3, -0.4), (0.3, -1.6), (0.22, -1.6), (0.22, -12)], UP,
               PIPE, 16)
platform.finish("lift", MATT)

# One striped arm of the bar, along +x from the inner to the outer end.
rotor = layout["rotor"]
arm = Part()
start, end = rotor["inner"], rotor["length"]
stripes = 8
turn = Matrix.Rotation(math.pi / 2, 4, "Y")
for i in range(stripes):
    a = start + (end - start) * i / stripes
    b = start + (end - start) * (i + 1) / stripes
    arm.lathe([(0.15, a), (0.15, b)], turn, WHITE if i % 2 else RED, 16)
arm.lathe([(0, end + 0.09), (0.1, end + 0.06), (0.15, end)], turn, RED, 16)
arm.lathe([(0.21, start - 0.1), (0.21, start + 0.16), (0.15, start + 0.16)],
          turn, YELLOW, 16)
arm.lathe([(0, start - 0.1), (0.21, start - 0.1)], turn, YELLOW, 16)
# A leg on a wheel that runs on the inner track.
arm.lathe([(0.07, -rotor["y"] + floor + 0.1), (0.07, 0)],
          Matrix.Translation((start, 0, 0)), YELLOW_DARK, 10)
arm.lathe([(0, -0.05), (0.1, -0.05), (0.1, 0.05), (0, 0.05)],
          Matrix.Translation((start, 0, -rotor["y"] + floor + 0.11))
          @ Matrix.Rotation(math.pi / 2, 4, "Y"), INK, 14)
arm.finish("bar", SHINY)

# Cannon: a sewer pipe firing along +x.
pipe = Part()
pipe.lathe(
    [(0, -0.9), (0.5, -0.9), (0.56, -0.8), (0.56, -0.5), (0.5, -0.45),
     (0.5, 0.35), (0.66, 0.4), (0.7, 0.48), (0.7, 0.7), (0.64, 0.76),
     (0.5, 0.76), (0.46, 0.7), (0.46, -0.3), (0, -0.3)],
    move(0, 0.72, 0) @ Matrix.Rotation(math.pi / 2, 4, "Y"), PIPE, 28,
)
for face in pipe.bm.faces:
    c = face.calc_center_median()
    if math.hypot(c.y, c.z - 0.72) < 0.47 and face.normal.x > -0.9 and c.x > -0.5:
        pipe.paint([face], PIPE_DARK)
for i in range(8):
    a = i * math.tau / 8
    pipe.lathe(
        [(0, 0.05), (0.05, 0.04), (0.06, 0)],
        move(0.78, 0.72, 0)
        @ Matrix.Translation((0, 0.58 * math.cos(a), 0.58 * math.sin(a)))
        @ Matrix.Rotation(math.pi / 2, 4, "Y"), YELLOW, 8,
    )
for x in (-0.55, 0.15):
    pipe.box((0.22, 0.95, 0.5), move(x, 0.22, 0), PIPE_DARK, 0.05)
pipe.finish("cannon", MATT)

# The ball it fires: a coil, like the loot but without a face.
coil = Part()
for height, radius in ((-0.2, 0.44), (0.05, 0.36), (0.26, 0.25)):
    coil.torus(radius * 0.55, radius * 0.48, move(0, height, 0), POOP, 24, 10)
    coil.lathe([(0, -0.1), (radius * 0.6, -0.1), (radius * 0.6, 0.1), (0, 0.1)],
               move(0, height, 0), POOP, 16)
coil.lathe([(0.13, 0), (0.1, 0.1), (0.05, 0.2), (0, 0.25)],
           move(0, 0.34, 0), POOP, 14)
coil.finish("poop-ball", SHINY)

bpy.ops.export_scene.gltf(
    filepath=output,
    export_format="GLB",
    export_vertex_color="ACTIVE",
    export_texcoords=False,
    export_animations=False,
    export_cameras=False,
    export_lights=False,
    export_extras=False,
)
triangles = sum(
    len(p.vertices) - 2 for o in scene.objects for p in o.data.polygons
)
print(f"{output}: {len(scene.objects)} objects, {triangles} triangles")
