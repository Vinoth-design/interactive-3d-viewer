"""
Everdale Showroom Environment Builder (Option A)
----------------------------------------------
Procedural, deterministic Blender 5.3+ Python script that constructs an enclosed
360-degree architectural bathroom showroom (5.20m W x 4.60m D x 3.00m H) with
packed PBR textures (Albedo, Roughness, Tangent Normal, Micro-AO + Cycles-baked
architectural vertex AO), architectural lighting cues, exterior courtyard garden,
frameless glass walk-in shower, heated towel rail with linen towels, sculptural
ceramic planter with indoor tree, spa bench, and woven textured rug.

Exact glTF (+Y up, 1.0 unit = 1.0 meter) alignment:
- Floor top surface: Y = 0.000 m
- Vanity back wall face: Z = -0.244 m
- Center X: 0.000 m
- Vanity clear zone: X in [-1.40, +1.40], Z in [-0.244, +1.00] completely clear
  for 24" to 61" vanities, mirrors, sconces, and countertop/floor props.

Usage (headless):
    blender-launcher -b --python Everdale_Vanity/08_Showroom_Environment/build_showroom.py
"""

import json
import math
import os
import struct
import sys
import time
import bmesh
import bpy
import mathutils
import numpy as np


# ---------------------------------------------------------------------------
# Paths & Constants
# ---------------------------------------------------------------------------
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
BLEND_OUT = os.path.join(SCRIPT_DIR, "Showroom_Bathroom_Modern.blend")
GLB_OUT = os.path.join(
    REPO_ROOT, "everdale-configurator", "public", "models", "Showroom_Bathroom_Modern.glb"
)
LOG_OUT = os.path.join(SCRIPT_DIR, "build_showroom.log")

# Interior dimensions in glTF 1-meter coordinates (+Y up, +Z toward viewer)
ROOM_X_MIN = -2.60
ROOM_X_MAX = 2.60   # 5.20 m wide
ROOM_Z_MIN = -0.244 # Vanity back wall face
ROOM_Z_MAX = 4.356  # 4.60 m deep
ROOM_Y_MIN = 0.000  # Floor top surface
ROOM_Y_MAX = 3.000  # Main ceiling bottom surface
WALL_THICK = 0.180

# Walkable VR floor bounds (clear of walls, vanity footprint, shower, bench, planter)
WALKABLE_BOUNDS = {
    "minX": -2.35,
    "maxX": 2.35,
    "minZ": 0.62,
    "maxZ": 3.72,
    "exclusions": [
        {"name": "Shower_Enclosure", "minX": 1.48, "maxX": 2.60, "minZ": -0.244, "maxZ": 1.26},
        {"name": "Planter_Zone", "minX": 1.98, "maxX": 2.60, "minZ": 1.72, "maxZ": 2.38},
        {"name": "Spa_Bench_Zone", "minX": -2.48, "maxX": -1.25, "minZ": 3.65, "maxZ": 4.356},
    ],
}


# ---------------------------------------------------------------------------
# Coordinate Helpers (glTF +Y up <-> Blender +Z up)
# ---------------------------------------------------------------------------
def g2b(x, y, z):
    """Convert glTF (X right, Y up, Z toward camera) to Blender (X, -Z, Y)."""
    return mathutils.Vector((x, -z, y))


def g2b_box_center_and_dims(min_x, max_x, min_y, max_y, min_z, max_z):
    """Return (blender_center_vec, blender_dims_tuple) for an axis-aligned glTF box."""
    cx = 0.5 * (min_x + max_x)
    cy = 0.5 * (min_y + max_y)
    cz = 0.5 * (min_z + max_z)
    dx = max_x - min_x
    dy = max_y - min_y
    dz = max_z - min_z
    return g2b(cx, cy, cz), (dx, dz, dy)


# ---------------------------------------------------------------------------
# Vectorized Procedural PBR Texture Synthesis (NumPy)
# ---------------------------------------------------------------------------
def _tileable_fbm(size, octaves=4, base_freq=4, seed=42):
    """Generate a seamless tileable [0, 1] 2D fractional Brownian motion array."""
    rng = np.random.default_rng(seed)
    acc = np.zeros((size, size), dtype=np.float32)
    amp = 1.0
    norm = 0.0
    lin = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)

    for o in range(octaves):
        freq = max(2, int(base_freq * (2 ** o)))
        grid = rng.random((freq, freq), dtype=np.float32)
        u = (lin * freq) % freq
        v = (lin * freq) % freq
        i0 = np.floor(u).astype(np.int32)
        j0 = np.floor(v).astype(np.int32)
        i1 = (i0 + 1) % freq
        j1 = (j0 + 1) % freq
        fx = u - i0
        fy = v - j0
        # Quintic smoothstep
        sx = fx * fx * fx * (fx * (fx * 6.0 - 15.0) + 10.0)
        sy = fy * fy * fy * (fy * (fy * 6.0 - 15.0) + 10.0)

        g00 = grid[np.ix_(j0, i0)]
        g10 = grid[np.ix_(j0, i1)]
        g01 = grid[np.ix_(j1, i0)]
        g11 = grid[np.ix_(j1, i1)]

        nx0 = g00 * (1.0 - sx[None, :]) + g10 * sx[None, :]
        nx1 = g01 * (1.0 - sx[None, :]) + g11 * sx[None, :]
        val = nx0 * (1.0 - sy[:, None]) + nx1 * sy[:, None]

        acc += val * amp
        norm += amp
        amp *= 0.5

    return np.clip(acc / norm, 0.0, 1.0)


def _height_to_normal(height, strength=1.5):
    """Convert seamless [0, 1] heightmap (H, W) into tangent-space RGB [0, 1] normal map."""
    dx = np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)
    dy = np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)
    nx = -dx * strength
    ny = -dy * strength
    nz = np.ones_like(height)
    length = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-8
    rgb = np.stack([
        0.5 + 0.5 * (nx / length),
        0.5 + 0.5 * (ny / length),
        0.5 + 0.5 * (nz / length),
    ], axis=-1)
    return np.clip(rgb, 0.0, 1.0).astype(np.float32)


def _srgb_to_linear(c):
    """Convert sRGB scalar/array [0,1] to linear for Blender image pixel buffers."""
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def _create_packed_image(name, rgb_or_gray, is_color=False, jpeg_quality=False):
    """Create a Blender Image from (H, W) or (H, W, 3) float32 [0,1] array and pack it."""
    h, w = rgb_or_gray.shape[:2]
    if rgb_or_gray.ndim == 2:
        rgb = np.stack([rgb_or_gray, rgb_or_gray, rgb_or_gray], axis=-1)
    else:
        rgb = rgb_or_gray

    # Blender images store origin at bottom-left; flip Y for consistency
    rgb_flipped = np.flipud(rgb)
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(rgb_flipped, 0.0, 1.0)

    img = bpy.data.images.new(name=name, width=w, height=h, alpha=False)
    img.colorspace_settings.name = "sRGB" if is_color else "Non-Color"
    # Note: Blender expects linear values in pixels even for sRGB images when setting via foreach_set,
    # OR let's keep sRGB images in linear space before storing so sRGB transform matches intended hex!
    if is_color:
        rgba[:, :, :3] = _srgb_to_linear(rgba[:, :, :3])
    img.pixels.foreach_set(rgba.ravel())

    if jpeg_quality:
        # Write temporary JPEG and reload/pack so glTF AUTO exports compact JPEG for albedos
        tmp_jpg = os.path.join(SCRIPT_DIR, f"_tmp_{name}.jpg")
        img.filepath_raw = tmp_jpg
        img.file_format = "JPEG"
        bpy.context.scene.render.image_settings.file_format = "JPEG"
        bpy.context.scene.render.image_settings.quality = 88
        img.save_render(tmp_jpg) if False else img.save()
        img.pack()
        if os.path.exists(tmp_jpg):
            os.remove(tmp_jpg)
    else:
        img.pack()
    return img


