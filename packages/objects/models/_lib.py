# Shared helpers for building catalogue models in Blender (docs/notes/object-models.md).
# A model script calls start(id), adds parts with box()/cyl(), then finish() builds one mesh with
# the pivot at the centre of its base on the floor, front towards -Y. Run it with Blender in the
# background, `blender -b --factory-startup --python`: it clears the startup scene and builds there.
import math
import os
import re

import bmesh
import bpy

SLOTS = ('base', 'dark', 'accent', 'goods', 'goods-light', 'goods-dark', 'cardboard')
PREVIEW = {
    'base': (0.86, 0.84, 0.80, 1),
    'dark': (0.25, 0.25, 0.27, 1),
    'accent': (0.23, 0.45, 0.85, 1),
    'goods': (0.42, 0.60, 0.53, 1),
    'goods-light': (0.52, 0.72, 0.64, 1),
    'goods-dark': (0.32, 0.47, 0.41, 1),
    'cardboard': (0.58, 0.38, 0.21, 1),
}
PLANT = {'base': (0.45, 0.58, 0.38, 1), 'dark': (0.55, 0.38, 0.27, 1)}
CATALOGUE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'catalogue.ts')


def _linear(hex_color):
    """A '#rrggbb' sRGB colour as Blender's linear RGBA."""
    channels = [int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels) + (1,)


def fixed_colors(model_id):
    """The colours the catalogue fixes for a Type (`colors` in catalogue.ts), so the preview shows
    what the plan will: the catalogue is their one source."""
    text = open(CATALOGUE, encoding='utf-8').read()
    start_at = text.find(f"id: '{model_id}',")
    if start_at < 0:
        return {}
    end = text.find('\n    },', start_at)
    found = re.search(r'colors: \{([^}]*)\}', text[start_at:end])
    if not found:
        return {}
    return {slot: _linear(hex_color) for slot, hex_color in re.findall(r"(\w+): '(#[0-9a-fA-F]{6})'", found.group(1))}

_state = {}


SHOW = 'Areaform models'


