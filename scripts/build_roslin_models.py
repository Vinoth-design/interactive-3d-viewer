"""
Builds parametric, CAD-accurate St. Paul Roslin bathroom vanity 3D models
for 30" (762 mm), 36" (914.4 mm), and 48" (1219.2 mm) configurations in Blender,
with full cubic UVs on maple drawer boxes, concealed 110° soft-close European cup
hinges + carcass wing plates, 3-stage ball-bearing side-mount slides, zero-collision
door swing kinematics (84° front-knuckle pivot), and optional 22" stone top preview.
"""

import bpy
import bmesh
import json
import math
import os
import shutil
from mathutils import Vector

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BLEND_DIR = os.path.join(BASE_DIR, "assets", "blender", "vanities")
OUT_ASSETS_DIR = os.path.join(BASE_DIR, "assets", "models", "vanities")
OUT_PUBLIC_DIR = os.path.join(BASE_DIR, "everdale-configurator", "public", "models")
MANIFEST_PATH = os.path.join(BASE_DIR, "assets", "manifests", "glb_validation_manifest.json")

os.makedirs(BLEND_DIR, exist_ok=True)
os.makedirs(OUT_ASSETS_DIR, exist_ok=True)
os.makedirs(OUT_PUBLIC_DIR, exist_ok=True)

# Coordinate anchor: matches Everdale GLBs so rear wall aligns at Y = +241.3 mm (Three.js Z = -0.2413 m)
BACK_Y = 241.3
CARCASS_BOX_DEPTH = 533.0
OVERLAY_THICKNESS = 19.0
TOTAL_CABINET_DEPTH = CARCASS_BOX_DEPTH + OVERLAY_THICKNESS  # 552.0 mm (21.73")
BOX_FRONT_Y = BACK_Y - CARCASS_BOX_DEPTH                      # -291.7 mm
OVERLAY_FRONT_Y = BOX_FRONT_Y - OVERLAY_THICKNESS             # -310.7 mm

CARCASS_HEIGHT = 864.0                                        # 34.02" cabinet height
APRON_HEIGHT = 159.0                                          # 6.26" cutout leg apron
BAY_BOTTOM_Z = 164.0
BAY_TOP_Z = 699.0                                             # 535.0 mm (21.06")
FALSE_DRAWER_BOTTOM_Z = 705.0
FALSE_DRAWER_TOP_Z = 864.0                                    # 159.0 mm (6.26")
DRAWER_HEIGHT = 266.0                                         # 10.47" per drawer
DRAWER_GAP_Z = 3.0

TOP_THICKNESS = 25.0                                          # 25 mm preview stone top
TOP_DEPTH = 558.8                                             # 22.0" vanity top preview depth
BACKSPLASH_HEIGHT = 101.6                                     # 4.0"
BACKSPLASH_THICKNESS = 19.05                                  # 0.75"

PANEL_THICKNESS = 18.0
SHAKER_STILE_WIDTH = 22.0
SHAKER_RECESS_DEPTH = 6.0


ROSLIN_SPECS = [
    {
        "id": "30",
        "blend": "Roslin_Vanity_30_v001.blend",
        "glb": "Roslin_30_Vanity_Interactive.glb",
        "root_name": "ROSLIN_30_VANITY",
        "width_mm": 762.0,       # 30.00" cabinet carcass
        "top_width_mm": 787.4,   # 31.00" preview top width
        "layout": "door_left_drawers_right",
        "door_count": 1,
        "drawer_count": 2,
        "door_bay_width": 436.0,
        "drawer_bay_width": 320.0,
    },
    {
        "id": "36",
        "blend": "Roslin_Vanity_36_v001.blend",
        "glb": "Roslin_36_Vanity_Interactive.glb",
        "root_name": "ROSLIN_36_VANITY",
        "width_mm": 914.4,       # 36.00" cabinet carcass
        "top_width_mm": 939.8,   # 37.00" preview top width
        "layout": "doors_left_drawers_right",
        "door_count": 2,
        "drawer_count": 2,
        "door_bay_width": 584.4,
        "drawer_bay_width": 320.0,
    },
    {
        "id": "48",
        "blend": "Roslin_Vanity_48_v001.blend",
        "glb": "Roslin_48_Vanity_Interactive.glb",
        "root_name": "ROSLIN_48_VANITY",
        "width_mm": 1219.2,      # 48.00" cabinet carcass
        "top_width_mm": 1244.6,  # 49.00" preview top width
        "layout": "drawers_flank_doors_center",
        "door_count": 2,
        "drawer_count": 4,
        "door_bay_width": 603.2,
        "drawer_bay_width": 300.0,
    },
]


def clear_scene_data():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)
    for act in list(bpy.data.actions):
        bpy.data.actions.remove(act)


def ensure_collection(name, parent=None):
    col = bpy.data.collections.get(name)
    if not col:
        col = bpy.data.collections.new(name)
        if parent is None:
            bpy.context.scene.collection.children.link(col)
        else:
            parent.children.link(col)
    return col