def synth_travertine_floor(size=768):
    """Honed warm ivory-sandstone travertine 2x2 tile grid (0.80m tiles)."""
    fbm1 = _tileable_fbm(size, octaves=5, base_freq=4, seed=101)
    # Horizontal linear travertine mineral bedding & subtle pores
    fbm_horiz = _tileable_fbm(size, octaves=4, base_freq=6, seed=202)
    yy, xx = np.meshgrid(
        np.linspace(0, 1, size, endpoint=False),
        np.linspace(0, 1, size, endpoint=False),
        indexing="ij",
    )
    vein = 0.5 + 0.5 * np.sin((yy * 3.0 + fbm_horiz * 0.45 + fbm1 * 0.25) * 2.0 * math.pi)
    pores = np.clip((fbm1 - 0.62) * 3.5, 0.0, 1.0) * 0.14

    # 2x2 tile grid per UV repeat (each repeat = 1.60m -> 0.80m x 0.80m tiles)
    tx = (xx * 2.0) % 1.0
    ty = (yy * 2.0) % 1.0
    tile_id = np.floor(xx * 2.0) * 2.0 + np.floor(yy * 2.0)
    tile_tint = (np.sin(tile_id * 1.7 + 0.5) * 0.025).astype(np.float32)

    grout_w = 0.0085
    edge_x = np.minimum(tx, 1.0 - tx)
    edge_y = np.minimum(ty, 1.0 - ty)
    edge = np.minimum(edge_x, edge_y)
    grout_mask = np.clip(1.0 - edge / grout_w, 0.0, 1.0) ** 1.5
    bevel_mask = np.clip(1.0 - edge / (grout_w * 2.2), 0.0, 1.0)

    # Warm honed travertine palette (#DDD4C6 -> #EFE9DF)
    base_r = 0.87 + 0.06 * vein - 0.05 * fbm1 - pores * 0.6 + tile_tint
    base_g = 0.83 + 0.05 * vein - 0.05 * fbm1 - pores * 0.65 + tile_tint
    base_b = 0.76 + 0.04 * vein - 0.05 * fbm1 - pores * 0.7 + tile_tint

    grout_col = np.array([0.62, 0.59, 0.54], dtype=np.float32)
    alb = np.stack([base_r, base_g, base_b], axis=-1)
    alb = alb * (1.0 - grout_mask[:, :, None]) + grout_col[None, None, :] * grout_mask[:, :, None]

    # Roughness: honed stone (0.33 - 0.48), pores (0.65), grout (0.82)
    rough = 0.34 + 0.14 * fbm1 + pores * 1.4
    rough = rough * (1.0 - grout_mask) + 0.82 * grout_mask

    # Height & Normal + micro-AO
    height = 0.92 - 0.08 * pores - 0.05 * fbm1 - 0.35 * bevel_mask - 0.45 * grout_mask
    normal = _height_to_normal(height, strength=2.2)
    ao = np.clip(1.0 - 0.28 * grout_mask - 0.14 * pores, 0.65, 1.0)
    return alb, rough, normal, ao


def synth_porcelain_tile(size=768):
    """Large-format architectural warm grey-taupe porcelain wall tiles (staggered 2x3 grid)."""
    fbm = _tileable_fbm(size, octaves=5, base_freq=5, seed=303)
    fbm2 = _tileable_fbm(size, octaves=3, base_freq=2, seed=404)
    yy, xx = np.meshgrid(
        np.linspace(0, 1, size, endpoint=False),
        np.linspace(0, 1, size, endpoint=False),
        indexing="ij",
    )
    row = np.floor(yy * 3.0)
    xx_stagger = (xx * 2.0 + (row % 2) * 0.5) % 1.0
    yy_tile = (yy * 3.0) % 1.0
    tile_id = row * 4.0 + np.floor((xx * 2.0 + (row % 2) * 0.5) % 2.0)
    tile_var = (np.cos(tile_id * 2.1) * 0.018).astype(np.float32)

    edge_x = np.minimum(xx_stagger, 1.0 - xx_stagger)
    edge_y = np.minimum(yy_tile, 1.0 - yy_tile)
    edge = np.minimum(edge_x, edge_y)
    grout_mask = np.clip(1.0 - edge / 0.007, 0.0, 1.0) ** 1.4
    bevel_mask = np.clip(1.0 - edge / 0.016, 0.0, 1.0)

    vein = 0.5 + 0.5 * np.sin((xx * 2.0 + yy * 1.0 + fbm * 0.5) * 2.0 * math.pi)
    base_r = 0.72 + 0.05 * fbm2 + 0.03 * vein + tile_var
    base_g = 0.70 + 0.05 * fbm2 + 0.03 * vein + tile_var
    base_b = 0.66 + 0.04 * fbm2 + 0.025 * vein + tile_var

    alb = np.stack([base_r, base_g, base_b], axis=-1)
    grout = np.array([0.55, 0.53, 0.50], dtype=np.float32)
    alb = alb * (1.0 - grout_mask[:, :, None]) + grout[None, None, :] * grout_mask[:, :, None]

    rough = (0.36 + 0.10 * fbm) * (1.0 - grout_mask) + 0.82 * grout_mask
    height = 0.94 - 0.04 * fbm - 0.30 * bevel_mask - 0.40 * grout_mask
    normal = _height_to_normal(height, strength=2.0)
    ao = np.clip(1.0 - 0.25 * grout_mask, 0.70, 1.0)
    return alb, rough, normal, ao


def synth_limewash_plaster(size=512):
    """Warm alabaster-greige architectural limewash / microcement plaster."""
    fbm_broad = _tileable_fbm(size, octaves=4, base_freq=3, seed=505)
    fbm_fine = _tileable_fbm(size, octaves=5, base_freq=10, seed=606)
    cloud = 0.65 * fbm_broad + 0.35 * fbm_fine

    # Soft alabaster-greige (#EAE5DC)
    r = 0.87 + 0.06 * (cloud - 0.5)
    g = 0.85 + 0.055 * (cloud - 0.5)
    b = 0.81 + 0.05 * (cloud - 0.5)
    alb = np.stack([r, g, b], axis=-1)

    rough = 0.78 + 0.14 * (fbm_fine - 0.5)
    height = 0.5 + 0.35 * fbm_broad + 0.25 * fbm_fine
    normal = _height_to_normal(height, strength=0.9)
    ao = np.clip(0.92 + 0.08 * cloud, 0.84, 1.0)
    return alb, rough, normal, ao


def synth_courtyard_concrete(size=512):
    """Architectural board-formed warm concrete."""
    fbm = _tileable_fbm(size, octaves=5, base_freq=6, seed=707)
    yy, _ = np.meshgrid(
        np.linspace(0, 1, size, endpoint=False),
        np.linspace(0, 1, size, endpoint=False),
        indexing="ij",
    )
    plank_y = (yy * 6.0) % 1.0
    seam = np.clip(1.0 - np.minimum(plank_y, 1.0 - plank_y) / 0.02, 0.0, 1.0)
    r = 0.62 + 0.07 * (fbm - 0.5) - 0.06 * seam
    g = 0.60 + 0.07 * (fbm - 0.5) - 0.06 * seam
    b = 0.57 + 0.06 * (fbm - 0.5) - 0.06 * seam
    alb = np.stack([r, g, b], axis=-1)
    rough = 0.76 + 0.14 * fbm
    height = 0.85 - 0.18 * fbm - 0.35 * seam
    normal = _height_to_normal(height, strength=1.5)
    ao = np.clip(1.0 - 0.22 * seam - 0.08 * fbm, 0.72, 1.0)
    return alb, rough, normal, ao


def synth_white_oak(size=512):
    """Natural European white oak timber grain."""
    fbm = _tileable_fbm(size, octaves=4, base_freq=4, seed=808)
    yy, xx = np.meshgrid(
        np.linspace(0, 1, size, endpoint=False),
        np.linspace(0, 1, size, endpoint=False),
        indexing="ij",
    )
    grain = 0.5 + 0.5 * np.sin((xx * 18.0 + fbm * 2.8) * 2.0 * math.pi)
    fine = _tileable_fbm(size, octaves=3, base_freq=16, seed=809)
    streak = 0.7 * grain + 0.3 * fine

    r = 0.69 - 0.14 * streak
    g = 0.56 - 0.13 * streak
    b = 0.42 - 0.11 * streak
    alb = np.stack([r, g, b], axis=-1)
    rough = 0.48 + 0.16 * streak
    height = 0.80 - 0.25 * streak
    normal = _height_to_normal(height, strength=1.2)
    ao = np.clip(0.88 + 0.12 * (1.0 - streak), 0.78, 1.0)
    return alb, rough, normal, ao


def synth_woven_rug(size=512):
    """Tactile ivory/oatmeal boucle woven area rug with border weave."""
    fbm = _tileable_fbm(size, octaves=3, base_freq=6, seed=909)
    yy, xx = np.meshgrid(
        np.linspace(0, 1, size, endpoint=False),
        np.linspace(0, 1, size, endpoint=False),
        indexing="ij",
    )
    warp = 0.5 + 0.5 * np.sin(xx * 64.0 * 2.0 * math.pi)
    weft = 0.5 + 0.5 * np.sin(yy * 48.0 * 2.0 * math.pi)
    checker = ((np.floor(xx * 64.0) + np.floor(yy * 48.0)) % 2)
    weave = np.where(checker > 0.5, warp, weft)

    # Subtle architectural border band
    border = ((xx < 0.06) | (xx > 0.94) | (yy < 0.08) | (yy > 0.92)).astype(np.float32)
    r = 0.84 - 0.09 * (1.0 - weave) - 0.04 * fbm - 0.06 * border
    g = 0.80 - 0.09 * (1.0 - weave) - 0.04 * fbm - 0.06 * border
    b = 0.73 - 0.08 * (1.0 - weave) - 0.04 * fbm - 0.06 * border
    alb = np.stack([r, g, b], axis=-1)
    rough = 0.88 + 0.08 * (1.0 - weave)
    height = 0.35 + 0.55 * weave + 0.10 * fbm
    normal = _height_to_normal(height, strength=2.6)
    ao = np.clip(0.75 + 0.25 * weave, 0.70, 1.0)
    return alb, rough, normal, ao