def _scene():
    if _state.get('show'):
        return bpy.context.scene
    # Run headless (`blender -b --factory-startup --python`): the startup scene is ours to clear.
    scene = bpy.context.scene
    for obj in list(scene.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    return scene


def _material(name, color):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.diffuse_color = color
    return mat


def start(model_id, plant=False):
    """A fresh build for one model."""
    show = _state.get('show', False)
    _state.clear()
    _state.update(show=show)
    _state.update(id=model_id, plant=plant, bm=bmesh.new(), scene=_scene(), colors=fixed_colors(model_id))
    _state['main'] = _state['bm']


def repeat():
    """The parts added from here on are the model's repeated part (ADR-0044): a long Object gets
    a copy of it every `stretch.repeat` metres along its middle. Model it centred on x = 0, as one
    copy; it is its own object, named `repeat`, in the .glb, and the model at its own length shows
    none."""
    _state['bm'] = _state['repeat_bm'] = bmesh.new()


def show_mode(on=True):
    """Build into the 'Areaform models' collection of the open file instead (data API only)."""
    _state['show'] = on


def _slot(slot):
    assert slot in SLOTS, slot
    assert not (_state['plant'] and slot == 'accent'), 'plants have no accent'
    return SLOTS.index(slot)


def _tag(faces, slot):
    for f in faces:
        f.material_index = _slot(slot)


def box(x0, y0, z0, x1, y1, z1, slot='base'):
    """A box between two corners, metres."""
    bm = _state['bm']
    v = [bm.verts.new((x, y, z)) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    quads = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    _tag([bm.faces.new([v[i] for i in q]) for q in quads], slot)


def goods(x0, x1, front, back, z, blocks):
    """A row of goods standing on a shelf at height z from x0 to x1, its face at y = front and its
    back at y = back: blocks is [(share of the width, height, slot), ...]. Backs and undersides,
    which nobody sees, are left out: 8 triangles a block. The faces are wound outwards here, as
    `finish` cannot tell the outside of an open box."""
    bm = _state['bm']
    total = sum(share for share, _, _ in blocks)
    x = x0
    for share, height, slot in blocks:
        a, b = x + 0.008, x + (x1 - x0) * share / total - 0.008
        x += (x1 - x0) * share / total
        v = [bm.verts.new((px, py, pz)) for pz in (z, z + height) for py in (front, back) for px in (a, b)]
        quads = [(0, 1, 5, 4), (4, 5, 7, 6), (2, 0, 4, 6), (1, 3, 7, 5)]
        if front > back:
            quads = [tuple(reversed(q)) for q in quads]
        faces = [bm.faces.new([v[i] for i in q]) for q in quads]
        _tag(faces, slot)
        for f in faces:
            f.tag = True


def cyl(x, y, z0, z1, r, sides=8, slot='dark', r_top=None):
    """An upright cylinder (or cone, with r_top) from z0 to z1, capped."""
    bm = _state['bm']
    r1 = r if r_top is None else r_top
    ring = lambda z, rr: [
        bm.verts.new((x + rr * math.cos(2 * math.pi * i / sides), y + rr * math.sin(2 * math.pi * i / sides), z))
        for i in range(sides)
    ]
    lo, hi = ring(z0, r), ring(z1, r1)
    faces = [bm.faces.new((lo[i], lo[(i + 1) % sides], hi[(i + 1) % sides], hi[i])) for i in range(sides)]
    faces.append(bm.faces.new(list(reversed(lo))))
    faces.append(bm.faces.new(hi))
    _tag(faces, slot)


def ball(x, y, z, rx, ry=None, rz=None, slot='base'):
    """A low-poly blob (an icosphere, 80 triangles), centred at x, y, z with radii rx, ry, rz."""
    import mathutils
    bm = _state['bm']
    matrix = mathutils.Matrix.Translation((x, y, z)) @ mathutils.Matrix.Diagonal((rx, ry or rx, rz or rx, 1))
    made = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1, matrix=matrix)
    _tag({f for v in made['verts'] for f in v.link_faces}, slot)


def gem(x, y, z, r, slot='accent'):
    """A small octahedron (8 triangles): a bauble or a bead where a ball would cost 80."""
    bm = _state['bm']
    v = [bm.verts.new(c) for c in ((x + r, y, z), (x, y + r, z), (x - r, y, z), (x, y - r, z), (x, y, z + r), (x, y, z - r))]
    faces = [bm.faces.new((v[i], v[(i + 1) % 4], v[4])) for i in range(4)]
    faces += [bm.faces.new((v[(i + 1) % 4], v[i], v[5])) for i in range(4)]
    _tag(faces, slot)


def lathe(x, y, profile, sides=10, slots='base', ribs=0.0):
    """A solid of revolution about the upright through x, y: profile is [(radius, z), ...] from the
    bottom up, its ends closed. slots is one slot or one per band between profile rings; ribs > 0
    pulls every other side in by that share, for a pumpkin's ribs."""
    bm = _state['bm']
    rings = []
    for r, z in profile:
        if r == 0:  # a point: the tip of a cone or the top of an egg
            rings.append([bm.verts.new((x, y, z))] * sides)
            continue
        ring = []
        for i in range(sides):
            a = 2 * math.pi * i / sides
            rr = r * (1 - ribs if i % 2 else 1)
            ring.append(bm.verts.new((x + rr * math.cos(a), y + rr * math.sin(a), z)))
        rings.append(ring)
    bands = [slots] * (len(rings) - 1) if isinstance(slots, str) else list(slots)
    for k in range(len(rings) - 1):
        lo, hi = rings[k], rings[k + 1]
        faces = []
        for i in range(sides):
            quad = (lo[i], lo[(i + 1) % sides], hi[(i + 1) % sides], hi[i])
            corners = list(dict.fromkeys(quad))  # a band to a point is triangles
            faces.append(bm.faces.new(corners))
        _tag(faces, bands[k])
    if profile[0][0] > 0:
        _tag([bm.faces.new(list(reversed(rings[0])))], bands[0])
    if profile[-1][0] > 0:
        _tag([bm.faces.new(rings[-1])], bands[-1])


def plate(outline, y0, y1, slot='base', hole=None):
    """An upright flat piece: outline is [(x, z), ...] counter-clockwise seen from the front (-Y),
    stood between y0 and y1. With hole (an outline inside it, same winding and the same number of
    points), it is a frame: the front and back are strips between the two, so the middle is open."""
    bm = _state['bm']
    front = [bm.verts.new((px, y0, pz)) for px, pz in outline]
    back = [bm.verts.new((px, y1, pz)) for px, pz in outline]
    n = len(outline)
    assert hole is None or len(hole) == n, 'a frame\'s hole needs as many points as its outline'
    faces = [bm.faces.new((front[i], back[i], back[(i + 1) % n], front[(i + 1) % n])) for i in range(n)]
    if hole is None:
        faces.append(bm.faces.new(front))
        faces.append(bm.faces.new(list(reversed(back))))
    else:
        hf = [bm.verts.new((px, y0, pz)) for px, pz in hole]
        hb = [bm.verts.new((px, y1, pz)) for px, pz in hole]
        for i in range(n):
            j = (i + 1) % n
            faces.append(bm.faces.new((front[i], front[j], hf[j], hf[i])))
            faces.append(bm.faces.new((back[j], back[i], hb[i], hb[j])))
            faces.append(bm.faces.new((hf[i], hf[j], hb[j], hb[i])))
    _tag(faces, slot)


def heart(cx, cz, width, n=24):
    """A heart's outline in the upright plane, counter-clockwise from the front, its point at the
    bottom: width across, about as tall, centred on cx with its bottom tip at cz."""
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        hx = 16 * math.sin(t) ** 3
        hz = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((hx, hz))
    s = width / 32
    zmin = min(p[1] for p in pts)
    return [(cx - hx * s, cz + (hz - zmin) * s) for hx, hz in pts]


def inset(outline, d):
    """The outline moved inwards by d along each corner's bisector (a frame of even width); a
    sharp inner corner moves at most 2 d, so the frame's band never crosses itself."""
    n = len(outline)
    area = sum(outline[i][0] * outline[(i + 1) % n][1] - outline[(i + 1) % n][0] * outline[i][1] for i in range(n))
    sign = 1 if area > 0 else -1
    out = []
    for i in range(n):
        (ax, az), (bx, bz), (cx, cz) = outline[i - 1], outline[i], outline[(i + 1) % n]
        normals = []
        for (px, pz), (qx, qz) in (((ax, az), (bx, bz)), ((bx, bz), (cx, cz))):
            ex, ez = qx - px, qz - pz
            length = math.hypot(ex, ez) or 1
            normals.append((-ez * sign / length, ex * sign / length))  # pointing inwards
        nx, nz = normals[0][0] + normals[1][0], normals[0][1] + normals[1][1]
        length = math.hypot(nx, nz) or 1
        nx, nz = nx / length, nz / length
        cos_half = max(nx * normals[0][0] + nz * normals[0][1], 0.5)
        k = d / cos_half
        out.append((bx + nx * k, bz + nz * k))
    return out


def finish():
    """The model as one object in the model scene, base centred on the pivot at z = 0; its
    repeated part, if it has one, as a second object moved with it (`repeat_obj`). The repeated
    part stands at x = 0 of the model as finished, so a model with one is built symmetric about
    x = 0 (its centring moves nothing along X)."""
    bm = _state['main']
    rep = _state.get('repeat_bm')
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    xs = [v.co.x for v in bm.verts]
    ys = [v.co.y for v in bm.verts]
    shift = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, min(v.co.z for v in bm.verts))
    assert rep is None or abs(shift[0]) < 1e-4, 'a model with a repeated part is symmetric about x = 0'
    for mesh_bm in (bm, rep) if rep else (bm,):
        for v in mesh_bm.verts:
            v.co.x -= shift[0]
            v.co.y -= shift[1]
            v.co.z -= shift[2]
        bmesh.ops.recalc_face_normals(mesh_bm, faces=[f for f in mesh_bm.faces if not f.tag])
        mesh_bm.normal_update()
    model_id = _state['id']
    # In a file of many models (show mode) each repeated part is named after its model; `export`
    # names it `repeat`, as the .glb needs.
    _state['repeat_obj'] = _mesh_object(rep, f'{model_id} repeat' if _state['show'] else 'repeat') if rep else None
    return _mesh_object(bm, model_id)