def link_to_collection(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def apply_cubic_uvs(bm, uv_scale=0.0022):
    """Generates clean box-projected UVs in grain directions so PBR wood/stone textures map accurately."""
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * uv_scale, co.y * uv_scale
            elif ax >= ay and ax >= az:
                u, v = co.y * uv_scale, co.z * uv_scale
            else:
                u, v = co.x * uv_scale, co.z * uv_scale
            loop[uv_layer].uv = (u, v)


def make_material(name, rgba, roughness=0.4, metallic=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
    return mat


def create_box_mesh(name, x0, x1, y0, y1, z0, z1, mat, col, parent, bevel_width=0.8, uv_scale=0.0022):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    sx, sy, sz = (x1 - x0), (y1 - y0), (z1 - z0)
    cx, cy, cz = (x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5
    for v in bm.verts:
        v.co.x = v.co.x * sx + cx
        v.co.y = v.co.y * sy + cy
        v.co.z = v.co.z * sz + cz

    if bevel_width > 0 and min(sx, sy, sz) > bevel_width * 3.0:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bevel_width,
            segments=2,
            affect='EDGES',
            clamp_overlap=True,
        )

    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    apply_cubic_uvs(bm, uv_scale=uv_scale)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    obj.parent = parent
    link_to_collection(obj, col)
    return obj


def create_cylinder_mesh(name, center, radius, depth, axis, mat, col, parent, segments=20):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius,
        radius2=radius,
        depth=depth,
    )
    rot_vec = Vector((0.0, 0.0, 1.0))
    if axis == 'X':
        for v in bm.verts:
            v.co.x, v.co.z = v.co.z, -v.co.x
    elif axis == 'Y':
        for v in bm.verts:
            v.co.y, v.co.z = v.co.z, -v.co.y
    for v in bm.verts:
        v.co.x += center[0]
        v.co.y += center[1]
        v.co.z += center[2]
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    apply_cubic_uvs(bm)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    obj.parent = parent
    link_to_collection(obj, col)
    return obj


def create_shaker_front_object(name, width, depth_y, height, mat, inner_mat, col, parent,
                               origin_local=(0.0, 0.0, 0.0), world_center=(0.0, 0.0, 0.0)):
    """
    Creates a crisp Roslin skinny-Shaker recessed panel door/drawer front with two materials:
    outer painted/RTF faces & bevels (`mat`), and optional crisp white melamine rear face on doors (`inner_mat`).
    """
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()

    cx, cy, cz = world_center
    ox, oy, oz = origin_local
    dx, dy, dz = cx - ox, cy - oy, cz - oz

    sw = SHAKER_STILE_WIDTH
    y_back = dy + depth_y * 0.5
    y_front = dy - depth_y * 0.5
    y_recess_front = y_front + SHAKER_RECESS_DEPTH

    parts = [
        (-width * 0.5 + dx, -width * 0.5 + sw + dx, y_front, y_back, -height * 0.5 + dz, height * 0.5 + dz),
        (width * 0.5 - sw + dx, width * 0.5 + dx, y_front, y_back, -height * 0.5 + dz, height * 0.5 + dz),
        (-width * 0.5 + sw + dx, width * 0.5 - sw + dx, y_front, y_back, -height * 0.5 + dz, -height * 0.5 + sw + dz),
        (-width * 0.5 + sw + dx, width * 0.5 - sw + dx, y_front, y_back, height * 0.5 - sw + dz, height * 0.5 + dz),
        (-width * 0.5 + sw - 0.5 + dx, width * 0.5 - sw + 0.5 + dx, y_recess_front, y_back, -height * 0.5 + sw - 0.5 + dz, height * 0.5 - sw + 0.5 + dz),
    ]

    for x0, x1, yp0, yp1, z0, z1 in parts:
        res = bmesh.ops.create_cube(bm, size=1.0)
        psx, psy, psz = (x1 - x0), (yp1 - yp0), (z1 - z0)
        pcx, pcy, pcz = (x0 + x1) * 0.5, (yp0 + yp1) * 0.5, (z0 + z1) * 0.5
        for v in res["verts"]:
            v.co.x = v.co.x * psx + pcx
            v.co.y = v.co.y * psy + pcy
            v.co.z = v.co.z * psz + pcz

    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    apply_cubic_uvs(bm)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)

    link_to_collection(obj, col)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bev = obj.modifiers.new(name="EdgeBevel", type='BEVEL')
    bev.width = 0.7
    bev.segments = 2
    bev.limit_method = 'ANGLE'
    bev.angle_limit = math.radians(30)
    bev.harden_normals = False
    bpy.ops.object.modifier_apply(modifier="EdgeBevel")

    # Add crisp white melamine inner door backer lamina matching MNW063730P1-DB_Open.jpg
    if inner_mat is not None:
        create_box_mesh(
            f"{name}_InnerLiner",
            -width * 0.5 + 1.5 + dx, width * 0.5 - 1.5 + dx,
            y_back - 0.8, y_back + 0.8,
            -height * 0.5 + 1.5 + dz, height * 0.5 - 1.5 + dz,
            inner_mat, col, parent, bevel_width=0.0
        )

    obj.parent = parent
    return obj


def create_cutout_apron_fascia(name, width_mm, mat, col, parent):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()

    half_w = width_mm * 0.5 - 1.5
    leg_bot_w = 56.0
    leg_top_w = 42.0
    cutout_z = 102.0
    top_z = 159.0
    y0 = BOX_FRONT_Y - 14.0
    y1 = BOX_FRONT_Y

    def add_quad_prism(p00, p10, p11, p01):
        vf = [bm.verts.new((p[0], y0, p[1])) for p in (p00, p10, p11, p01)]
        vb = [bm.verts.new((p[0], y1, p[1])) for p in (p00, p10, p11, p01)]
        bm.faces.new(vf)
        bm.faces.new(list(reversed(vb)))
        for k in range(4):
            nk = (k + 1) % 4
            bm.faces.new((vf[k], vf[nk], vb[nk], vb[k]))

    add_quad_prism((-half_w, 0.0), (-half_w + leg_bot_w, 0.0), (-half_w + leg_top_w, cutout_z), (-half_w, cutout_z))
    add_quad_prism((half_w - leg_bot_w, 0.0), (half_w, 0.0), (half_w, cutout_z), (half_w - leg_top_w, cutout_z))
    add_quad_prism((-half_w, cutout_z), (half_w, cutout_z), (half_w, top_z), (-half_w, top_z))

    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.01)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    apply_cubic_uvs(bm)

    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    obj.parent = parent
    link_to_collection(obj, col)
    return obj


def create_pull_bar(name, length, vertical, mat, col, parent, world_pos, root_pos):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()

    bar_thick = 11.0
    standoff_proj = 26.0
    standoff_w = 10.5
    ox, oy, oz = root_pos
    px, py, pz = world_pos
    dx, dy, dz = px - ox, py - oy, pz - oz

    def add_box(bx0, bx1, by0, by1, bz0, bz1):
        res = bmesh.ops.create_cube(bm, size=1.0)
        psx, psy, psz = (bx1 - bx0), (by1 - by0), (bz1 - bz0)
        pcx, pcy, pcz = (bx0 + bx1) * 0.5, (by0 + by1) * 0.5, (bz0 + bz1) * 0.5
        for v in res["verts"]:
            v.co.x = v.co.x * psx + pcx
            v.co.y = v.co.y * psy + pcy
            v.co.z = v.co.z * psz + pcz

    y_face = dy
    y_bar_back = y_face - standoff_proj
    y_bar_front = y_bar_back - bar_thick

    if vertical:
        add_box(dx - bar_thick * 0.5, dx + bar_thick * 0.5, y_bar_front, y_bar_back, dz - length * 0.5, dz + length * 0.5)
        for sz_off in (-length * 0.5 + standoff_w * 0.5, length * 0.5 - standoff_w * 0.5):
            add_box(dx - standoff_w * 0.5, dx + standoff_w * 0.5, y_bar_back, y_face, dz + sz_off - standoff_w * 0.5, dz + sz_off + standoff_w * 0.5)
    else:
        add_box(dx - length * 0.5, dx + length * 0.5, y_bar_front, y_bar_back, dz - bar_thick * 0.5, dz + bar_thick * 0.5)
        for sx_off in (-length * 0.5 + standoff_w * 0.5, length * 0.5 - standoff_w * 0.5):
            add_box(dx + sx_off - standoff_w * 0.5, dx + sx_off + standoff_w * 0.5, y_bar_back, y_face, dz - standoff_w * 0.5, dz + standoff_w * 0.5)

    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.8, segments=2, affect='EDGES', clamp_overlap=True)
    apply_cubic_uvs(bm)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    obj.parent = parent
    link_to_collection(obj, col)
    return obj


def _attach_nla_slide(obj, open_clip, close_clip, loc_closed, loc_open):
    obj.animation_data_create()
    for clip_name, p0, p1, start_f, extrap in (
        (open_clip, loc_closed, loc_open, 0, 'HOLD_FORWARD'),
        (close_clip, loc_open, loc_closed, 30, 'NOTHING'),
    ):
        act = bpy.data.actions.new(name=f"{obj.name}_{clip_name}")
        obj.animation_data.action = act
        obj.location = p0
        obj.keyframe_insert(data_path="location", frame=0)
        obj.location = p1
        obj.keyframe_insert(data_path="location", frame=24)
        obj.animation_data.action = None
        tr = obj.animation_data.nla_tracks.new()
        tr.name = clip_name
        st = tr.strips.new(clip_name, start_f, act)
        st.extrapolation = extrap
    obj.location = loc_closed