def synth_waffle_linen(size=512, tint=(0.91, 0.89, 0.85)):
    """Plush waffle-weave linen towel texture."""
    fbm = _tileable_fbm(size, octaves=3, base_freq=6, seed=1010)
    yy, xx = np.meshgrid(
        np.linspace(0, 1, size, endpoint=False),
        np.linspace(0, 1, size, endpoint=False),
        indexing="ij",
    )
    wx = np.abs(np.sin(xx * 36.0 * math.pi))
    wy = np.abs(np.sin(yy * 36.0 * math.pi))
    waffle = np.minimum(wx, wy)
    r = tint[0] - 0.10 * (1.0 - waffle) - 0.03 * fbm
    g = tint[1] - 0.10 * (1.0 - waffle) - 0.03 * fbm
    b = tint[2] - 0.09 * (1.0 - waffle) - 0.03 * fbm
    alb = np.stack([r, g, b], axis=-1)
    rough = 0.88 + 0.08 * (1.0 - waffle)
    height = 0.25 + 0.70 * waffle
    normal = _height_to_normal(height, strength=2.5)
    ao = np.clip(0.74 + 0.26 * waffle, 0.70, 1.0)
    return alb, rough, normal, ao


# ---------------------------------------------------------------------------
# Material Factory (Principled BSDF + glTF Material Output Occlusion)
# ---------------------------------------------------------------------------
def _get_gltf_occlusion_group():
    ng = bpy.data.node_groups.get("glTF Material Output")
    if ng is None:
        ng = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        ng.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    return ng


