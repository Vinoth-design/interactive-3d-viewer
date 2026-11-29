"""
Generates a high-detail sculpted Bathroom Wall Towel Ring + Multi-Fold Draped Terry/Waffle
Hand Towel GLB (`roslin_towel_ring.glb`) textured with Poly Haven `terry_cloth` 1K PBR maps.
"""

import bpy
import bmesh
import math
import os

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEX_DIR = os.path.join(BASE_DIR, "everdale-configurator", "public", "textures", "polyhaven", "terry_cloth")
OUT_DIR = os.path.join(BASE_DIR, "everdale-configurator", "public", "models", "props", "roslin")
OUT_GLB = os.path.join(OUT_DIR, "roslin_towel_ring.glb")
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)


def load_tex(fname, colorspace="sRGB"):
    p = os.path.join(TEX_DIR, fname)
    if not os.path.exists(p):
        return None
    img = bpy.data.images.load(p)
    img.colorspace_settings.name = colorspace
    return img


def build():
    clear_scene()
    bpy.context.scene.unit_settings.system = 'METRIC'
    bpy.context.scene.unit_settings.scale_length = 1.0

    col = bpy.context.scene.collection

    # Materials
    mat_metal = bpy.data.materials.new("MAT_Towel_Ring_Metal")
    mat_metal.use_nodes = True
    bsdf_m = mat_metal.node_tree.nodes.get("Principled BSDF")
    if bsdf_m:
        bsdf_m.inputs["Base Color"].default_value = (0.04, 0.042, 0.045, 1.0)
        bsdf_m.inputs["Metallic"].default_value = 0.45
        bsdf_m.inputs["Roughness"].default_value = 0.36

    mat_towel = bpy.data.materials.new("MAT_Towel_Fabric")
    mat_towel.use_nodes = True
    nodes = mat_towel.node_tree.nodes
    links = mat_towel.node_tree.links
    bsdf_t = nodes.get("Principled BSDF")
    bsdf_t.inputs["Base Color"].default_value = (0.94, 0.93, 0.90, 1.0)
    bsdf_t.inputs["Roughness"].default_value = 0.90
    bsdf_t.inputs["Metallic"].default_value = 0.0
    if "Sheen Weight" in bsdf_t.inputs:
        bsdf_t.inputs["Sheen Weight"].default_value = 0.85

    img_diff = load_tex("terry_cloth_diff_1k.jpg", "sRGB")
    img_nor = load_tex("terry_cloth_nor_gl_1k.jpg", "Non-Color")
    img_rough = load_tex("terry_cloth_rough_1k.jpg", "Non-Color")
    if img_diff:
        nt = nodes.new("ShaderNodeTexImage")
        nt.image = img_diff
        # Blend soft cream tint so dyed dark pixels aren't dark brown
        mix = nodes.new("ShaderNodeMix")
        mix.data_type = 'RGBA'
        mix.blend_type = 'SCREEN'
        mix.inputs[0].default_value = 0.72
        mix.inputs[7].default_value = (0.95, 0.94, 0.91, 1.0)
        links.new(nt.outputs["Color"], mix.inputs[6])
        links.new(mix.outputs[2], bsdf_t.inputs["Base Color"])
    if img_rough:
        nr = nodes.new("ShaderNodeTexImage")
        nr.image = img_rough
        links.new(nr.outputs["Color"], bsdf_t.inputs["Roughness"])
    if img_nor:
        nn = nodes.new("ShaderNodeTexImage")
        nn.image = img_nor
        nm = nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = 0.95
        links.new(nn.outputs["Color"], nm.inputs["Color"])
        links.new(nm.outputs["Normal"], bsdf_t.inputs["Normal"])

    # Origin at back wall mounting center (Y_three = 0, Z_three = 0 back wall)
    # In Blender Z-up: +Z up, -Y is out into room? Match standard glTF: rotate or model directly so Z-up maps to Y-up.
    # Remember Blender glTF exporter maps Blender (X, Z, -Y) -> (X, Y, Z)! So build facing -Y (front in Blender = +Z in Three.js).

    # 1. Machined Wall Escutcheon Plate + Chamfered Mounting Collar + Pivot Post
    bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=0.029, depth=0.012, location=(0, -0.006, 0), rotation=(math.pi / 2, 0, 0))
    esc = bpy.context.active_object
    esc.name = "Towel_Ring_Escutcheon"
    bev = esc.modifiers.new("Bevel", 'BEVEL')
    bev.width = 0.002
    bev.segments = 3
    bpy.ops.object.modifier_apply(modifier="Bevel")
    esc.data.materials.append(mat_metal)

    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.011, depth=0.026, location=(0, -0.022, 0), rotation=(math.pi / 2, 0, 0))
    stem = bpy.context.active_object
    stem.name = "Towel_Ring_Stem"
    stem.data.materials.append(mat_metal)

    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.0085, depth=0.022, location=(0, -0.032, 0), rotation=(0, math.pi / 2, 0))
    knuckle = bpy.context.active_object
    knuckle.name = "Towel_Ring_Knuckle"
    knuckle.data.materials.append(mat_metal)

    # 2. Architectural Beveled Towel Ring (swings slightly forward -Y so towel hangs clear of wall!)
    ring_curve = bpy.data.curves.new("TowelRingCurve", 'CURVE')
    ring_curve.dimensions = '3D'
    spline = ring_curve.splines.new('NURBS')
    pts = 24
    ring_r = 0.082
    spline.points.add(pts - 1)
    for i in range(pts):
        ang = (i / pts) * 2.0 * math.pi
        x = ring_r * math.sin(ang)
        z = -0.082 + ring_r * math.cos(ang)
        spline.points[i].co = (x, -0.032, z, 1.0)
    spline.use_cyclic_u = True
    ring_curve.bevel_depth = 0.0055
    ring_curve.bevel_resolution = 5
    ring_obj = bpy.data.objects.new("Towel_Ring_Bar", ring_curve)
    col.objects.link(ring_obj)
    bpy.context.view_layer.objects.active = ring_obj
    ring_obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    ring_obj = bpy.context.active_object
    ring_obj.data.materials.append(mat_metal)

    # 3. High-Detail Sculpted Draped Terry Cotton Hand Towel (Multi-pleated loop around bottom of ring!)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    # Parameterize towel path s in [0, 1]:
    # s = 0.0..0.42: rear panel hanging straight down from ring bottom
    # s = 0.42..0.58: smooth curved wrap OVER the bottom of the metal ring (z ≈ -0.164, y ≈ -0.032)
    # s = 0.58..1.00: front draped panel slightly longer, with soft tapered pleats
    n_u = 28   # across towel width
    n_v = 56   # along length (back hem -> ring wrap -> front hem)
    half_w_hem = 0.072
    half_w_ring = 0.056  # slightly gathered where fabric pinches through the ring!

    grid = []
    for iv in range(n_v):
        v = iv / (n_v - 1)
        # Compute spine (y, z, local half-width) along draped towel profile
        if v < 0.40:
            t = v / 0.40  # 0 (bottom back hem) -> 1 (entering ring rear)
            z = -0.39 + t * 0.226
            y = -0.022 - t * 0.004 - 0.003 * math.sin(t * math.pi)
            hw = half_w_hem * (1.0 - t) + half_w_ring * t
            nx_amp = 0.0025 + 0.0015 * (1.0 - t)
        elif v <= 0.56:
            t = (v - 0.40) / 0.16  # 0..1 wrapping smoothly over the ring cross-section!
            ang = math.pi * (1.0 - t)  # pi (rear) -> 0 (front) over top of bottom arc
            wrap_r = 0.0115
            y = -0.032 + wrap_r * (-math.cos(ang))
            z = -0.164 + wrap_r * math.sin(ang)
            hw = half_w_ring
            nx_amp = 0.0022
        else:
            t = (v - 0.56) / 0.44  # 0 (leaving ring front) -> 1 (front bottom hem)
            z = -0.164 - t * 0.258
            y = -0.0435 - 0.004 * math.sin(t * math.pi * 0.85) + t * 0.003
            hw = half_w_ring * (1.0 - t) + half_w_hem * 1.05 * t
            nx_amp = 0.003 + 0.0045 * t

        row = []
        for iu in range(n_u):
            u = iu / (n_u - 1)
            s = (u * 2.0 - 1.0)  # -1..+1 across towel width
            # Soft pleated drapery waves along width (pinched gently in center!)
            pleat = math.sin(u * math.pi * 5.0) * nx_amp + 0.002 * math.cos(u * math.pi * 3.0)
            # Slight center arch along ring pinch so towel drapes like real cotton fabric
            arch_z = 0.004 * (1.0 - abs(s)) if (0.35 <= v <= 0.62) else 0.0
            x = s * hw * (1.0 + 0.03 * math.cos(u * math.pi))
            vert = bm.verts.new((x, y + pleat, z + arch_z))
            row.append((vert, u, v))
        grid.append(row)

    for iv in range(n_v - 1):
        for iu in range(n_u - 1):
            v00, u00, w00 = grid[iv][iu]
            v10, u10, w10 = grid[iv][iu + 1]
            v11, u11, w11 = grid[iv + 1][iu + 1]
            v01, u01, w01 = grid[iv + 1][iu]
            f = bm.faces.new((v00, v10, v11, v01))
            f.smooth = True
            uvs = ((u00 * 2.2, w00 * 4.5), (u10 * 2.2, w10 * 4.5), (u11 * 2.2, w11 * 4.5), (u01 * 2.2, w01 * 4.5))
            for loop, uv in zip(f.loops, uvs):
                loop[uv_layer].uv = uv

    towel_mesh = bpy.data.meshes.new("Towel_Draped_Mesh")
    bm.to_mesh(towel_mesh)
    bm.free()

    towel_obj = bpy.data.objects.new("Towel_Draped", towel_mesh)
    towel_obj.data.materials.append(mat_towel)
    col.objects.link(towel_obj)

    # Give towel realistic plush terrycloth thickness (~5mm) + Subsurf smoothing
    solid = towel_obj.modifiers.new("Solidify", 'SOLIDIFY')
    solid.thickness = 0.0048
    solid.offset = 0.0
    bpy.context.view_layer.objects.active = towel_obj
    towel_obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier="Solidify")

    sub = towel_obj.modifiers.new("Subsurf", 'SUBSURF')
    sub.levels = 1
    sub.render_levels = 1
    bpy.ops.object.modifier_apply(modifier="Subsurf")

    # Select all and export GLB
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_materials='EXPORT',
    )
    print(f"Exported high-detail towel ring & draped terry towel GLB: {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


if __name__ == "__main__":
    build()