def _mesh_object(bm, name):
    """`bm` as the object `name` (replacing one of that name, and its mesh), its faces in their
    slots' colours, linked into the model scene, or the show collection in show mode."""
    old_obj = bpy.data.objects.get(name)
    if old_obj is not None:
        bpy.data.objects.remove(old_obj, do_unlink=True)
    old = bpy.data.meshes.get(name)
    if old:
        bpy.data.meshes.remove(old)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    colors = PLANT if _state['plant'] else {**PREVIEW, **_state['colors']}
    used = sorted({p.material_index for p in mesh.polygons})
    for slot in SLOTS:
        mesh.materials.append(_material(slot, colors.get(slot, (1, 0, 1, 1))))
    # Drop slots no face uses, keeping the names (Blender moves the faces' indices down itself).
    for index in reversed(range(len(SLOTS))):
        if index not in used:
            mesh.materials.pop(index=index)
    obj = bpy.data.objects.new(name, mesh)
    if _state['show']:
        scene = _state['scene']
        coll = bpy.data.collections.get(SHOW)
        if coll is None:
            coll = bpy.data.collections.new(SHOW)
            scene.collection.children.link(coll)
        coll.objects.link(obj)
    else:
        _state['scene'].collection.objects.link(obj)
    return obj


def report(obj):
    co = [v.co for v in obj.data.vertices]
    height = max(c.z for c in co)
    if _state.get('plant'):
        # A plant's footprint is its pot (the `dark` slot): what stands on the floor, not the leaves.
        dark = [i for i, m in enumerate(obj.data.materials) if m.name == 'dark']
        co = [obj.data.vertices[i].co for p in obj.data.polygons if p.material_index in dark for i in p.vertices]
    rep = _state.get('repeat_obj')
    return {
        'id': obj.name,
        'triangles': sum(len(p.vertices) - 2 for p in obj.data.polygons),
        **({'repeat triangles': sum(len(p.vertices) - 2 for p in rep.data.polygons)} if rep else {}),
        'footprint': [round(max(c.x for c in co) - min(c.x for c in co), 2), round(max(c.y for c in co) - min(c.y for c in co), 2)],
        'height': round(height, 2),
        'slots': [m.name for m in obj.data.materials],
    }