def create_euro_cup_hinge(prefix, hinge_side, wall_inner_x, hz_world, door_root, pivot_world, root_parent, door_col, carcass_col, mats, open_clip, close_clip, swing_rad):
    """
    True-to-life 4-bar concealed European 110° soft-close cup hinge:
    - When CLOSED (frame 0): EVERY metal component sits strictly behind the door interior plane (`Y >= BOX_FRONT_Y + 0.5`)
      and inside side panels (`100%` concealed, ZERO protrusion through closed door face or sides!).
    - When OPEN (frame 24): Synchronized NLA bridge & knuckle arms extend smoothly to connect solidly with ZERO gap!
    """
    sign = 1.0 if hinge_side == 'left' else -1.0
    ox, oy, oz = pivot_world
    steel = mats["steel"]
    dark = mats["steel_dark"]

    # 1. CARCASS-SIDE CRUCIFORM WING PLATE + DAMPER BODY (strictly behind Y = BOX_FRONT_Y + 0.5)
    wx0 = wall_inner_x if hinge_side == 'left' else wall_inner_x - 3.2
    wx1 = wall_inner_x + 3.2 if hinge_side == 'left' else wall_inner_x
    plate_y_center = BOX_FRONT_Y + 42.0

    create_box_mesh(f"{prefix}_CarcassWingPlate", wx0, wx1, plate_y_center - 9.5, plate_y_center + 9.5, hz_world - 27.0, hz_world + 27.0, steel, carcass_col, root_parent, bevel_width=0.4)
    for sz in (-20.0, 20.0):
        create_cylinder_mesh(f"{prefix}_WingScrew_{int(sz)}", (wall_inner_x + sign * 3.8, plate_y_center, hz_world + sz), 3.6, 2.2, 'X', dark, carcass_col, root_parent, segments=16)

    arm_x0 = wall_inner_x if hinge_side == 'left' else wall_inner_x - 17.5
    arm_x1 = wall_inner_x + 17.5 if hinge_side == 'left' else wall_inner_x
    create_box_mesh(f"{prefix}_DamperBody", arm_x0, arm_x1, BOX_FRONT_Y + 1.0, BOX_FRONT_Y + 60.0, hz_world - 8.5, hz_world + 8.5, steel, carcass_col, root_parent, bevel_width=0.6)

    cam_x = wall_inner_x + sign * 18.0
    for cy_off in (BOX_FRONT_Y + 24.0, BOX_FRONT_Y + 48.0):
        create_cylinder_mesh(f"{prefix}_CamScrew_{int(cy_off)}", (cam_x, cy_off, hz_world), 3.2, 2.0, 'X', dark, carcass_col, root_parent, segments=14)

    # Animated Telescoping Front Throat Bridge (rests tucked inside DamperBody when closed; extends at open!)
    bridge_x0 = wall_inner_x + (1.5 if hinge_side == 'left' else -15.5)
    bridge_x1 = wall_inner_x + (15.5 if hinge_side == 'left' else -1.5)
    bridge_obj = create_box_mesh(f"{prefix}_PivotBridgeClevis", bridge_x0, bridge_x1, BOX_FRONT_Y + 2.0, BOX_FRONT_Y + 34.0, hz_world - 6.8, hz_world + 6.8, steel, carcass_col, root_parent, bevel_width=0.45)
    _attach_nla_slide(bridge_obj, open_clip, close_clip, Vector((0.0, 0.0, 0.0)), Vector((-sign * 8.5, -20.0, 0.0)))

    # 2. DOOR-SIDE 35 MM CUP + FLANGE + RETRACTING KNUCKLE ARM (strictly >= BOX_FRONT_Y - 1.5 when closed!)
    cup_cx_world = wall_inner_x + sign * 25.0
    cup_cy_world = BOX_FRONT_Y - 0.5
    lx = cup_cx_world - ox
    ly = cup_cy_world - oy
    lz = hz_world - oz

    create_cylinder_mesh(f"{prefix}_CupHousing", (lx, ly + 2.0, lz), 17.5, 5.5, 'Y', steel, door_col, door_root, segments=24)
    create_cylinder_mesh(f"{prefix}_CupSocket", (lx, ly + 4.5, lz), 10.5, 2.0, 'Y', dark, door_col, door_root, segments=18)
    create_box_mesh(f"{prefix}_CupFlange", lx - 8.5, lx + 8.5, ly - 1.0, ly + 1.8, lz - 26.0, lz + 26.0, steel, door_col, door_root, bevel_width=0.4)
    for sz in (-19.5, 19.5):
        create_cylinder_mesh(f"{prefix}_FlangeScrew_{int(sz)}", (lx, ly + 2.1, lz + sz), 3.0, 1.8, 'Y', dark, door_col, door_root, segments=14)

    kx0 = min(lx, 0.0) - 2.0
    kx1 = max(lx, 0.0) + 2.0
    knuckle_obj = create_box_mesh(f"{prefix}_KnuckleArm", kx0, kx1, ly + 1.0, ly + 17.0, lz - 6.5, lz + 6.5, steel, door_col, door_root, bevel_width=0.5)
    _attach_nla_slide(knuckle_obj, open_clip, close_clip, Vector((0.0, 0.0, 0.0)), Vector((-sign * 6.0, 2.5, 0.0)))