def create_pbr_material(
    name,
    synth_fn=None,
    tex_scale=(1.0, 1.0),
    base_color=None,
    metallic=0.0,
    roughness=0.5,
    sheen=0.0,
    double_sided=False,
    alpha=1.0,
    emissive_color=None,
    emissive_strength=0.0,
):
    """Build a glTF-ready Principled BSDF material with packed PBR textures."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided

    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness

    if "Sheen Weight" in bsdf.inputs and sheen > 0.0:
        bsdf.inputs["Sheen Weight"].default_value = sheen
        if "Sheen Roughness" in bsdf.inputs:
            bsdf.inputs["Sheen Roughness"].default_value = 0.65

    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND" if hasattr(mat, "blend_method") else "BLEND"

    if emissive_color is not None and emissive_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*emissive_color, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emissive_strength

    if synth_fn is not None:
        alb, rgh, nrm, ao = synth_fn()
        img_alb = _create_packed_image(f"{name}_Alb", alb, is_color=True, jpeg_quality=True)
        img_rgh = _create_packed_image(f"{name}_Rgh", rgh, is_color=False)
        img_nrm = _create_packed_image(f"{name}_Nrm", nrm, is_color=False)
        img_ao = _create_packed_image(f"{name}_AO", ao, is_color=False)

        tex_coord = nt.nodes.new("ShaderNodeTexCoord")
        mapping = nt.nodes.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = (tex_scale[0], tex_scale[1], 1.0)
        nt.links.new(tex_coord.outputs["UV"], mapping.inputs["Vector"])

        n_alb = nt.nodes.new("ShaderNodeTexImage")
        n_alb.image = img_alb
        n_rgh = nt.nodes.new("ShaderNodeTexImage")
        n_rgh.image = img_rgh
        n_nrm = nt.nodes.new("ShaderNodeTexImage")
        n_nrm.image = img_nrm
        n_ao = nt.nodes.new("ShaderNodeTexImage")
        n_ao.image = img_ao

        for node in (n_alb, n_rgh, n_nrm, n_ao):
            nt.links.new(mapping.outputs["Vector"], node.inputs["Vector"])

        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = 0.85

        nt.links.new(n_alb.outputs["Color"], bsdf.inputs["Base Color"])
        nt.links.new(n_rgh.outputs["Color"], bsdf.inputs["Roughness"])
        nt.links.new(n_nrm.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

        gltf_out = nt.nodes.new("ShaderNodeGroup")
        gltf_out.node_tree = _get_gltf_occlusion_group()
        nt.links.new(n_ao.outputs["Color"], gltf_out.inputs["Occlusion"])
    elif base_color is not None:
        bsdf.inputs["Base Color"].default_value = (*_srgb_to_linear(np.array(base_color)), 1.0)

    return mat


# ---------------------------------------------------------------------------
# Geometry Builders (Clean Box-Projected UVs + Bevels + Subdivisions for AO)
# ---------------------------------------------------------------------------
def _apply_box_uv(obj, scale=1.0):
    """Assign clean metric tri-planar box UVs in TEXCOORD_0."""
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers.active.data

    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv_lay = bm.loops.layers.uv.verify()

    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = obj.matrix_world @ loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ax >= ay and ax >= az:
                u, v = co.y * scale, co.z * scale
            else:
                u, v = co.x * scale, co.z * scale
            loop[uv_lay].uv = (u, v)

    bm.to_mesh(mesh)
    bm.free()


def add_box(
    name,
    bounds_gltf,
    mat,
    parent=None,
    subdiv_cuts=0,
    bevel_width=0.0,
    uv_scale=0.625,
    bake_ao=False,
):
    """Create a box defined in glTF bounds (min_x, max_x, min_y, max_y, min_z, max_z)."""
    center, dims = g2b_box_center_and_dims(*bounds_gltf)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=dims, verts=bm.verts)

    if subdiv_cuts > 0:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=subdiv_cuts, use_grid_fill=True)

    if bevel_width > 0.0:
        bmesh.ops.bevel(
            bm,
            geom=bm.edges[:],
            offset=bevel_width,
            segments=2,
            affect="EDGES",
            clamp_overlap=True,
        )

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = center
    bpy.context.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
        # Keep world position when parenting
        obj.matrix_parent_inverse = parent.matrix_world.inverted()

    bpy.context.view_layer.update()
    _apply_box_uv(obj, scale=uv_scale)
    if mat is not None:
        obj.data.materials.append(mat)
    if bake_ao:
        obj["bake_ao"] = True
    return obj


def add_cylinder(
    name,
    pos_gltf,
    radius_top,
    radius_bot,
    height,
    mat,
    parent=None,
    segments=24,
    rot_euler_deg=(0, 0, 0),
    uv_scale=1.0,
    bake_ao=False,
):
    """Create a cylinder at glTF pos (center of cylinder) oriented along glTF +Y by default."""
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius_bot,
        radius2=radius_top,
        depth=height,
    )
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = g2b(*pos_gltf)
    obj.rotation_euler = tuple(math.radians(a) for a in rot_euler_deg)
    bpy.context.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
        obj.matrix_parent_inverse = parent.matrix_world.inverted()

    bpy.context.view_layer.update()
    _apply_box_uv(obj, scale=uv_scale)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    if mat is not None:
        obj.data.materials.append(mat)
    if bake_ao:
        obj["bake_ao"] = True
    return obj


def add_leaf_blade(
    name,
    pos_gltf,
    length,
    width,
    mat,
    parent=None,
    rot_euler_deg=(0, 0, 0),
):
    """Create a sculpted gently-arched botanical leaf blade."""
    bm = bmesh.new()
    # 5-ring almond leaf profile along local +Y (converted cleanly)
    pts = [
        (0.0, 0.0, 0.0),
        (-width * 0.35, length * 0.25, 0.004),
        (0.0, length * 0.25, 0.008),
        (width * 0.35, length * 0.25, 0.004),
        (-width * 0.48, length * 0.58, 0.006),
        (0.0, length * 0.58, 0.012),
        (width * 0.48, length * 0.58, 0.006),
        (-width * 0.22, length * 0.85, 0.002),
        (0.0, length * 0.85, 0.006),
        (width * 0.22, length * 0.85, 0.002),
        (0.0, length, -0.004),
    ]
    v = [bm.verts.new(p) for p in pts]
    bm.faces.new((v[0], v[1], v[2]))
    bm.faces.new((v[0], v[2], v[3]))
    bm.faces.new((v[1], v[4], v[5], v[2]))
    bm.faces.new((v[2], v[5], v[6], v[3]))
    bm.faces.new((v[4], v[7], v[8], v[5]))
    bm.faces.new((v[5], v[8], v[9], v[6]))
    bm.faces.new((v[7], v[10], v[8]))
    bm.faces.new((v[8], v[10], v[9]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = g2b(*pos_gltf)
    obj.rotation_euler = tuple(math.radians(a) for a in rot_euler_deg)
    bpy.context.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
        obj.matrix_parent_inverse = parent.matrix_world.inverted()
    for poly in obj.data.polygons:
        poly.use_smooth = True
    if mat is not None:
        obj.data.materials.append(mat)
    return obj


# ---------------------------------------------------------------------------
# Complex Architectural & Prop Assemblies
# ---------------------------------------------------------------------------
def build_architecture(root, mats):
    """Build 360-degree enclosed 5.20m x 4.60m x 3.00m showroom shell."""
    arch = bpy.data.objects.new("Showroom_Architecture", None)
    bpy.context.collection.objects.link(arch)
    arch.parent = root

    # 1. Travertine Floor (top strictly at Y = 0.0)
    # UV scale 0.625 => 1 UV tile = 1.60m, with 2x2 tiles per UV => 0.80m x 0.80m tiles
    add_box(
        "Showroom_Floor",
        (ROOM_X_MIN, ROOM_X_MAX, -0.08, 0.0, ROOM_Z_MIN, ROOM_Z_MAX),
        mats["travertine"],
        parent=arch,
        subdiv_cuts=12,
        uv_scale=0.625,
        bake_ao=True,
    )

    # 2. North (Vanity Back) Wall at Z = -0.244
    # Center limewash plaster bay X in [-1.35, 1.35] (clear behind all 24"-61" vanities + mirrors)
    add_box(
        "Wall_North_Feature_Plaster",
        (-1.35, 1.35, 0.0, ROOM_Y_MAX, ROOM_Z_MIN - WALL_THICK, ROOM_Z_MIN),
        mats["plaster"],
        parent=arch,
        subdiv_cuts=8,
        uv_scale=0.5,
        bake_ao=True,
    )
    # Flanking porcelain slab tile sections on North wall
    # UV scale 0.8 => 1 UV = 1.25m, 2x3 tiles => ~0.625m x 0.42m slabs
    add_box(
        "Wall_North_Left_Tile",
        (ROOM_X_MIN, -1.35, 0.0, ROOM_Y_MAX, ROOM_Z_MIN - WALL_THICK, ROOM_Z_MIN),
        mats["porcelain"],
        parent=arch,
        subdiv_cuts=6,
        uv_scale=0.65,
        bake_ao=True,
    )
    add_box(
        "Wall_North_Right_Tile",
        (1.35, ROOM_X_MAX, 0.0, ROOM_Y_MAX, ROOM_Z_MIN - WALL_THICK, ROOM_Z_MIN),
        mats["porcelain"],
        parent=arch,
        subdiv_cuts=6,
        uv_scale=0.65,
        bake_ao=True,
    )
    # Slim brushed brass reveal strips framing the vanity plaster bay at X = +/-1.35
    for label, x_pos in [("L", -1.35), ("R", 1.35)]:
        add_box(
            f"Wall_Reveal_Trim_{label}",
            (x_pos - 0.006, x_pos + 0.006, 0.0, ROOM_Y_MAX, ROOM_Z_MIN - 0.002, ROOM_Z_MIN + 0.004),
            mats["brass"],
            parent=arch,
            uv_scale=1.0,
        )

    # 3. East (Right) Wall at X = +2.60
    # Wet shower tile zone: Z in [-0.244, 1.25], recessed niche at Z in [0.20, 0.78], Y in [1.08, 1.50]
    add_box(
        "Wall_East_Shower_Tile_Lower",
        (ROOM_X_MAX, ROOM_X_MAX + WALL_THICK, 0.0, 1.08, ROOM_Z_MIN, 1.25),
        mats["porcelain"],
        parent=arch,
        subdiv_cuts=4,
        uv_scale=0.65,
        bake_ao=True,
    )
    add_box(
        "Wall_East_Shower_Tile_Upper",
        (ROOM_X_MAX, ROOM_X_MAX + WALL_THICK, 1.50, ROOM_Y_MAX, ROOM_Z_MIN, 1.25),
        mats["porcelain"],
        parent=arch,
        subdiv_cuts=4,
        uv_scale=0.65,
        bake_ao=True,
    )
    add_box(
        "Wall_East_Shower_Tile_NorthPier",
        (ROOM_X_MAX, ROOM_X_MAX + WALL_THICK, 1.08, 1.50, ROOM_Z_MIN, 0.20),
        mats["porcelain"],
        parent=arch,
        uv_scale=0.65,
        bake_ao=True,
    )
    add_box(
        "Wall_East_Shower_Tile_SouthPier",
        (ROOM_X_MAX, ROOM_X_MAX + WALL_THICK, 1.08, 1.50, 0.78, 1.25),
        mats["porcelain"],
        parent=arch,
        uv_scale=0.65,
        bake_ao=True,
    )
    # Recessed shower niche backing & warm LED strip
    add_box(
        "Shower_Niche_Backing",
        (ROOM_X_MAX + 0.10, ROOM_X_MAX + WALL_THICK, 1.06, 1.52, 0.18, 0.80),
        mats["porcelain"],
        parent=arch,
        uv_scale=0.65,
        bake_ao=True,
    )
    add_box(
        "Shower_Niche_Bottom_Sill",
        (ROOM_X_MAX - 0.003, ROOM_X_MAX + 0.10, 1.065, 1.085, 0.19, 0.79),
        mats["travertine"],
        parent=arch,
        uv_scale=0.625,
        bake_ao=True,
    )
    add_box(
        "Shower_Niche_LED",
        (ROOM_X_MAX + 0.02, ROOM_X_MAX + 0.05, 1.485, 1.50, 0.22, 0.76),
        mats["led_warm"],
        parent=arch,
    )
    # Dry East wall plaster (Z in [1.25, 4.356])
    add_box(
        "Wall_East_Dry_Plaster",
        (ROOM_X_MAX, ROOM_X_MAX + WALL_THICK, 0.0, ROOM_Y_MAX, 1.25, ROOM_Z_MAX),
        mats["plaster"],
        parent=arch,
        subdiv_cuts=8,
        uv_scale=0.5,
        bake_ao=True,
    )

    # 4. West (Left) Wall at X = -2.60 with Floor-to-Ceiling Black-Steel Window
    win_z0, win_z1 = 0.85, 3.55
    win_y0, win_y1 = 0.06, 2.90
    add_box(
        "Wall_West_North_Pier",
        (ROOM_X_MIN - WALL_THICK, ROOM_X_MIN, 0.0, ROOM_Y_MAX, ROOM_Z_MIN, win_z0),
        mats["plaster"],
        parent=arch,
        subdiv_cuts=4,
        uv_scale=0.5,
        bake_ao=True,
    )
    add_box(
        "Wall_West_South_Pier",
        (ROOM_X_MIN - WALL_THICK, ROOM_X_MIN, 0.0, ROOM_Y_MAX, win_z1, ROOM_Z_MAX),
        mats["plaster"],
        parent=arch,
        subdiv_cuts=4,
        uv_scale=0.5,
        bake_ao=True,
    )
    add_box(
        "Wall_West_Window_Sill",
        (ROOM_X_MIN - WALL_THICK, ROOM_X_MIN, 0.0, win_y0, win_z0, win_z1),
        mats["travertine"],
        parent=arch,
        uv_scale=0.625,
        bake_ao=True,
    )
    add_box(
        "Wall_West_Window_Header",
        (ROOM_X_MIN - WALL_THICK, ROOM_X_MIN, win_y1, ROOM_Y_MAX, win_z0, win_z1),
        mats["plaster"],
        parent=arch,
        uv_scale=0.5,
        bake_ao=True,
    )

    # Black-steel Crittall window frame, mullions & transoms
    win_grp = bpy.data.objects.new("Window_Black_Steel_Assembly", None)
    bpy.context.collection.objects.link(win_grp)
    win_grp.parent = arch
    fx0, fx1 = ROOM_X_MIN - 0.11, ROOM_X_MIN - 0.05
    # Perimeter frame
    add_box("Window_Frame_Bot", (fx0, fx1, win_y0, win_y0 + 0.04, win_z0, win_z1), mats["black_steel"], parent=win_grp)
    add_box("Window_Frame_Top", (fx0, fx1, win_y1 - 0.04, win_y1, win_z0, win_z1), mats["black_steel"], parent=win_grp)
    add_box("Window_Frame_N", (fx0, fx1, win_y0, win_y1, win_z0, win_z0 + 0.04), mats["black_steel"], parent=win_grp)
    add_box("Window_Frame_S", (fx0, fx1, win_y0, win_y1, win_z1 - 0.04, win_z1), mats["black_steel"], parent=win_grp)
    # 3 vertical mullions (4 bays)
    for idx, f_t in enumerate([0.25, 0.50, 0.75]):
        mz = win_z0 + f_t * (win_z1 - win_z0)
        add_box(
            f"Window_Mullion_V_{idx+1}",
            (fx0 + 0.005, fx1 - 0.005, win_y0 + 0.04, win_y1 - 0.04, mz - 0.016, mz + 0.016),
            mats["black_steel"],
            parent=win_grp,
        )
    # 3 horizontal transoms
    for idx, my in enumerate([0.78, 1.54, 2.28]):
        add_box(
            f"Window_Transom_H_{idx+1}",
            (fx0 + 0.008, fx1 - 0.008, my - 0.014, my + 0.014, win_z0 + 0.04, win_z1 - 0.04),
            mats["black_steel"],
            parent=win_grp,
        )
    # Architectural transparent glass pane
    add_box(
        "Window_Glass_Pane",
        (fx0 + 0.025, fx0 + 0.035, win_y0 + 0.04, win_y1 - 0.04, win_z0 + 0.04, win_z1 - 0.04),
        mats["glass"],
        parent=win_grp,
    )

    # 5. South (Opposite) Wall at Z = +4.356
    add_box(
        "Wall_South_Opposite",
        (ROOM_X_MIN, ROOM_X_MAX, 0.0, ROOM_Y_MAX, ROOM_Z_MAX, ROOM_Z_MAX + WALL_THICK),
        mats["plaster"],
        parent=arch,
        subdiv_cuts=10,
        uv_scale=0.5,
        bake_ao=True,
    )
    # Architectural vertical white-oak fluted slat feature on South wall (X in [0.45, 2.05])
    slat_grp = bpy.data.objects.new("Wall_South_Oak_Slats", None)
    bpy.context.collection.objects.link(slat_grp)
    slat_grp.parent = arch
    add_box(
        "Wall_South_Oak_Backer",
        (0.42, 2.08, 0.095, 2.88, ROOM_Z_MAX - 0.008, ROOM_Z_MAX),
        mats["black_steel"],
        parent=slat_grp,
    )
    num_slats = 26
    for i in range(num_slats):
        sx = 0.45 + i * ((2.05 - 0.45) / (num_slats - 1))
        add_box(
            f"Wall_South_Oak_Slat_{i+1:02d}",
            (sx - 0.016, sx + 0.016, 0.095, 2.88, ROOM_Z_MAX - 0.028, ROOM_Z_MAX - 0.006),
            mats["oak"],
            parent=slat_grp,
            uv_scale=0.8,
        )

    # 6. Baseboard Trim (omitted behind vanity center bay X in [-1.36, 1.36] for flush wall fit)
    bb_h, bb_t = 0.095, 0.012
    add_box("Baseboard_North_L", (ROOM_X_MIN, -1.36, 0.0, bb_h, ROOM_Z_MIN, ROOM_Z_MIN + bb_t), mats["baseboard"], parent=arch)
    add_box("Baseboard_North_R", (1.36, 1.50, 0.0, bb_h, ROOM_Z_MIN, ROOM_Z_MIN + bb_t), mats["baseboard"], parent=arch)
    add_box("Baseboard_East_Dry", (ROOM_X_MAX - bb_t, ROOM_X_MAX, 0.0, bb_h, 1.25, ROOM_Z_MAX), mats["baseboard"], parent=arch)
    add_box("Baseboard_West_N", (ROOM_X_MIN, ROOM_X_MIN + bb_t, 0.0, bb_h, ROOM_Z_MIN, win_z0), mats["baseboard"], parent=arch)
    add_box("Baseboard_West_S", (ROOM_X_MIN, ROOM_X_MIN + bb_t, 0.0, bb_h, win_z1, ROOM_Z_MAX), mats["baseboard"], parent=arch)
    add_box("Baseboard_South", (ROOM_X_MIN, ROOM_X_MAX, 0.0, bb_h, ROOM_Z_MAX - bb_t, ROOM_Z_MAX), mats["baseboard"], parent=arch)

    # 7. Ceiling & Architectural Cove Soffit + Recessed Downlights
    ceil_grp = bpy.data.objects.new("Ceiling_Assembly", None)
    bpy.context.collection.objects.link(ceil_grp)
    ceil_grp.parent = arch

    # Upper ceiling plenum slab at Y = 3.00
    add_box(
        "Ceiling_Main_Plane",
        (ROOM_X_MIN - 0.1, ROOM_X_MAX + 0.1, ROOM_Y_MAX, ROOM_Y_MAX + 0.12, ROOM_Z_MIN - 0.1, ROOM_Z_MAX + 0.1),
        mats["ceiling"],
        parent=ceil_grp,
        subdiv_cuts=10,
        uv_scale=0.5,
        bake_ao=True,
    )
    # Floating dropped center acoustic/plaster ceiling tray (Y = 2.88..2.94) leaving a 10cm perimeter cove gap
    inset = 0.24
    add_box(
        "Ceiling_Floating_Tray",
        (ROOM_X_MIN + inset, ROOM_X_MAX - inset, 2.88, 2.94, ROOM_Z_MIN + inset, ROOM_Z_MAX - inset),
        mats["ceiling"],
        parent=ceil_grp,
        subdiv_cuts=8,
        bevel_width=0.008,
        uv_scale=0.5,
        bake_ao=True,
    )
    # Warm indirect cove LED strips tucked along top edge of floating tray
    cove_in = inset + 0.02
    add_box("Ceiling_Cove_LED_N", (ROOM_X_MIN + cove_in, ROOM_X_MAX - cove_in, 2.94, 2.955, ROOM_Z_MIN + cove_in, ROOM_Z_MIN + cove_in + 0.02), mats["led_warm"], parent=ceil_grp)
    add_box("Ceiling_Cove_LED_S", (ROOM_X_MIN + cove_in, ROOM_X_MAX - cove_in, 2.94, 2.955, ROOM_Z_MAX - cove_in - 0.02, ROOM_Z_MAX - cove_in), mats["led_warm"], parent=ceil_grp)
    add_box("Ceiling_Cove_LED_W", (ROOM_X_MIN + cove_in, ROOM_X_MIN + cove_in + 0.02, 2.94, 2.955, ROOM_Z_MIN + cove_in, ROOM_Z_MAX - cove_in), mats["led_warm"], parent=ceil_grp)
    add_box("Ceiling_Cove_LED_E", (ROOM_X_MAX - cove_in - 0.02, ROOM_X_MAX - cove_in, 2.94, 2.955, ROOM_Z_MIN + cove_in, ROOM_Z_MAX - cove_in), mats["led_warm"], parent=ceil_grp)

    # 6 Architectural Recessed Downlights in floating tray
    dl_coords = [
        (-1.45, 0.70), (1.45, 0.70),
        (-1.45, 2.10), (1.45, 2.10),
        (-1.45, 3.50), (1.45, 3.50),
    ]
    for idx, (dx, dz) in enumerate(dl_coords):
        add_cylinder(
            f"Downlight_Bezel_{idx+1:02d}",
            (dx, 2.878, dz),
            0.062, 0.062, 0.008,
            mats["black_steel"],
            parent=ceil_grp,
            segments=24,
        )
        add_cylinder(
            f"Downlight_Diffuser_{idx+1:02d}",
            (dx, 2.881, dz),
            0.046, 0.046, 0.006,
            mats["led_warm"],
            parent=ceil_grp,
            segments=20,
        )
    return arch


def build_courtyard(root, mats):
    """Build sunlit exterior courtyard patio, privacy wall, planter, and greenery outside window."""
    yard = bpy.data.objects.new("Exterior_Courtyard", None)
    bpy.context.collection.objects.link(yard)
    yard.parent = root

    # Patio slab outside West window
    add_box(
        "Courtyard_Patio_Floor",
        (-4.75, ROOM_X_MIN - WALL_THICK, -0.08, -0.02, -0.20, 4.45),
        mats["concrete"],
        parent=yard,
        subdiv_cuts=6,
        uv_scale=0.5,
        bake_ao=True,
    )
    # Board-formed architectural concrete garden wall
    add_box(
        "Courtyard_Privacy_Wall",
        (-4.85, -4.65, -0.02, 3.25, -0.20, 4.45),
        mats["concrete"],
        parent=yard,
        subdiv_cuts=6,
        uv_scale=0.5,
        bake_ao=True,
    )
    # End enclosure walls (keep courtyard enclosed cleanly for 360 camera/VR)
    add_box("Courtyard_North_Screen", (-4.65, ROOM_X_MIN - WALL_THICK, -0.02, 3.25, -0.25, -0.08), mats["concrete"], parent=yard, uv_scale=0.5, bake_ao=True)
    add_box("Courtyard_South_Screen", (-4.65, ROOM_X_MIN - WALL_THICK, -0.02, 3.25, 4.30, 4.45), mats["concrete"], parent=yard, uv_scale=0.5, bake_ao=True)

    # Horizontal warm cedar/oak architectural slats on courtyard wall
    for i in range(11):
        sy = 1.48 + i * 0.145
        add_box(
            f"Courtyard_Cedar_Slat_{i+1:02d}",
            (-4.65, -4.60, sy - 0.035, sy + 0.035, 0.20, 4.10),
            mats["oak"],
            parent=yard,
            uv_scale=0.7,
        )

    # Low stone planter bed & dark soil
    add_box(
        "Courtyard_Planter_Wall",
        (-4.45, -3.55, -0.02, 0.42, 0.65, 3.75),
        mats["concrete"],
        parent=yard,
        bevel_width=0.01,
        uv_scale=0.6,
        bake_ao=True,
    )
    add_box(
        "Courtyard_Planter_Soil",
        (-4.35, -3.65, 0.36, 0.43, 0.75, 3.65),
        mats["soil"],
        parent=yard,
    )

    # 3 Lush Courtyard Shrubs / Olive-Bamboo Clusters
    shrub_z_positions = [1.20, 2.20, 3.15]
    for s_idx, sz in enumerate(shrub_z_positions):
        cx = -3.95 + (s_idx % 2) * 0.12
        # 3 angled trunks per shrub
        for b_idx, (dx, dz, h, tilt_x, tilt_z) in enumerate([
            (-0.08, -0.06, 1.85, 6, -8),
            (0.06, 0.04, 2.25, -7, 6),
            (0.0, 0.10, 1.60, 9, 5),
        ]):
            sx, sz_b = cx + dx, sz + dz
            add_cylinder(
                f"Courtyard_Stem_{s_idx}_{b_idx}",
                (sx, 0.42 + h * 0.5, sz_b),
                0.014, 0.025, h,
                mats["bark"],
                parent=yard,
                segments=10,
                rot_euler_deg=(tilt_x, 0, tilt_z),
            )
            # Layered organic leaf clusters along upper 65% of stem
            for l_idx in range(11):
                t = 0.34 + l_idx * 0.064
                ly = 0.42 + h * t
                ang = (l_idx * 137.5 + b_idx * 60 + s_idx * 45) * math.pi / 180.0
                lx = sx + math.cos(ang) * (0.08 + 0.05 * (l_idx % 2))
                lz = sz_b + math.sin(ang) * (0.08 + 0.05 * (l_idx % 2))
                leaf_mat = mats["foliage_a"] if (l_idx + b_idx) % 2 == 0 else mats["foliage_b"]
                add_leaf_blade(
                    f"Courtyard_Leaf_{s_idx}_{b_idx}_{l_idx}",
                    (lx, ly, lz),
                    0.24, 0.14,
                    leaf_mat,
                    parent=yard,
                    rot_euler_deg=(-18 - (l_idx % 3) * 10, 0, ang * 180 / math.pi),
                )
    return yard


def build_walkin_shower(root, mats):
    """Frameless glass walk-in shower enclosure at back-right (X in [1.55, 2.60], Z in [-0.244, 1.20])."""
    shower = bpy.data.objects.new("WalkIn_Shower_Enclosure", None)
    bpy.context.collection.objects.link(shower)
    shower.parent = root

    sx0, sx1 = 1.55, ROOM_X_MAX
    sz0, sz1 = ROOM_Z_MIN, 1.20

    # 1. Low-profile stone shower curbs + linear drain
    add_box("Shower_Curb_West", (sx0 - 0.03, sx0 + 0.03, 0.0, 0.055, sz0, sz1 + 0.03), mats["travertine"], parent=shower, bevel_width=0.005, uv_scale=0.625, bake_ao=True)
    add_box("Shower_Curb_South", (sx0 + 0.03, 2.12, 0.0, 0.055, sz1 - 0.03, sz1 + 0.03), mats["travertine"], parent=shower, bevel_width=0.005, uv_scale=0.625, bake_ao=True)
    add_box("Shower_Linear_Drain", (2.40, 2.47, 0.001, 0.004, 0.05, 0.92), mats["brass"], parent=shower)

    # 2. Frameless tempered glass panels (leaving open walk-in entry X in [2.12, 2.60], Z = 1.20)
    add_box("Shower_Glass_West", (sx0 - 0.005, sx0 + 0.005, 0.055, 2.28, sz0 + 0.005, sz1), mats["glass"], parent=shower)
    add_box("Shower_Glass_Return", (sx0 + 0.005, 2.10, 0.055, 2.28, sz1 - 0.005, sz1 + 0.005), mats["glass"], parent=shower)

    # 3. Architectural Matte Black & Brushed Brass Glass Clips / Stabilizer Bar
    # U-channels & corner brackets
    add_box("Shower_Channel_Floor_W", (sx0 - 0.011, sx0 + 0.011, 0.055, 0.075, sz0, sz1 + 0.01), mats["black_steel"], parent=shower)
    add_box("Shower_Channel_Wall_N", (sx0 - 0.011, sx0 + 0.011, 0.055, 2.28, sz0, sz0 + 0.018), mats["black_steel"], parent=shower)
    add_box("Shower_Channel_Floor_S", (sx0 - 0.011, 2.105, 0.055, 0.075, sz1 - 0.011, sz1 + 0.011), mats["black_steel"], parent=shower)
    # Corner glass clamps (brass accent)
    for cy in (0.35, 1.95):
        add_box(f"Shower_Corner_Clamp_{int(cy*100)}", (sx0 - 0.015, sx0 + 0.025, cy - 0.025, cy + 0.025, sz1 - 0.025, sz1 + 0.015), mats["brass"], parent=shower)
    # Top stabilizer bar spanning from glass corner to East wall
    add_cylinder("Shower_Stabilizer_Bar", (2.075, 2.25, sz1), 0.009, 0.009, 1.05, mats["black_steel"], parent=shower, rot_euler_deg=(0, 90, 0))
    add_cylinder("Shower_Stabilizer_Flange", (ROOM_X_MAX - 0.005, 2.25, sz1), 0.024, 0.024, 0.010, mats["brass"], parent=shower, rot_euler_deg=(0, 90, 0))

    # 4. Architectural Rainfall Showerhead, Mixer Valve & Handheld Wand on East Wall
    add_box("Shower_Mixer_Plate", (ROOM_X_MAX - 0.008, ROOM_X_MAX, 1.08, 1.24, 0.42, 0.56), mats["brass"], parent=shower, bevel_width=0.002)
    add_cylinder("Shower_Mixer_Dial", (ROOM_X_MAX - 0.025, 1.13, 0.49), 0.020, 0.020, 0.036, mats["brass"], parent=shower, rot_euler_deg=(0, 90, 0))
    add_cylinder("Shower_Mixer_Lever", (ROOM_X_MAX - 0.025, 1.20, 0.49), 0.014, 0.014, 0.042, mats["black_steel"], parent=shower, rot_euler_deg=(0, 90, 0))

    # Ceiling/wall-arm rainfall showerhead
    add_cylinder("Shower_Arm_Wall", (2.36, 2.26, 0.49), 0.011, 0.011, 0.48, mats["brass"], parent=shower, rot_euler_deg=(0, 90, 0))
    add_cylinder("Shower_Arm_Drop", (2.13, 2.22, 0.49), 0.011, 0.011, 0.08, mats["brass"], parent=shower)
    add_cylinder("Shower_Rain_Head", (2.13, 2.17, 0.49), 0.145, 0.150, 0.016, mats["brass"], parent=shower, segments=32)

    # Shower niche bath bottles
    add_cylinder("Shower_Bottle_01", (ROOM_X_MAX + 0.05, 1.16, 0.34), 0.028, 0.030, 0.15, mats["amber_glass"], parent=shower, segments=18)
    add_cylinder("Shower_Bottle_02", (ROOM_X_MAX + 0.05, 1.145, 0.44), 0.026, 0.028, 0.12, mats["ceramic_matte"], parent=shower, segments=18)
    return shower


def build_towel_rail(root, mats):
    """Architectural heated towel rail on South wall (X=-0.50, Z=4.356) with draped linen towels."""
    rail = bpy.data.objects.new("Heated_Towel_Rail_Assembly", None)
    bpy.context.collection.objects.link(rail)
    rail.parent = root

    rx = -0.52
    rw = 0.56
    rz_wall = ROOM_Z_MAX
    rz_bar = rz_wall - 0.085

    # Vertical heated uprights & wall standoffs
    for side, x_off in [("L", rx - rw * 0.5), ("R", rx + rw * 0.5)]:
        add_cylinder(f"TowelRail_Post_{side}", (x_off, 1.24, rz_bar), 0.015, 0.015, 1.06, mats["brass"], parent=rail, segments=16)
        for by in (0.78, 1.70):
            add_cylinder(f"TowelRail_Mount_{side}_{int(by*100)}", (x_off, by, rz_wall - 0.042), 0.012, 0.012, 0.085, mats["brass"], parent=rail, rot_euler_deg=(90, 0, 0))
            add_cylinder(f"TowelRail_Escutcheon_{side}_{int(by*100)}", (x_off, by, rz_wall - 0.005), 0.026, 0.026, 0.010, mats["brass"], parent=rail, rot_euler_deg=(90, 0, 0))

    # 8 horizontal heated bars
    bar_ys = [0.76, 0.86, 0.96, 1.18, 1.28, 1.38, 1.60, 1.70]
    for i, by in enumerate(bar_ys):
        add_cylinder(f"TowelRail_Bar_{i+1:02d}", (rx, by, rz_bar), 0.010, 0.010, rw, mats["brass"], parent=rail, rot_euler_deg=(0, 90, 0))

    # Folded draped linen towels hanging cleanly over bars
    # Upper ivory towel over bar y=1.38
    add_box("Linen_Towel_Upper_Front", (rx - 0.22, rx + 0.06, 1.06, 1.39, rz_bar - 0.024, rz_bar - 0.008), mats["towel_ivory"], parent=rail, bevel_width=0.006, uv_scale=2.2)
    add_box("Linen_Towel_Upper_Back", (rx - 0.22, rx + 0.06, 1.10, 1.39, rz_bar + 0.008, rz_bar + 0.022), mats["towel_ivory"], parent=rail, bevel_width=0.005, uv_scale=2.2)
    add_cylinder("Linen_Towel_Upper_Crest", (rx - 0.08, 1.39, rz_bar), 0.020, 0.020, 0.28, mats["towel_ivory"], parent=rail, rot_euler_deg=(0, 90, 0), uv_scale=2.2)

    # Lower warm taupe towel over bar y=0.96
    add_box("Linen_Towel_Lower_Front", (rx - 0.04, rx + 0.22, 0.65, 0.97, rz_bar - 0.024, rz_bar - 0.008), mats["towel_taupe"], parent=rail, bevel_width=0.006, uv_scale=2.2)
    add_box("Linen_Towel_Lower_Back", (rx - 0.04, rx + 0.22, 0.70, 0.97, rz_bar + 0.008, rz_bar + 0.022), mats["towel_taupe"], parent=rail, bevel_width=0.005, uv_scale=2.2)
    add_cylinder("Linen_Towel_Lower_Crest", (rx + 0.09, 0.97, rz_bar), 0.020, 0.020, 0.26, mats["towel_taupe"], parent=rail, rot_euler_deg=(0, 90, 0), uv_scale=2.2)
    return rail


def build_sculptural_planter(root, mats):
    """Sculptural ceramic planter with multi-branch indoor plant at East wall (X=2.28, Z=2.08)."""
    planter = bpy.data.objects.new("Sculptural_Planter_Assembly", None)
    bpy.context.collection.objects.link(planter)
    planter.parent = root

    px, pz = 2.28, 2.08
    # Sculpted curved stoneware ceramic pot via lathe bmesh
    bm = bmesh.new()
    profile = [
        (0.000, 0.000),
        (0.135, 0.000),
        (0.175, 0.090),
        (0.195, 0.240),
        (0.180, 0.390),
        (0.155, 0.450),
        (0.168, 0.470),
        (0.145, 0.470),
        (0.138, 0.420),
        (0.000, 0.420),
    ]
    segs = 32
    rings = []
    for r, y_h in profile:
        if r == 0.0:
            v = bm.verts.new(g2b(px, y_h, pz))
            rings.append([v])
        else:
            ring = []
            for s in range(segs):
                a = (s / segs) * 2.0 * math.pi
                ring.append(bm.verts.new(g2b(px + math.cos(a) * r, y_h, pz + math.sin(a) * r)))
            rings.append(ring)

    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        if len(r0) == 1:
            for s in range(segs):
                bm.faces.new((r0[0], r1[(s + 1) % segs], r1[s]))
        elif len(r1) == 1:
            for s in range(segs):
                bm.faces.new((r0[s], r0[(s + 1) % segs], r1[0]))
        else:
            for s in range(segs):
                ns = (s + 1) % segs
                bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new("Planter_Ceramic_Pot")
    bm.to_mesh(mesh)
    bm.free()
    pot = bpy.data.objects.new("Planter_Ceramic_Pot", mesh)
    bpy.context.collection.objects.link(pot)
    pot.parent = planter
    _apply_box_uv(pot, scale=1.0)
    for p in pot.data.polygons:
        p.use_smooth = True
    pot.data.materials.append(mats["ceramic_matte"])
    pot["bake_ao"] = True

    # Soil mound
    add_cylinder("Planter_Soil", (px, 0.425, pz), 0.136, 0.136, 0.02, mats["soil"], parent=planter, segments=20)

    # Indoor Ficus / Olive tree trunk & sculptural branches + leaves
    trunk_specs = [
        (0.0, 0.0, 0.85, 5, -6),
        (-0.04, 0.03, 1.15, -7, 8),
        (0.03, -0.03, 0.65, 10, 9),
    ]
    for b_idx, (ox, oz, h, tx, tz) in enumerate(trunk_specs):
        bx, bz = px + ox, pz + oz
        add_cylinder(
            f"Planter_Tree_Stem_{b_idx+1}",
            (bx, 0.42 + h * 0.5, bz),
            0.010, 0.019, h,
            mats["bark"],
            parent=planter,
            segments=10,
            rot_euler_deg=(tx, 0, tz),
        )
        # Canopy leaf clusters
        for l_idx in range(14):
            t = 0.38 + l_idx * 0.046
            ly = 0.42 + h * t
            ang = (l_idx * 137.5 + b_idx * 72) * math.pi / 180.0
            rad = 0.03 + 0.06 * ((l_idx % 3) / 2.0)
            lx = bx + math.cos(ang) * rad
            lz = bz + math.sin(ang) * rad
            leaf_mat = mats["foliage_a"] if l_idx % 2 == 0 else mats["foliage_b"]
            add_leaf_blade(
                f"Planter_Leaf_{b_idx}_{l_idx}",
                (lx, ly, lz),
                0.19, 0.11,
                leaf_mat,
                parent=planter,
                rot_euler_deg=(-22 - (l_idx % 4) * 8, 0, ang * 180 / math.pi),
            )
    return planter


def build_rug_and_spa_bench(root, mats):
    """Build center-showroom woven area rug (Z in [1.40, 2.70]) and opposite-left spa bench."""
    props = bpy.data.objects.new("Showroom_Props_Furnishing", None)
    bpy.context.collection.objects.link(props)
    props.parent = root

    # 1. Woven Textured Area Rug (1.90m x 1.30m x 0.012m) — completely clear of Z in [-0.24, 1.0]
    add_box(
        "Showroom_Woven_Rug",
        (-1.05, 0.85, 0.0, 0.012, 1.40, 2.70),
        mats["woven_rug"],
        parent=props,
        subdiv_cuts=4,
        bevel_width=0.004,
        uv_scale=0.8,
        bake_ao=True,
    )

    # 2. Opposite-Left Sculptural Spa Bench (X in [-2.30, -1.30], Z in [3.78, 4.20], Y in [0.0, 0.43])
    bench = bpy.data.objects.new("Spa_Bench_Assembly", None)
    bpy.context.collection.objects.link(bench)
    bench.parent = props
    # Top travertine slab
    add_box("SpaBench_Top", (-2.30, -1.30, 0.39, 0.43, 3.78, 4.20), mats["travertine"], parent=bench, bevel_width=0.005, uv_scale=0.625, bake_ao=True)
    # 4 white-oak architectural legs
    for lx in (-2.24, -1.36):
        for lz in (3.84, 4.14):
            add_box(f"SpaBench_Leg_{int(abs(lx)*100)}_{int(lz*100)}", (lx - 0.024, lx + 0.024, 0.0, 0.39, lz - 0.024, lz + 0.024), mats["oak"], parent=bench, bevel_width=0.003, uv_scale=1.0, bake_ao=True)
    # Lower slatted oak shelf
    for s_i, sz in enumerate([3.88, 3.95, 4.02, 4.09]):
        add_box(f"SpaBench_Slat_{s_i+1}", (-2.22, -1.38, 0.14, 0.16, sz - 0.02, sz + 0.02), mats["oak"], parent=bench, uv_scale=1.0)
    # Rolled towels & ceramic tray on top of bench
    add_cylinder("SpaBench_Towel_Roll_1", (-1.55, 0.475, 3.98), 0.045, 0.045, 0.28, mats["towel_ivory"], parent=bench, rot_euler_deg=(90, 0, 0), uv_scale=2.2)
    add_cylinder("SpaBench_Towel_Roll_2", (-1.66, 0.475, 3.98), 0.045, 0.045, 0.28, mats["towel_taupe"], parent=bench, rot_euler_deg=(90, 0, 0), uv_scale=2.2)
    add_cylinder("SpaBench_Vessel", (-2.05, 0.505, 3.96), 0.048, 0.058, 0.15, mats["black_steel"], parent=bench, segments=20)

    # 3. Minimalist Framed Architectural Plaster Artwork above Spa Bench (South Wall)
    art = bpy.data.objects.new("South_Wall_Artwork", None)
    bpy.context.collection.objects.link(art)
    art.parent = props
    ax0, ax1 = -2.18, -1.42
    ay0, ay1 = 0.92, 1.88
    az_wall = ROOM_Z_MAX
    add_box("Artwork_Frame_Top", (ax0, ax1, ay1 - 0.022, ay1, az_wall - 0.032, az_wall), mats["black_steel"], parent=art)
    add_box("Artwork_Frame_Bot", (ax0, ax1, ay0, ay0 + 0.022, az_wall - 0.032, az_wall), mats["black_steel"], parent=art)
    add_box("Artwork_Frame_L", (ax0, ax0 + 0.022, ay0 + 0.022, ay1 - 0.022, az_wall - 0.032, az_wall), mats["black_steel"], parent=art)
    add_box("Artwork_Frame_R", (ax1 - 0.022, ax1, ay0 + 0.022, ay1 - 0.022, az_wall - 0.032, az_wall), mats["black_steel"], parent=art)
    add_box("Artwork_Mat_Board", (ax0 + 0.022, ax1 - 0.022, ay0 + 0.022, ay1 - 0.022, az_wall - 0.012, az_wall), mats["towel_ivory"], parent=art, uv_scale=1.5)
    # Sculpted plaster relief inner canvas
    add_box("Artwork_Relief_Canvas", (ax0 + 0.11, ax1 - 0.11, ay0 + 0.12, ay1 - 0.12, az_wall - 0.018, az_wall - 0.011), mats["ceramic_matte"], parent=art, bevel_width=0.003, bake_ao=True)
    add_box("Artwork_Relief_Arch", (ax0 + 0.21, ax1 - 0.21, ay0 + 0.26, ay1 - 0.24, az_wall - 0.025, az_wall - 0.017), mats["travertine"], parent=art, bevel_width=0.004, uv_scale=1.2, bake_ao=True)
    return props


def build_semantic_anchors(root):
    """Create non-rendered Empty anchor nodes with metadata for Three.js / WebXR integration."""
    anchors = bpy.data.objects.new("Showroom_Semantic_Anchors", None)
    bpy.context.collection.objects.link(anchors)
    anchors.parent = root

    bounds_empty = bpy.data.objects.new("Anchor_Walkable_Bounds", None)
    bounds_empty.location = g2b(0.0, 0.0, 2.0)
    bounds_empty["walkable_bounds_json"] = json.dumps(WALKABLE_BOUNDS)
    bpy.context.collection.objects.link(bounds_empty)
    bounds_empty.parent = anchors

    win_empty = bpy.data.objects.new("Anchor_Window_Portal", None)
    win_empty.location = g2b(ROOM_X_MIN, 1.50, 2.20)
    win_empty["width_m"] = 2.70
    win_empty["height_m"] = 2.84
    bpy.context.collection.objects.link(win_empty)
    win_empty.parent = anchors

    vanity_empty = bpy.data.objects.new("Anchor_Vanity_Zone", None)
    vanity_empty.location = g2b(0.0, 0.0, ROOM_Z_MIN)
    bpy.context.collection.objects.link(vanity_empty)
    vanity_empty.parent = anchors


# ---------------------------------------------------------------------------
# Cycles Macro Vertex AO Baking (Grounds corners & contact shadows in VR too!)
# ---------------------------------------------------------------------------
def bake_macro_vertex_ao():
    """
    Bake Cycles raytraced Ambient Occlusion into vertex color attribute 'AO_VC'
    for all architectural surfaces tagged with bake_ao=True, lifted gently to
    [0.64, 1.00] so VR mode has soft architectural corner/contact shading while
    remaining clean alongside desktop N8AOPass.
    """
    t0 = time.time()
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = False
    scene.render.bake.target = "VERTEX_COLORS"

    # Hide transparent glass & LED meshes so daylight/AO rays pass through window & shower glass
    hidden_objs = []
    for obj in bpy.data.objects:
        if obj.type == "MESH" and ("Glass" in obj.name or "LED" in obj.name or "Diffuser" in obj.name):
            obj.hide_render = True
            hidden_objs.append(obj)

    baked_count = 0
    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or not obj.get("bake_ao"):
            continue
        mesh = obj.data
        ca = mesh.color_attributes.new(name="AO_VC", type="BYTE_COLOR", domain="CORNER")
        mesh.color_attributes.active_color = ca

        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        scene.view_layers[0].objects.active = obj
        bpy.ops.object.bake(type="AO")

        # Remap [0, 1] -> [0.64, 1.00] linear for subtle architectural contact/corner AO
        n_items = len(ca.data) * 4
        buf = np.empty(n_items, dtype=np.float32)
        ca.data.foreach_get("color", buf)
        buf = buf.reshape((-1, 4))
        ao_lum = np.clip(0.64 + 0.36 * buf[:, 0], 0.64, 1.0)
        buf[:, 0] = ao_lum
        buf[:, 1] = ao_lum
        buf[:, 2] = ao_lum
        buf[:, 3] = 1.0
        ca.data.foreach_set("color", buf.ravel())
        baked_count += 1

    for obj in hidden_objs:
        obj.hide_render = False

    # Ensure every mesh sharing a baked material has an AO_VC attribute for glTF/Three.js consistency
    baked_mats = {
        mat
        for obj in bpy.data.objects
        if obj.type == "MESH" and obj.get("bake_ao")
        for mat in obj.data.materials
    }
    for obj in bpy.data.objects:
        if obj.type != "MESH" or obj.get("bake_ao"):
            continue
        if any(m in baked_mats for m in obj.data.materials):
            ca = obj.data.color_attributes.new(name="AO_VC", type="BYTE_COLOR", domain="CORNER")
            obj.data.color_attributes.active_color = ca
            buf = np.ones(len(ca.data) * 4, dtype=np.float32)
            ca.data.foreach_set("color", buf)

    print(f"Baked Cycles macro vertex AO on {baked_count} architectural meshes in {time.time()-t0:.2f}s")


# ---------------------------------------------------------------------------
# Main Build & Export Pipeline
# ---------------------------------------------------------------------------
def build_and_export():
    t_start = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)

    # Unit setup: Metric meters
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0

    # Create Materials
    print("Synthesizing procedural PBR textures (Albedo, Roughness, Normal, Micro-AO)...")
    mats = {
        "travertine": create_pbr_material("MAT_Travertine_Floor", synth_travertine_floor),
        "porcelain": create_pbr_material("MAT_Porcelain_Tile_Wall", synth_porcelain_tile),
        "plaster": create_pbr_material("MAT_Limewash_Plaster", synth_limewash_plaster),
        "concrete": create_pbr_material("MAT_Courtyard_Concrete", synth_courtyard_concrete),
        "oak": create_pbr_material("MAT_White_Oak_Timber", synth_white_oak),
        "woven_rug": create_pbr_material("MAT_Woven_Rug", synth_woven_rug, sheen=0.65),
        "towel_ivory": create_pbr_material("MAT_Linen_Towel_Ivory", lambda: synth_waffle_linen(512, (0.91, 0.89, 0.85)), sheen=0.72),
        "towel_taupe": create_pbr_material("MAT_Linen_Towel_Taupe", lambda: synth_waffle_linen(512, (0.74, 0.69, 0.62)), sheen=0.72),
        "ceiling": create_pbr_material("MAT_Ceiling_Matte", base_color=(0.94, 0.93, 0.90), roughness=0.88),
        "baseboard": create_pbr_material("MAT_Baseboard_Limestone", base_color=(0.90, 0.89, 0.86), roughness=0.52),
        "black_steel": create_pbr_material("MAT_Matte_Black_Steel", base_color=(0.07, 0.075, 0.08), metallic=0.82, roughness=0.34),
        "brass": create_pbr_material("MAT_Brushed_Brass", base_color=(0.66, 0.50, 0.25), metallic=0.90, roughness=0.28),
        "glass": create_pbr_material("MAT_Architectural_Glass", base_color=(0.74, 0.88, 0.89), metallic=0.10, roughness=0.02, alpha=0.06, double_sided=True),
        "amber_glass": create_pbr_material("MAT_Amber_Glass", base_color=(0.45, 0.26, 0.12), metallic=0.05, roughness=0.14),
        "ceramic_matte": create_pbr_material("MAT_Stoneware_Ceramic", base_color=(0.82, 0.79, 0.74), roughness=0.55),
        "soil": create_pbr_material("MAT_Planter_Soil", base_color=(0.16, 0.13, 0.10), roughness=0.94),
        "bark": create_pbr_material("MAT_Tree_Bark", base_color=(0.30, 0.24, 0.18), roughness=0.84),
        "foliage_a": create_pbr_material("MAT_Foliage_Olive", base_color=(0.24, 0.38, 0.20), roughness=0.52, double_sided=True),
        "foliage_b": create_pbr_material("MAT_Foliage_Sage", base_color=(0.34, 0.47, 0.27), roughness=0.55, double_sided=True),
        "led_warm": create_pbr_material("MAT_Warm_LED_Cove", base_color=(1.0, 0.94, 0.84), roughness=0.25, emissive_color=(1.0, 0.91, 0.75), emissive_strength=1.45),
    }

    # Build Hierarchy
    root = bpy.data.objects.new("Showroom_Bathroom_Modern", None)
    bpy.context.collection.objects.link(root)

    print("Building 360-degree architectural showroom geometry...")
    build_architecture(root, mats)
    build_courtyard(root, mats)
    build_walkin_shower(root, mats)
    build_towel_rail(root, mats)
    build_sculptural_planter(root, mats)
    build_rug_and_spa_bench(root, mats)
    build_semantic_anchors(root)

    # Bake Cycles macro vertex AO
    bake_macro_vertex_ao()

    # Save reproducible .blend checkpoint
    os.makedirs(os.path.dirname(BLEND_OUT), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
    print(f"Saved Blender checkpoint: {BLEND_OUT}")

    # Export GLB
    os.makedirs(os.path.dirname(GLB_OUT), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_normals=True,
        export_texcoords=True,
        export_tangents=False,
        export_vertex_color="ACTIVE",
        export_lights=False,
        export_cameras=False,
        export_extras=True,
        export_unused_images=False,
        export_unused_textures=False,
    )

    size_bytes = os.path.getsize(GLB_OUT)
    # Inspect exported GLB summary
    with open(GLB_OUT, "rb") as f:
        header = f.read(20)
        json_len = struct.unpack("<I", header[12:16])[0]
        gltf_json = json.loads(f.read(json_len))

    summary = {
        "glb_path": GLB_OUT,
        "file_size_bytes": size_bytes,
        "file_size_mb": round(size_bytes / (1024 * 1024), 2),
        "nodes": len(gltf_json.get("nodes", [])),
        "meshes": len(gltf_json.get("meshes", [])),
        "materials": len(gltf_json.get("materials", [])),
        "images": len(gltf_json.get("images", [])),
        "walkable_bounds": WALKABLE_BOUNDS,
        "elapsed_sec": round(time.time() - t_start, 2),
    }
    print("EXPORT SUMMARY:", json.dumps(summary, indent=2))
    return summary


if __name__ == "__main__":
    # Redirect stdout/stderr to log file so headless launcher output is preserved
    log_f = open(LOG_OUT, "w", encoding="utf-8")
    sys.stdout = log_f
    sys.stderr = log_f
    try:
        build_and_export()
    except Exception as exc:
        import traceback
        traceback.print_exc()
        raise
    finally:
        log_f.flush()
        log_f.close()