def export(obj, path):
    scene = obj.users_scene[0]
    rep = _state.get('repeat_obj')
    named = rep.name if rep else None
    if rep:
        rep.name = 'repeat'  # the name the loader and the model check look for
    for other in scene.objects:
        other.select_set(other == obj or other == rep, view_layer=scene.view_layers[0])
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_apply=True,
        export_texcoords=False, export_cameras=False, export_lights=False,
        export_animations=False, export_yup=True,
    )
    if rep:
        rep.name = named


def preview(obj, path):
    """A Workbench still: 3/4 from the front, on a 1 m checker floor, beside a 1.75 m person."""
    scene = obj.users_scene[0]
    link = scene.collection.objects.link
    tiles = bmesh.new()
    for i in range(-3, 3):
        for j in range(-3, 3):
            v = [tiles.verts.new((i + a, j + b, -0.002)) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))]
            tiles.faces.new(v).material_index = (i + j) % 2
    floor = bpy.data.meshes.new('_floor')
    tiles.to_mesh(floor)
    tiles.free()
    floor.materials.append(_material('_floor_a', (0.95, 0.95, 0.94, 1)))
    floor.materials.append(_material('_floor_b', (0.87, 0.87, 0.86, 1)))
    link(bpy.data.objects.new('_floor', floor))
    width = max(v.co.x for v in obj.data.vertices)
    person = bmesh.new()
    bmesh.ops.create_cone(person, cap_ends=True, segments=12, radius1=0.16, radius2=0.16, depth=1.5,
                          matrix=__import__('mathutils').Matrix.Translation((0, 0, 0.75)))
    bmesh.ops.create_uvsphere(person, u_segments=12, v_segments=8, radius=0.13,
                              matrix=__import__('mathutils').Matrix.Translation((0, 0, 1.62)))
    pm = bpy.data.meshes.new('_person')
    person.to_mesh(pm)
    person.free()
    pm.materials.append(_material('_person', (0.7, 0.72, 0.76, 1)))
    p = bpy.data.objects.new('_person', pm)
    p.location = (width + 0.6, 0.3, 0)
    link(p)
    cam = bpy.data.objects.new('_cam', bpy.data.cameras.new('_cam'))
    link(cam)
    # Look at the middle of model and person, from the front-left and above, far enough for both.
    import mathutils
    height = max(v.co.z for v in obj.data.vertices)
    target = mathutils.Vector((0.3 + width / 2, 0, max(height, 1.75) / 2.2))
    size = max(2 * width + 1.2, 1.9)
    direction = mathutils.Vector((-0.45, -1.0, 0.75)).normalized()
    cam.location = target + direction * (size * 1.9)
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam
    scene.render.engine = 'BLENDER_WORKBENCH'
    shading = scene.display.shading
    shading.light = 'STUDIO'
    shading.color_type = 'MATERIAL'
    shading.show_object_outline = True
    shading.show_shadows = True
    shading.show_cavity = True
    if scene.world is None:
        scene.world = bpy.data.worlds.new('_world')
    scene.world.color = (0.96, 0.96, 0.95)
    shading.background_type = 'WORLD' if hasattr(shading, 'background_type') else None
    scene.view_settings.view_transform = 'Standard'
    scene.render.resolution_x, scene.render.resolution_y = 900, 640
    scene.render.film_transparent = False
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True, scene=scene.name)