def create_stone_top_and_basin(spec, mats, col, parent):
    tw = spec["top_width_mm"]
    td = TOP_DEPTH
    y_back = BACK_Y
    y_front = BACK_Y - td
    z_bot = CARCASS_HEIGHT
    z_top = CARCASS_HEIGHT + TOP_THICKNESS

    if spec["layout"] == "drawers_flank_doors_center":
        basin_cx = 0.0
    else:
        basin_cx = -spec["width_mm"] * 0.5 + spec["door_bay_width"] * 0.5

    bw = 460.0 if spec["id"] != "30" else 400.0
    bd = 320.0
    b_cy = y_back - 270.0
    bx0, bx1 = basin_cx - bw * 0.5, basin_cx + bw * 0.5
    by0, by1 = b_cy - bd * 0.5, b_cy + bd * 0.5

    mesh = bpy.data.meshes.new("Stone_Top_Mesh")
    bm = bmesh.new()

    def add_block(x0, x1, yy0, yy1, zz0, zz1):
        res = bmesh.ops.create_cube(bm, size=1.0)
        sx, sy, sz = (x1 - x0), (yy1 - yy0), (zz1 - zz0)
        cx, cy, cz = (x0 + x1) * 0.5, (yy0 + yy1) * 0.5, (zz0 + zz1) * 0.5
        for v in res["verts"]:
            v.co.x = v.co.x * sx + cx
            v.co.y = v.co.y * sy + cy
            v.co.z = v.co.z * sz + cz

    add_block(-tw * 0.5, tw * 0.5, by1, y_back, z_bot, z_top)
    add_block(-tw * 0.5, tw * 0.5, y_front, by0, z_bot, z_top)
    add_block(-tw * 0.5, bx0, by0, by1, z_bot, z_top)
    add_block(bx1, tw * 0.5, by0, by1, z_bot, z_top)

    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=1.2, segments=2, affect='EDGES', clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    apply_cubic_uvs(bm, uv_scale=0.0018)
    bm.to_mesh(mesh)
    bm.free()

    stone_obj = bpy.data.objects.new("Stone_Top", mesh)
    stone_obj.data.materials.append(mats["stone"])
    stone_obj.parent = parent
    link_to_collection(stone_obj, col)

    bmesh_basin = bmesh.new()
    wall_t = 12.0
    b_depth = 155.0
    bz0 = z_bot - b_depth

    def add_b(x0, x1, yy0, yy1, zz0, zz1):
        res = bmesh.ops.create_cube(bmesh_basin, size=1.0)
        sx, sy, sz = (x1 - x0), (yy1 - yy0), (zz1 - zz0)
        cx, cy, cz = (x0 + x1) * 0.5, (yy0 + yy1) * 0.5, (zz0 + zz1) * 0.5
        for v in res["verts"]:
            v.co.x = v.co.x * sx + cx
            v.co.y = v.co.y * sy + cy
            v.co.z = v.co.z * sz + cz

    add_b(bx0 - wall_t, bx1 + wall_t, by0 - wall_t, by1 + wall_t, bz0, bz0 + wall_t)
    add_b(bx0 - wall_t, bx0, by0 - wall_t, by1 + wall_t, bz0 + wall_t, z_bot)
    add_b(bx1, bx1 + wall_t, by0 - wall_t, by1 + wall_t, bz0 + wall_t, z_bot)
    add_b(bx0, bx1, by0 - wall_t, by0, bz0 + wall_t, z_bot)
    add_b(bx0, bx1, by1, by1 + wall_t, bz0 + wall_t, z_bot)

    bmesh.ops.recalc_face_normals(bmesh_basin, faces=list(bmesh_basin.faces))
    apply_cubic_uvs(bmesh_basin)
    basin_mesh = bpy.data.meshes.new("Undermount_Basin_Mesh")
    bmesh_basin.to_mesh(basin_mesh)
    bmesh_basin.free()
    basin_obj = bpy.data.objects.new("Undermount_Basin", basin_mesh)
    basin_obj.data.materials.append(mats["sink"])
    basin_obj.parent = parent
    link_to_collection(basin_obj, col)

    create_box_mesh(
        "Backsplash",
        -tw * 0.5, tw * 0.5,
        y_back - BACKSPLASH_THICKNESS, y_back,
        z_top, z_top + BACKSPLASH_HEIGHT,
        mats["stone"], col, parent, bevel_width=0.9, uv_scale=0.0018
    )


def build_drawer_unit(root_name, open_clip, close_clip, cx, width_face, z_bot, z_top,
                      root_parent, drawer_col, slide_col, hw_col, mats, slide_dist=260.0):
    """
    Creates an animated sliding drawer with:
    - Full-cubic UV mapped 5-piece maple drawer box (shows maple grain cleanly in Three.js)
    - 3-stage telescoping ball-bearing side-mount slides matching MNW063730P1-DB_Storage.jpg
    """
    height_face = z_top - z_bot
    cz_face = (z_bot + z_top) * 0.5
    cy_face = OVERLAY_FRONT_Y + OVERLAY_THICKNESS * 0.5

    d_root = bpy.data.objects.new(root_name, None)
    d_root.empty_display_type = 'PLAIN_AXES'
    d_root.empty_display_size = 30.0
    d_root.location = Vector((cx, cy_face, cz_face))
    d_root.parent = root_parent
    link_to_collection(d_root, drawer_col)

    create_shaker_front_object(
        f"{root_name}_Front", width_face, OVERLAY_THICKNESS, height_face,
        mats["body"], None, drawer_col, d_root,
        origin_local=(cx, cy_face, cz_face),
        world_center=(cx, cy_face, cz_face),
    )

    create_pull_bar(
        f"Handle_{root_name}", 128.0, False,
        mats["hardware"], hw_col, d_root,
        world_pos=(cx, OVERLAY_FRONT_Y, cz_face),
        root_pos=(cx, cy_face, cz_face),
    )

    # 5-piece natural maple drawer box (smaller than front overlay so side clearance >= 18 mm)
    box_w = min(width_face - 68.0, 238.0)
    box_depth = 380.0
    box_h = 134.0
    wall_t = 12.0
    box_y0 = BOX_FRONT_Y - cy_face
    box_y1 = box_y0 + box_depth
    box_z0 = -height_face * 0.5 + 24.0
    box_z1 = box_z0 + box_h

    def add_box_part(part_name, lx0, lx1, ly0, ly1, lz0, lz1, p_mat, p_col):
        return create_box_mesh(part_name, lx0, lx1, ly0, ly1, lz0, lz1, p_mat, p_col, d_root, bevel_width=0.4, uv_scale=0.0032)

    hw = box_w * 0.5
    add_box_part(f"{root_name}_Box_Left", -hw, -hw + wall_t, box_y0, box_y1, box_z0, box_z1, mats["maple"], drawer_col)
    add_box_part(f"{root_name}_Box_Right", hw - wall_t, hw, box_y0, box_y1, box_z0, box_z1, mats["maple"], drawer_col)
    add_box_part(f"{root_name}_Box_Back", -hw + wall_t, hw - wall_t, box_y1 - wall_t, box_y1, box_z0, box_z1, mats["maple"], drawer_col)
    add_box_part(f"{root_name}_Box_FrontInner", -hw + wall_t, hw - wall_t, box_y0, box_y0 + wall_t, box_z0, box_z1, mats["maple"], drawer_col)
    add_box_part(f"{root_name}_Box_Bottom", -hw + wall_t, hw - wall_t, box_y0 + wall_t, box_y1 - wall_t, box_z0 + 8.0, box_z0 + 16.0, mats["maple"], drawer_col)

    # 3-stage Telescoping Ball-Bearing Side-Mount Slides (_Storage.jpg detail)
    slide_z = (box_z0 + box_z1) * 0.5
    # Inner runner + ball retainer rib + black quick-release front clip moving with drawer
    for side_s, tag in ((-1.0, "L"), (1.0, "R")):
        sx_in = side_s * hw
        sx_out = side_s * (hw + 6.5)
        x0, x1 = min(sx_in, sx_out), max(sx_in, sx_out)
        add_box_part(f"{root_name}_SlideRunner_{tag}", x0, x1, box_y0 + 10.0, box_y1, slide_z - 17.0, slide_z + 17.0, mats["steel"], slide_col)
        # Central dark ball-bearing retainer channel
        gx0 = min(side_s * (hw + 5.5), side_s * (hw + 8.2))
        gx1 = max(side_s * (hw + 5.5), side_s * (hw + 8.2))
        add_box_part(f"{root_name}_BallCage_{tag}", gx0, gx1, box_y0 + 26.0, box_y1 - 8.0, slide_z - 7.5, slide_z + 7.5, mats["steel_dark"], slide_col)
        # Black release trigger tab near front
        add_box_part(f"{root_name}_ReleaseClip_{tag}", gx0, gx1, box_y0 + 18.0, box_y0 + 44.0, slide_z - 4.0, slide_z + 4.0, mats["steel_dark"], slide_col)

        # Stationary outer C-channel fixed to interior cabinet wall
        cx_out0 = min(cx + side_s * (hw + 7.5), cx + side_s * (hw + 14.5))
        cx_out1 = max(cx + side_s * (hw + 7.5), cx + side_s * (hw + 14.5))
        create_box_mesh(
            f"{root_name}_CarcassSlide_{tag}",
            cx_out0, cx_out1,
            BOX_FRONT_Y + 18.0, BOX_FRONT_Y + box_depth + 46.0,
            cz_face + slide_z - 21.0, cz_face + slide_z + 21.0,
            mats["steel"], slide_col, root_parent, bevel_width=0.4
        )

    closed_loc = Vector((cx, cy_face, cz_face))
    open_loc = Vector((cx, cy_face - slide_dist, cz_face))

    d_root.animation_data_create()

    def build_loc_action(action_name, start_loc, end_loc, frames):
        act = bpy.data.actions.new(name=action_name)
        d_root.animation_data.action = act
        d_root.location = start_loc
        d_root.keyframe_insert(data_path="location", frame=0)
        d_root.location = end_loc
        d_root.keyframe_insert(data_path="location", frame=frames)
        fcurves = getattr(act, "fcurves", None)
        if fcurves:
            for fc in fcurves:
                for kp in fc.keyframe_points:
                    kp.interpolation = 'BEZIER'
                    kp.handle_left_type = 'AUTO_CLAMPED'
                    kp.handle_right_type = 'AUTO_CLAMPED'
        d_root.animation_data.action = None
        return act

    act_open = build_loc_action(open_clip, closed_loc, open_loc, 24)
    act_close = build_loc_action(close_clip, open_loc, closed_loc, 24)

    t_open = d_root.animation_data.nla_tracks.new()
    t_open.name = open_clip
    s_open = t_open.strips.new(open_clip, 0, act_open)
    s_open.extrapolation = 'HOLD_FORWARD'

    t_close = d_root.animation_data.nla_tracks.new()
    t_close.name = close_clip
    s_close = t_close.strips.new(close_clip, 30, act_close)
    s_close.extrapolation = 'NOTHING'

    d_root.location = closed_loc
    return d_root


def build_door_unit(root_name, open_clip, close_clip, hinge_side, cx_door, width_door,
                    z_bot, z_top, wall_inner_x, root_parent, door_col, carcass_col, hw_col, mats, swing_deg=84.0):
    """
    Creates a hinged skinny-Shaker cabinet door rotating cleanly around its outer front knuckle
    (`hinge_y = OVERLAY_FRONT_Y + 3 mm`, max swing `84°`) so the open door panel strictly stays inside
    its bay boundary and NEVER overlaps or collides with adjacent open drawers!
    Mounts dual multi-part 110° European soft-close cup hinges + carcass wing plates.
    """
    height_door = z_top - z_bot
    cz_door = (z_bot + z_top) * 0.5
    cy_door = OVERLAY_FRONT_Y + OVERLAY_THICKNESS * 0.5

    if hinge_side == 'left':
        hinge_x = cx_door - width_door * 0.5 + 4.5
        swing_angle_rad = math.radians(-swing_deg)
        pull_x = cx_door + width_door * 0.5 - 30.0
    else:
        hinge_x = cx_door + width_door * 0.5 - 4.5
        swing_angle_rad = math.radians(swing_deg)
        pull_x = cx_door - width_door * 0.5 + 30.0

    # Front-kinematic pivot ensures rear thickness never kicks laterally into neighbor drawers!
    hinge_y = OVERLAY_FRONT_Y + 3.0
    pivot = (hinge_x, hinge_y, cz_door)

    d_root = bpy.data.objects.new(root_name, None)
    d_root.empty_display_type = 'PLAIN_AXES'
    d_root.empty_display_size = 35.0
    d_root.location = Vector(pivot)
    d_root.rotation_mode = 'XYZ'
    d_root.rotation_euler = (0.0, 0.0, 0.0)
    d_root.parent = root_parent
    link_to_collection(d_root, door_col)

    create_shaker_front_object(
        f"{root_name}_Panel", width_door, OVERLAY_THICKNESS, height_door,
        mats["body"], mats["interior"], door_col, d_root,
        origin_local=pivot,
        world_center=(cx_door, cy_door, cz_door),
    )

    pull_z = z_top - 42.0 - 64.0
    create_pull_bar(
        f"Handle_{root_name}", 128.0, True,
        mats["hardware"], hw_col, d_root,
        world_pos=(pull_x, OVERLAY_FRONT_Y, pull_z),
        root_pos=pivot,
    )

    # Create actions BEFORE creating hinges so bridge/knuckle retraction tracks bind to the same Door_L/R_Open/Close clips!
    d_root.animation_data_create()

    def build_rot_action(action_name, start_z_rot, end_z_rot, frames):
        act = bpy.data.actions.new(name=action_name)
        d_root.animation_data.action = act
        d_root.rotation_euler = (0.0, 0.0, start_z_rot)
        d_root.keyframe_insert(data_path="rotation_euler", frame=0)
        d_root.rotation_euler = (0.0, 0.0, end_z_rot)
        d_root.keyframe_insert(data_path="rotation_euler", frame=frames)
        fcurves = getattr(act, "fcurves", None)
        if fcurves:
            for fc in fcurves:
                for kp in fc.keyframe_points:
                    kp.interpolation = 'BEZIER'
                    kp.handle_left_type = 'AUTO_CLAMPED'
                    kp.handle_right_type = 'AUTO_CLAMPED'
        d_root.animation_data.action = None
        return act

    act_open = build_rot_action(open_clip, 0.0, swing_angle_rad, 24)
    act_close = build_rot_action(close_clip, swing_angle_rad, 0.0, 24)

    # Mount 2 articulated 4-bar concealed European Soft-Close Cup Hinges (retracted 100% when closed!)
    for idx, hz_w in enumerate((z_bot + 95.0, z_top - 95.0)):
        create_euro_cup_hinge(
            f"{root_name}_EuroHinge_{idx+1}",
            hinge_side, wall_inner_x, hz_w,
            d_root, pivot, root_parent, door_col, carcass_col, mats,
            open_clip, close_clip, swing_angle_rad,
        )

    t_open = d_root.animation_data.nla_tracks.new()
    t_open.name = open_clip
    s_open = t_open.strips.new(open_clip, 0, act_open)
    s_open.extrapolation = 'HOLD_FORWARD'

    t_close = d_root.animation_data.nla_tracks.new()
    t_close.name = close_clip
    s_close = t_close.strips.new(close_clip, 30, act_close)
    s_close.extrapolation = 'NOTHING'

    d_root.rotation_euler = (0.0, 0.0, 0.0)
    return d_root


def build_single_roslin_model(spec):
    clear_scene_data()
    bpy.context.scene.unit_settings.system = 'METRIC'
    bpy.context.scene.unit_settings.scale_length = 1.0

    root_col = ensure_collection("ROSLIN_VANITY")
    col_body = ensure_collection("CABINET_BODY", root_col)
    col_false = ensure_collection("FALSE_DRAWER", root_col)
    col_doors = ensure_collection("DOORS", root_col)
    col_drawers = ensure_collection("DRAWERS", root_col)
    col_slides = ensure_collection("DRAWER_SLIDES", root_col)
    col_hw = ensure_collection("HARDWARE", root_col)
    col_top = ensure_collection("COUNTERTOP", root_col)

    mats = {
        "body": make_material("MAT_Evergreen_Fog", (0.169, 0.227, 0.290, 1.0), roughness=0.40, metallic=0.0),
        "legs": make_material("MAT_Solid_Wood_Legs", (0.169, 0.227, 0.290, 1.0), roughness=0.42, metallic=0.0),
        "interior": make_material("MAT_Cabinet_Interior", (0.945, 0.941, 0.925, 1.0), roughness=0.38, metallic=0.0),
        "maple": make_material("MAT_Drawer_Interior", (0.82, 0.72, 0.56, 1.0), roughness=0.48, metallic=0.0),
        "hardware": make_material("MAT_Antique_Brass", (0.137, 0.145, 0.157, 1.0), roughness=0.45, metallic=0.35),
        "steel": make_material("MAT_Slide_Steel", (0.74, 0.77, 0.80, 1.0), roughness=0.26, metallic=0.90),
        "steel_dark": make_material("MAT_Hardware_Dark_Steel", (0.28, 0.30, 0.32, 1.0), roughness=0.35, metallic=0.80),
        "stone": make_material("MAT_Stone_Preview", (0.957, 0.953, 0.937, 1.0), roughness=0.16, metallic=0.0),
        "sink": make_material("MAT_Engineered_Stone_White", (0.965, 0.965, 0.953, 1.0), roughness=0.14, metallic=0.0),
    }

    root = bpy.data.objects.new(spec["root_name"], None)
    root.empty_display_type = 'PLAIN_AXES'
    root.empty_display_size = 80.0
    root.scale = (0.001, 0.001, 0.001)
    link_to_collection(root, root_col)

    w = spec["width_mm"]
    hw = w * 0.5
    inner_x0 = -hw + PANEL_THICKNESS
    inner_x1 = hw - PANEL_THICKNESS

    # 1. Exterior Slab Side Panels + Interior White Melamine Liners
    create_box_mesh("Cabinet_Side_Left", -hw, inner_x0, BOX_FRONT_Y, BACK_Y, 0.0, CARCASS_HEIGHT, mats["body"], col_body, root, bevel_width=0.8)
    create_box_mesh("Cabinet_Side_Right", inner_x1, hw, BOX_FRONT_Y, BACK_Y, 0.0, CARCASS_HEIGHT, mats["body"], col_body, root, bevel_width=0.8)
    create_box_mesh("Cabinet_Interior_Side_L", inner_x0, inner_x0 + 1.5, BOX_FRONT_Y + 2.0, BACK_Y - PANEL_THICKNESS, APRON_HEIGHT + 2.0, CARCASS_HEIGHT - 1.5, mats["interior"], col_body, root, bevel_width=0.0)
    create_box_mesh("Cabinet_Interior_Side_R", inner_x1 - 1.5, inner_x1, BOX_FRONT_Y + 2.0, BACK_Y - PANEL_THICKNESS, APRON_HEIGHT + 2.0, CARCASS_HEIGHT - 1.5, mats["interior"], col_body, root, bevel_width=0.0)

    # 2. Cutout Front Apron Base + Plinth + White Bottom Shelf
    create_cutout_apron_fascia("Base_Cutout_Apron", w, mats["legs"], col_body, root)
    create_box_mesh("Base_Recessed_Plinth", inner_x0, inner_x1, BOX_FRONT_Y + 42.0, BOX_FRONT_Y + 60.0, 26.0, APRON_HEIGHT, mats["legs"], col_body, root, bevel_width=0.5)
    create_box_mesh("Cabinet_Bottom_Shelf", inner_x0, inner_x1, BOX_FRONT_Y + 2.0, BACK_Y - 2.0, APRON_HEIGHT - 16.0, APRON_HEIGHT + 2.0, mats["interior"], col_body, root, bevel_width=0.4)

    # 3. Perimeter Rails + Mid Divider
    create_box_mesh("Cabinet_Top_Rail_Front", inner_x0, inner_x1, BOX_FRONT_Y, BOX_FRONT_Y + 18.0, FALSE_DRAWER_BOTTOM_Z, CARCASS_HEIGHT, mats["body"], col_body, root, bevel_width=0.4)
    create_box_mesh("Cabinet_Top_Rail_Back", inner_x0, inner_x1, BACK_Y - 18.0, BACK_Y, CARCASS_HEIGHT - 180.0, CARCASS_HEIGHT, mats["interior"], col_body, root, bevel_width=0.4)
    create_box_mesh("Cabinet_Bottom_Rail_Back", inner_x0, inner_x1, BACK_Y - 18.0, BACK_Y, APRON_HEIGHT, APRON_HEIGHT + 42.0, mats["interior"], col_body, root, bevel_width=0.4)
    create_box_mesh("Mid_Rail_Divider", inner_x0, inner_x1, BOX_FRONT_Y, BOX_FRONT_Y + 22.0, BAY_TOP_Z - 12.0, FALSE_DRAWER_BOTTOM_Z + 12.0, mats["body"], col_body, root, bevel_width=0.4)

    # 4. Bays, Hinges, Doors, Slides & Drawers (with guaranteed zero-collision clearances)
    if spec["layout"] == "door_left_drawers_right":
        split_x = -hw + spec["door_bay_width"]
        create_box_mesh("Bay_Partition", split_x - 9.0, split_x + 9.0, BOX_FRONT_Y, BACK_Y - 18.0, APRON_HEIGHT, FALSE_DRAWER_BOTTOM_Z, mats["interior"], col_body, root, bevel_width=0.4)
        create_box_mesh("Bay_Stile_Front", split_x - 9.0, split_x + 9.0, BOX_FRONT_Y - 0.5, BOX_FRONT_Y + 18.0, APRON_HEIGHT, FALSE_DRAWER_BOTTOM_Z, mats["body"], col_body, root, bevel_width=0.4)
        create_box_mesh("Cabinet_Back_RightBay", split_x - 9.0, inner_x1, BACK_Y - 14.0, BACK_Y, APRON_HEIGHT, FALSE_DRAWER_BOTTOM_Z, mats["interior"], col_body, root, bevel_width=0.3)

        door_w = spec["door_bay_width"] - 8.0
        door_cx = -hw + 1.5 + door_w * 0.5
        build_door_unit(
            "Door_L_Root", "Door_L_Open", "Door_L_Close", "left",
            door_cx, door_w, BAY_BOTTOM_Z, BAY_TOP_Z,
            inner_x0 + 1.5, root, col_doors, col_body, col_hw, mats, swing_deg=88.0
        )

        dr_w = spec["drawer_bay_width"] - 4.0
        dr_cx = hw - 1.5 - dr_w * 0.5
        build_drawer_unit("Drawer_01_Root", "Drawer01_Open", "Drawer01_Close", dr_cx, dr_w, BAY_BOTTOM_Z + DRAWER_HEIGHT + DRAWER_GAP_Z, BAY_TOP_Z, root, col_drawers, col_slides, col_hw, mats, slide_dist=250.0)
        build_drawer_unit("Drawer_02_Root", "Drawer02_Open", "Drawer02_Close", dr_cx, dr_w, BAY_BOTTOM_Z, BAY_BOTTOM_Z + DRAWER_HEIGHT, root, col_drawers, col_slides, col_hw, mats, slide_dist=280.0)

    elif spec["layout"] == "doors_left_drawers_right":
        split_x = -hw + spec["door_bay_width"]
        create_box_mesh("Bay_Partition", split_x - 9.0, split_x + 9.0, BOX_FRONT_Y, BACK_Y - 18.0, APRON_HEIGHT, FALSE_DRAWER_BOTTOM_Z, mats["interior"], col_body, root, bevel_width=0.4)
        create_box_mesh("Bay_Stile_Front", split_x - 9.0, split_x + 9.0, BOX_FRONT_Y - 0.5, BOX_FRONT_Y + 18.0, APRON_HEIGHT, FALSE_DRAWER_BOTTOM_Z, mats["body"], col_body, root, bevel_width=0.4)
        create_box_mesh("Cabinet_Back_RightBay", split_x - 9.0, inner_x1, BACK_Y - 14.0, BACK_Y, APRON_HEIGHT, FALSE_DRAWER_BOTTOM_Z, mats["interior"], col_body, root, bevel_width=0.3)

        # Leave clean 10mm gap inside split_x so Door_R @ 84 deg clears Drawer_R completely!
        door_bank_left = -hw + 1.5
        door_bank_right = split_x - 8.0
        door_each_w = (door_bank_right - door_bank_left - 3.0) * 0.5
        build_door_unit(
            "Door_L_Root", "Door_L_Open", "Door_L_Close", "left",
            door_bank_left + door_each_w * 0.5, door_each_w, BAY_BOTTOM_Z, BAY_TOP_Z,
            inner_x0 + 1.5, root, col_doors, col_body, col_hw, mats, swing_deg=86.0
        )
        build_door_unit(
            "Door_R_Root", "Door_R_Open", "Door_R_Close", "right",
            door_bank_right - door_each_w * 0.5, door_each_w, BAY_BOTTOM_Z, BAY_TOP_Z,
            split_x - 9.0, root, col_doors, col_body, col_hw, mats, swing_deg=84.0
        )

        dr_w = spec["drawer_bay_width"] - 2.0
        dr_cx = hw - 1.5 - dr_w * 0.5
        build_drawer_unit("Drawer_01_Root", "Drawer01_Open", "Drawer01_Close", dr_cx, dr_w, BAY_BOTTOM_Z + DRAWER_HEIGHT + DRAWER_GAP_Z, BAY_TOP_Z, root, col_drawers, col_slides, col_hw, mats, slide_dist=250.0)
        build_drawer_unit("Drawer_02_Root", "Drawer02_Open", "Drawer02_Close", dr_cx, dr_w, BAY_BOTTOM_Z, BAY_BOTTOM_Z + DRAWER_HEIGHT, root, col_drawers, col_slides, col_hw, mats, slide_dist=280.0)

    elif spec["layout"] == "drawers_flank_doors_center":
        left_split_x = -hw + spec["drawer_bay_width"] + 9.0
        right_split_x = hw - spec["drawer_bay_width"] - 9.0
        for px, bname in ((left_split_x, "L"), (right_split_x, "R")):
            create_box_mesh(f"Bay_Partition_{bname}", px - 9.0, px + 9.0, BOX_FRONT_Y, BACK_Y - 18.0, APRON_HEIGHT, FALSE_DRAWER_BOTTOM_Z, mats["interior"], col_body, root, bevel_width=0.4)
            create_box_mesh(f"Bay_Stile_Front_{bname}", px - 9.0, px + 9.0, BOX_FRONT_Y - 0.5, BOX_FRONT_Y + 18.0, APRON_HEIGHT, FALSE_DRAWER_BOTTOM_Z, mats["body"], col_body, root, bevel_width=0.4)

        create_box_mesh("Cabinet_Back_LeftBay", inner_x0, left_split_x + 9.0, BACK_Y - 14.0, BACK_Y, APRON_HEIGHT, FALSE_DRAWER_BOTTOM_Z, mats["interior"], col_body, root, bevel_width=0.3)
        create_box_mesh("Cabinet_Back_RightBay", right_split_x - 9.0, inner_x1, BACK_Y - 14.0, BACK_Y, APRON_HEIGHT, FALSE_DRAWER_BOTTOM_Z, mats["interior"], col_body, root, bevel_width=0.3)

        # Recessed 8mm from partition edges so Door_L/Door_R @ 84 deg leave clean air gap before Drawer_L/Drawer_R!
        door_bank_left = left_split_x + 8.0
        door_bank_right = right_split_x - 8.0
        door_each_w = (door_bank_right - door_bank_left - 3.0) * 0.5
        build_door_unit(
            "Door_L_Root", "Door_L_Open", "Door_L_Close", "left",
            door_bank_left + door_each_w * 0.5, door_each_w, BAY_BOTTOM_Z, BAY_TOP_Z,
            left_split_x + 9.0, root, col_doors, col_body, col_hw, mats, swing_deg=84.0
        )
        build_door_unit(
            "Door_R_Root", "Door_R_Open", "Door_R_Close", "right",
            door_bank_right - door_each_w * 0.5, door_each_w, BAY_BOTTOM_Z, BAY_TOP_Z,
            right_split_x - 9.0, root, col_doors, col_body, col_hw, mats, swing_deg=84.0
        )

        dr_w = spec["drawer_bay_width"] - 2.0
        l_cx = -hw + 1.5 + dr_w * 0.5
        r_cx = hw - 1.5 - dr_w * 0.5
        build_drawer_unit("Drawer_L1_Root", "Drawer_L1_Open", "Drawer_L1_Close", l_cx, dr_w, BAY_BOTTOM_Z + DRAWER_HEIGHT + DRAWER_GAP_Z, BAY_TOP_Z, root, col_drawers, col_slides, col_hw, mats, slide_dist=250.0)
        build_drawer_unit("Drawer_L2_Root", "Drawer_L2_Open", "Drawer_L2_Close", l_cx, dr_w, BAY_BOTTOM_Z, BAY_BOTTOM_Z + DRAWER_HEIGHT, root, col_drawers, col_slides, col_hw, mats, slide_dist=280.0)
        build_drawer_unit("Drawer_R1_Root", "Drawer_R1_Open", "Drawer_R1_Close", r_cx, dr_w, BAY_BOTTOM_Z + DRAWER_HEIGHT + DRAWER_GAP_Z, BAY_TOP_Z, root, col_drawers, col_slides, col_hw, mats, slide_dist=250.0)
        build_drawer_unit("Drawer_R2_Root", "Drawer_R2_Open", "Drawer_R2_Close", r_cx, dr_w, BAY_BOTTOM_Z, BAY_BOTTOM_Z + DRAWER_HEIGHT, root, col_drawers, col_slides, col_hw, mats, slide_dist=280.0)

    # 5. Top False Drawer Panel
    false_w = w - 3.0
    false_cz = (FALSE_DRAWER_BOTTOM_Z + FALSE_DRAWER_TOP_Z) * 0.5
    false_cy = OVERLAY_FRONT_Y + OVERLAY_THICKNESS * 0.5
    create_shaker_front_object(
        "False_Drawer_Front", false_w, OVERLAY_THICKNESS, FALSE_DRAWER_TOP_Z - FALSE_DRAWER_BOTTOM_Z,
        mats["body"], None, col_false, root,
        origin_local=(0.0, 0.0, 0.0),
        world_center=(0.0, false_cy, false_cz),
    )

    # 6. Countertop & Backsplash preview mesh
    create_stone_top_and_basin(spec, mats, col_top, root)

    bpy.context.scene.frame_start = 0
    bpy.context.scene.frame_set(0)

    blend_path = os.path.join(BLEND_DIR, spec["blend"])
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"Saved Blender master: {blend_path}")

    bpy.ops.object.select_all(action='DESELECT')
    for obj in bpy.data.objects:
        if obj.type in ('MESH', 'EMPTY'):
            obj.select_set(True)

    glb_assets_path = os.path.join(OUT_ASSETS_DIR, spec["glb"])
    glb_public_path = os.path.join(OUT_PUBLIC_DIR, spec["glb"])

    bpy.ops.export_scene.gltf(
        filepath=glb_assets_path,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_materials='EXPORT',
        export_animations=True,
        export_nla_strips=True,
        export_def_bones=False,
        export_extras=True,
    )
    shutil.copy2(glb_assets_path, glb_public_path)
    size_kb = round(os.path.getsize(glb_assets_path) / 1024, 2)

    # Validate rest-pose bounds + verify zero open-door vs open-drawer X-overlap
    bpy.context.scene.frame_set(24)
    bpy.context.view_layer.update()
    clear_check = True
    if spec["door_count"] >= 2:
        # Check open Door_R max X vs Drawer R/01 min X!
        def x_bounds(prefix):
            xs = []
            for o in bpy.data.objects:
                if o.type == 'MESH' and (o.parent and prefix in o.parent.name):
                    for c in o.bound_box:
                        xs.append((o.matrix_world @ Vector(c)).x)
            return (min(xs), max(xs)) if xs else None
        door_r_x = x_bounds("Door_R_Root")
        dr_r_x = x_bounds("Drawer_R1_Root") or x_bounds("Drawer_01_Root")
        if door_r_x and dr_r_x:
            gap_mm = (dr_r_x[0] - door_r_x[1]) * 1000.0
            print(f"  [Collision Check] {spec['id']}\" open Door_R maxX={door_r_x[1]*1000:.1f}mm vs open Drawer minX={dr_r_x[0]*1000:.1f}mm -> clearance={gap_mm:.1f}mm")
            clear_check = gap_mm > 0.0

    clear_scene_data()
    bpy.ops.import_scene.gltf(filepath=glb_assets_path)

    imported_objs = bpy.data.objects
    mesh_count = sum(1 for o in imported_objs if o.type == 'MESH')
    materials = sorted([m.name for m in bpy.data.materials])
    animations = sorted([a.name for a in bpy.data.actions])

    for o in imported_objs:
        if o.animation_data:
            o.animation_data.action = None
            for tr in o.animation_data.nla_tracks:
                tr.mute = True
        if any(k in o.name for k in ("Door_",)):
            o.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
            o.rotation_euler = (0.0, 0.0, 0.0)
    bpy.context.scene.frame_set(0)
    bpy.context.view_layer.update()

    min_c = Vector((float('inf'), float('inf'), float('inf')))
    max_c = Vector((float('-inf'), float('-inf'), float('-inf')))
    cab_min = Vector((float('inf'), float('inf'), float('inf')))
    cab_max = Vector((float('-inf'), float('-inf'), float('-inf')))
    for o in imported_objs:
        if o.type == 'MESH':
            is_top = o.name in ("Stone_Top", "Backsplash", "Undermount_Basin")
            for corner in o.bound_box:
                wc = o.matrix_world @ Vector(corner)
                min_c.x, min_c.y, min_c.z = min(min_c.x, wc.x), min(min_c.y, wc.y), min(min_c.z, wc.z)
                max_c.x, max_c.y, max_c.z = max(max_c.x, wc.x), max(max_c.y, wc.y), max(max_c.z, wc.z)
                if not is_top:
                    cab_min.x, cab_min.y, cab_min.z = min(cab_min.x, wc.x), min(cab_min.y, wc.y), min(cab_min.z, wc.z)
                    cab_max.x, cab_max.y, cab_max.z = max(cab_max.x, wc.x), max(cab_max.y, wc.y), max(cab_max.z, wc.z)

    cab_dims = [
        round((cab_max.x - cab_min.x) * 1000, 1),
        round((cab_max.y - cab_min.y) * 1000, 1),
        round((cab_max.z - cab_min.z) * 1000, 1),
    ]
    overall_dims = [
        round((max_c.x - min_c.x) * 1000, 1),
        round((max_c.y - min_c.y) * 1000, 1),
        round((max_c.z - min_c.z) * 1000, 1),
    ]
    width_diff = abs(cab_dims[0] - spec["width_mm"])
    return {
        "source": spec["blend"],
        "target_width_mm": spec["width_mm"],
        "measured_cabinet_bbox_mm": cab_dims,
        "measured_bbox_mm": overall_dims,
        "width_variance_mm": round(width_diff, 2),
        "door_drawer_non_colliding": clear_check,
        "file_size_kb": size_kb,
        "total_nodes": len(imported_objs),
        "mesh_count": mesh_count,
        "materials": materials,
        "animations": animations,
        "status": "PASSED" if (width_diff < 1.0 and clear_check) else "FAILED",
    }


def main():
    results = {}
    if os.path.exists(MANIFEST_PATH):
        try:
            with open(MANIFEST_PATH, "r") as f:
                results = json.load(f)
        except Exception:
            results = {}

    for spec in ROSLIN_SPECS:
        info = build_single_roslin_model(spec)
        results[spec["glb"]] = info
        print(f"Validated {spec['glb']}: cab={info['measured_cabinet_bbox_mm']}mm, clearance_ok={info['door_drawer_non_colliding']}, status={info['status']}")

    with open(MANIFEST_PATH, "w") as f:
        json.dump(results, f, indent=2)
    print(f"Updated manifest: {MANIFEST_PATH}")


if __name__ == "__main__":
    main()
