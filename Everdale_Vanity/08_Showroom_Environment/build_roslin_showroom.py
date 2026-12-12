"""
St. Paul(R) Roslin Showroom Environment Builder
----------------------------------------------
Procedural, deterministic Blender 5.3+ Python script that constructs an enclosed
360-degree bright architectural gallery bathroom showroom tailored specifically
to the St. Paul(R) Roslin Slim-Shaker Vanity Cabinet series (Deep Blue, Matte
White, Pearl Gray with Matte Black bar pulls):

- Crisp honed White Carrara Marble large-format floor tile
- Crisp Satin-White Architectural Plaster walls with Shaker Wainscoting & 150 mm
  sculpted gallery baseboard (kept clear along Z = -0.244 behind cabinet plinth)
- Signature Matte-Black Towel Ring + draped crisp white waffle towel right of vanity
- Framed minimalist monochrome print on North gallery wall
- Frameless Matte-Black Grid Walk-In Shower with crisp vertical alabaster subway tile
- Tall Black-Steel Casement Window with airy exterior white limestone terrace
- Ebonized Oak & Boucle gallery bench, matte-black towel ladder & slate flatweave rug
- Cycles-baked architectural vertex AO (`AO_VC`) + packed PBR textures

Exact glTF (+Y up, 1.0 unit = 1.0 meter) alignment:
- Floor top surface: Y = 0.000 m
- Vanity back wall face: Z = -0.244 m (matching Roslin_30/36/48 GLB Z_min = -0.2413 m)
- Center X: 0.000 m

Usage (headless):
    blender-launcher -b --python Everdale_Vanity/08_Showroom_Environment/build_roslin_showroom.py
"""

import json
import math
import os
import struct
import sys
import time
import bmesh
import bpy
import numpy as np

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import build_showroom as base_sr  # noqa: E402

REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
ROSLIN_BLEND_OUT = os.path.join(SCRIPT_DIR, "Showroom_Bathroom_Roslin.blend")
ROSLIN_GLB_OUT = os.path.join(
    REPO_ROOT, "everdale-configurator", "public", "models", "Showroom_Bathroom_Roslin.glb"
)
ROSLIN_LOG_OUT = os.path.join(SCRIPT_DIR, "build_roslin_showroom.log")

ROOM_X_MIN = base_sr.ROOM_X_MIN
ROOM_X_MAX = base_sr.ROOM_X_MAX
ROOM_Z_MIN = base_sr.ROOM_Z_MIN
ROOM_Z_MAX = base_sr.ROOM_Z_MAX
ROOM_Y_MIN = base_sr.ROOM_Y_MIN
ROOM_Y_MAX = 3.040
WALL_THICK = base_sr.WALL_THICK


# ---------------------------------------------------------------------------
# Roslin-Specific Procedural PBR Textures (Carrara Marble, Crisp Gallery White,
# White Vertical Subway Tile, Slate Flatweave Rug, Ebonized Oak)
# ---------------------------------------------------------------------------
def synth_carrara_marble_tile(size=768):
    """Honed White Carrara Marble 2x2 large-format floor tile grid (0.80m tiles)."""
    fbm1 = base_sr._tileable_fbm(size, octaves=5, base_freq=3, seed=811)
    fbm2 = base_sr._tileable_fbm(size, octaves=4, base_freq=7, seed=822)
    yy, xx = np.meshgrid(
        np.linspace(0, 1, size, endpoint=False),
        np.linspace(0, 1, size, endpoint=False),
        indexing="ij",
    )

    # Delicate diagonal wispy silver-gray marble veining
    diag = (xx * 1.6 + yy * 1.15 + fbm1 * 0.58 + fbm2 * 0.22) * 2.0 * math.pi
    vein_main = np.exp(-((np.sin(diag) * 2.6) ** 2)) * 0.16
    vein_sub = np.exp(-((np.sin(diag * 2.3 + fbm2 * 1.9) * 3.2) ** 2)) * 0.08
    vein = vein_main + vein_sub

    tx = (xx * 2.0) % 1.0
    ty = (yy * 2.0) % 1.0
    tile_id = np.floor(xx * 2.0) * 2.0 + np.floor(yy * 2.0)
    tile_tint = (np.sin(tile_id * 2.3 + 0.4) * 0.014).astype(np.float32)

    grout_w = 0.0068
    edge = np.minimum(np.minimum(tx, 1.0 - tx), np.minimum(ty, 1.0 - ty))
    grout_mask = np.clip(1.0 - edge / grout_w, 0.0, 1.0) ** 1.5
    bevel_mask = np.clip(1.0 - edge / (grout_w * 2.1), 0.0, 1.0)

    # Cool alabaster-carrara white (#F4F5F6) with cool-slate veining (#9DA4AE)
    base_r = 0.945 - 0.04 * fbm1 - vein * 0.95 + tile_tint
    base_g = 0.948 - 0.038 * fbm1 - vein * 0.92 + tile_tint
    base_b = 0.952 - 0.032 * fbm1 - vein * 0.86 + tile_tint

    grout_col = np.array([0.78, 0.79, 0.81], dtype=np.float32)
    alb = np.stack([base_r, base_g, base_b], axis=-1)
    alb = alb * (1.0 - grout_mask[:, :, None]) + grout_col[None, None, :] * grout_mask[:, :, None]

    # Satin honed marble polish
    rough = 0.22 + 0.10 * fbm2 + vein * 0.18
    rough = rough * (1.0 - grout_mask) + 0.80 * grout_mask

    height = 0.95 - 0.03 * fbm1 - 0.28 * bevel_mask - 0.42 * grout_mask
    normal = base_sr._height_to_normal(height, strength=1.8)
    ao = np.clip(1.0 - 0.22 * grout_mask, 0.72, 1.0)
    return alb, rough, normal, ao


def synth_gallery_plaster(size=512):
    """Crisp gallery matte white architectural drywall / mineral plaster (#F4F5F7)."""
    fbm_broad = base_sr._tileable_fbm(size, octaves=4, base_freq=3, seed=901)
    fbm_fine = base_sr._tileable_fbm(size, octaves=5, base_freq=12, seed=902)
    cloud = 0.6 * fbm_broad + 0.4 * fbm_fine

    r = 0.945 + 0.025 * (cloud - 0.5)
    g = 0.948 + 0.024 * (cloud - 0.5)
    b = 0.953 + 0.022 * (cloud - 0.5)
    alb = np.stack([r, g, b], axis=-1)

    rough = 0.82 + 0.08 * (fbm_fine - 0.5)
    height = 0.5 + 0.22 * fbm_broad + 0.18 * fbm_fine
    normal = base_sr._height_to_normal(height, strength=0.45)
    ao = np.clip(0.95 + 0.05 * cloud, 0.90, 1.0)
    return alb, rough, normal, ao


def synth_subway_tile_white(size=768):
    """Crisp stacked vertical architectural ceramic shower tiles (4x6 grid)."""
    fbm = base_sr._tileable_fbm(size, octaves=4, base_freq=6, seed=911)
    yy, xx = np.meshgrid(
        np.linspace(0, 1, size, endpoint=False),
        np.linspace(0, 1, size, endpoint=False),
        indexing="ij",
    )
    tx = (xx * 6.0) % 1.0
    ty = (yy * 3.0) % 1.0
    tile_id = np.floor(xx * 6.0) * 5.0 + np.floor(yy * 3.0)
    tile_var = (np.sin(tile_id * 1.9) * 0.015).astype(np.float32)

    edge_x = np.minimum(tx, 1.0 - tx)
    edge_y = np.minimum(ty, 1.0 - ty)
    edge = np.minimum(edge_x, edge_y)
    grout_mask = np.clip(1.0 - edge / 0.014, 0.0, 1.0) ** 1.4
    bevel_mask = np.clip(1.0 - edge / 0.032, 0.0, 1.0)

    r = 0.92 + 0.02 * fbm + tile_var
    g = 0.925 + 0.02 * fbm + tile_var
    b = 0.935 + 0.02 * fbm + tile_var
    alb = np.stack([r, g, b], axis=-1)
    grout = np.array([0.74, 0.76, 0.79], dtype=np.float32)
    alb = alb * (1.0 - grout_mask[:, :, None]) + grout[None, None, :] * grout_mask[:, :, None]

    rough = (0.18 + 0.06 * fbm) * (1.0 - grout_mask) + 0.80 * grout_mask
    height = 0.95 - 0.25 * bevel_mask - 0.42 * grout_mask
    normal = base_sr._height_to_normal(height, strength=1.9)
    ao = np.clip(1.0 - 0.24 * grout_mask, 0.72, 1.0)
    return alb, rough, normal, ao


def synth_charcoal_flatweave(size=512):
    """Architectural slate-charcoal & ivory ribbed Scandinavian flatweave rug."""
    fbm = base_sr._tileable_fbm(size, octaves=4, base_freq=8, seed=921)
    yy, xx = np.meshgrid(
        np.linspace(0, 1, size, endpoint=False),
        np.linspace(0, 1, size, endpoint=False),
        indexing="ij",
    )
    rib = 0.5 + 0.5 * np.sin(xx * 64.0 * 2.0 * math.pi)
    weft = 0.5 + 0.5 * np.sin(yy * 48.0 * 2.0 * math.pi)
    border = (
        (np.minimum(xx, 1.0 - xx) < 0.045) | (np.minimum(yy, 1.0 - yy) < 0.045)
    ).astype(np.float32)

    base = 0.24 + 0.05 * rib + 0.03 * weft + 0.04 * (fbm - 0.5) + border * 0.16
    alb = np.stack([base * 0.94, base * 0.97, base * 1.03], axis=-1)
    rough = np.full((size, size), 0.92, dtype=np.float32)
    height = 0.5 + 0.22 * rib + 0.16 * weft + 0.10 * fbm
    normal = base_sr._height_to_normal(height, strength=2.2)
    ao = np.clip(0.84 + 0.16 * rib, 0.75, 1.0)
    return alb, rough, normal, ao


def synth_ebonized_oak(size=512):
    """Smoked charcoal-espresso architectural oak veneer."""
    fbm = base_sr._tileable_fbm(size, octaves=5, base_freq=5, seed=931)
    yy, xx = np.meshgrid(
        np.linspace(0, 1, size, endpoint=False),
        np.linspace(0, 1, size, endpoint=False),
        indexing="ij",
    )
    grain = 0.5 + 0.5 * np.sin((xx * 18.0 + fbm * 2.1 + yy * 0.25) * 2.0 * math.pi)
    r = 0.18 + 0.05 * grain + 0.03 * (fbm - 0.5)
    g = 0.17 + 0.045 * grain + 0.025 * (fbm - 0.5)
    b = 0.16 + 0.04 * grain + 0.025 * (fbm - 0.5)
    alb = np.stack([r, g, b], axis=-1)
    rough = 0.44 + 0.12 * grain
    height = 0.55 + 0.25 * grain + 0.15 * fbm
    normal = base_sr._height_to_normal(height, strength=1.1)
    ao = np.clip(0.88 + 0.12 * grain, 0.80, 1.0)
    return alb, rough, normal, ao


# ---------------------------------------------------------------------------
# Roslin Architectural Assemblies
# ---------------------------------------------------------------------------
def build_roslin_architecture(root, mats):
    """Crisp gallery bathroom shell with shaker wainscoting & tall baseboards."""
    arch = bpy.data.objects.new("Roslin_Showroom_Architecture", None)
    bpy.context.collection.objects.link(arch)
    arch.parent = root

    # 1. Honed Carrara Marble Tile Floor (top strictly at Y = 0.0)
    base_sr.add_box(
        "Showroom_Floor",
        (ROOM_X_MIN, ROOM_X_MAX, -0.08, 0.0, ROOM_Z_MIN, ROOM_Z_MAX),
        mats["carrara_floor"],
        parent=arch,
        subdiv_cuts=12,
        uv_scale=0.625,
        bake_ao=True,
    )

    # 2. North (Vanity Back) Wall at Z = -0.244 — gallery white satin plaster
    base_sr.add_box(
        "Wall_North_Gallery_Plaster",
        (ROOM_X_MIN, ROOM_X_MAX, 0.0, ROOM_Y_MAX, ROOM_Z_MIN - WALL_THICK, ROOM_Z_MIN),
        mats["plaster"],
        parent=arch,
        subdiv_cuts=10,
        uv_scale=0.5,
        bake_ao=True,
    )

    # Crisp Shaker Wainscoting Panels & Chair Rail flanking vanity center bay
    # Center vanity zone X in [-0.74, 0.74] kept completely flush at Z = -0.244
    rail_y0, rail_y1 = 1.08, 1.13
    for side, (wx0, wx1) in [("L", (ROOM_X_MIN, -0.74)), ("R", (0.74, 1.54))]:
        # Chair rail molding
        base_sr.add_box(
            f"Wainscot_ChairRail_{side}",
            (wx0, wx1, rail_y0, rail_y1, ROOM_Z_MIN, ROOM_Z_MIN + 0.018),
            mats["trim_white"],
            parent=arch,
            bevel_width=0.003,
            bake_ao=True,
        )
        # Tall 150 mm gallery baseboard matching Roslin reference photo
        base_sr.add_box(
            f"Baseboard_North_{side}",
            (wx0, wx1, 0.0, 0.150, ROOM_Z_MIN, ROOM_Z_MIN + 0.016),
            mats["trim_white"],
            parent=arch,
            bevel_width=0.002,
            bake_ao=True,
        )

    # Wainscot vertical stiles along North Left wall (clear of vanity & towel ring)
    for idx, sx in enumerate([-2.50, -1.92, -1.34, -0.76, 1.38]):
        base_sr.add_box(
            f"Wainscot_Stile_North_{idx+1}",
            (sx - 0.032, sx + 0.032, 0.150, rail_y0, ROOM_Z_MIN, ROOM_Z_MIN + 0.011),
            mats["trim_white"],
            parent=arch,
            bake_ao=True,
        )

    # Architectural Matte-Black Gallery Accent Pilasters framing vanity wall
    for label, x_pos in [("L", -1.48), ("R", 1.48)]:
        base_sr.add_box(
            f"Wall_Reveal_Black_{label}",
            (x_pos - 0.007, x_pos + 0.007, 0.0, ROOM_Y_MAX, ROOM_Z_MIN - 0.002, ROOM_Z_MIN + 0.004),
            mats["matte_black"],
            parent=arch,
        )

    # 3. East (Right) Wall at X = +2.60 (White Vertical Subway Tile in wet zone)
    base_sr.add_box(
        "Wall_East_Shower_Tile_Lower",
        (ROOM_X_MAX, ROOM_X_MAX + WALL_THICK, 0.0, 1.08, ROOM_Z_MIN, 1.28),
        mats["subway_white"],
        parent=arch,
        subdiv_cuts=4,
        uv_scale=0.65,
        bake_ao=True,
    )
    base_sr.add_box(
        "Wall_East_Shower_Tile_Upper",
        (ROOM_X_MAX, ROOM_X_MAX + WALL_THICK, 1.50, ROOM_Y_MAX, ROOM_Z_MIN, 1.28),
        mats["subway_white"],
        parent=arch,
        subdiv_cuts=4,
        uv_scale=0.65,
        bake_ao=True,
    )
    base_sr.add_box(
        "Wall_East_Shower_Tile_NorthPier",
        (ROOM_X_MAX, ROOM_X_MAX + WALL_THICK, 1.08, 1.50, ROOM_Z_MIN, 0.22),
        mats["subway_white"],
        parent=arch,
        uv_scale=0.65,
        bake_ao=True,
    )
    base_sr.add_box(
        "Wall_East_Shower_Tile_SouthPier",
        (ROOM_X_MAX, ROOM_X_MAX + WALL_THICK, 1.08, 1.50, 0.82, 1.28),
        mats["subway_white"],
        parent=arch,
        uv_scale=0.65,
        bake_ao=True,
    )
    base_sr.add_box(
        "Shower_Niche_Backing",
        (ROOM_X_MAX + 0.10, ROOM_X_MAX + WALL_THICK, 1.06, 1.52, 0.20, 0.84),
        mats["subway_white"],
        parent=arch,
        uv_scale=0.65,
        bake_ao=True,
    )
    base_sr.add_box(
        "Shower_Niche_Bottom_Sill",
        (ROOM_X_MAX - 0.004, ROOM_X_MAX + 0.10, 1.065, 1.085, 0.21, 0.83),
        mats["carrara_floor"],
        parent=arch,
        uv_scale=0.625,
        bake_ao=True,
    )
    base_sr.add_box(
        "Shower_Niche_LED",
        (ROOM_X_MAX + 0.02, ROOM_X_MAX + 0.05, 1.485, 1.50, 0.24, 0.80),
        mats["led_gallery"],
        parent=arch,
    )

    # Dry East wall gallery plaster + baseboard/wainscoting
    base_sr.add_box(
        "Wall_East_Dry_Plaster",
        (ROOM_X_MAX, ROOM_X_MAX + WALL_THICK, 0.0, ROOM_Y_MAX, 1.28, ROOM_Z_MAX),
        mats["plaster"],
        parent=arch,
        subdiv_cuts=8,
        uv_scale=0.5,
        bake_ao=True,
    )
    base_sr.add_box(
        "Baseboard_East_Dry",
        (ROOM_X_MAX - 0.016, ROOM_X_MAX, 0.0, 0.150, 1.28, ROOM_Z_MAX),
        mats["trim_white"],
        parent=arch,
        bake_ao=True,
    )
    base_sr.add_box(
        "Wainscot_ChairRail_East",
        (ROOM_X_MAX - 0.018, ROOM_X_MAX, rail_y0, rail_y1, 1.28, ROOM_Z_MAX),
        mats["trim_white"],
        parent=arch,
        bake_ao=True,
    )

    # 4. West (Left) Wall at X = -2.60 with Architectural Black-Steel Casement Window
    win_z0, win_z1 = 0.78, 3.62
    win_y0, win_y1 = 0.16, 2.90
    base_sr.add_box(
        "Wall_West_North_Pier",
        (ROOM_X_MIN - WALL_THICK, ROOM_X_MIN, 0.0, ROOM_Y_MAX, ROOM_Z_MIN, win_z0),
        mats["plaster"],
        parent=arch,
        subdiv_cuts=4,
        uv_scale=0.5,
        bake_ao=True,
    )
    base_sr.add_box(
        "Wall_West_South_Pier",
        (ROOM_X_MIN - WALL_THICK, ROOM_X_MIN, 0.0, ROOM_Y_MAX, win_z1, ROOM_Z_MAX),
        mats["plaster"],
        parent=arch,
        subdiv_cuts=4,
        uv_scale=0.5,
        bake_ao=True,
    )
    base_sr.add_box(
        "Wall_West_Window_Apron",
        (ROOM_X_MIN - WALL_THICK, ROOM_X_MIN, 0.0, win_y0, win_z0, win_z1),
        mats["trim_white"],
        parent=arch,
        bake_ao=True,
    )
    base_sr.add_box(
        "Wall_West_Window_Header",
        (ROOM_X_MIN - WALL_THICK, ROOM_X_MIN, win_y1, ROOM_Y_MAX, win_z0, win_z1),
        mats["plaster"],
        parent=arch,
        uv_scale=0.5,
        bake_ao=True,
    )
    base_sr.add_box(
        "Baseboard_West_N",
        (ROOM_X_MIN, ROOM_X_MIN + 0.016, 0.0, 0.150, ROOM_Z_MIN, win_z0),
        mats["trim_white"],
        parent=arch,
    )
    base_sr.add_box(
        "Baseboard_West_S",
        (ROOM_X_MIN, ROOM_X_MIN + 0.016, 0.0, 0.150, win_z1, ROOM_Z_MAX),
        mats["trim_white"],
        parent=arch,
    )

    # Matte-Black Architectural Steel Window Grid
    win_grp = bpy.data.objects.new("Window_Black_Steel_Assembly", None)
    bpy.context.collection.objects.link(win_grp)
    win_grp.parent = arch
    fx0, fx1 = ROOM_X_MIN - 0.11, ROOM_X_MIN - 0.04
    base_sr.add_box("Window_Frame_Bot", (fx0, fx1, win_y0, win_y0 + 0.042, win_z0, win_z1), mats["matte_black"], parent=win_grp)
    base_sr.add_box("Window_Frame_Top", (fx0, fx1, win_y1 - 0.042, win_y1, win_z0, win_z1), mats["matte_black"], parent=win_grp)
    base_sr.add_box("Window_Frame_N", (fx0, fx1, win_y0, win_y1, win_z0, win_z0 + 0.042), mats["matte_black"], parent=win_grp)
    base_sr.add_box("Window_Frame_S", (fx0, fx1, win_y0, win_y1, win_z1 - 0.042, win_z1), mats["matte_black"], parent=win_grp)
    for idx, f_t in enumerate([0.25, 0.50, 0.75]):
        mz = win_z0 + f_t * (win_z1 - win_z0)
        base_sr.add_box(
            f"Window_Mullion_V_{idx+1}",
            (fx0 + 0.006, fx1 - 0.006, win_y0 + 0.042, win_y1 - 0.042, mz - 0.015, mz + 0.015),
            mats["matte_black"],
            parent=win_grp,
        )
    for idx, my in enumerate([0.85, 1.56, 2.26]):
        base_sr.add_box(
            f"Window_Transom_H_{idx+1}",
            (fx0 + 0.008, fx1 - 0.008, my - 0.013, my + 0.013, win_z0 + 0.042, win_z1 - 0.042),
            mats["matte_black"],
            parent=win_grp,
        )
    base_sr.add_box(
        "Window_Glass_Pane",
        (fx0 + 0.025, fx0 + 0.035, win_y0 + 0.042, win_y1 - 0.042, win_z0 + 0.042, win_z1 - 0.042),
        mats["glass"],
        parent=win_grp,
    )

    # 5. South (Opposite) Wall at Z = +4.356 with White Paneling
    base_sr.add_box(
        "Wall_South_Opposite",
        (ROOM_X_MIN, ROOM_X_MAX, 0.0, ROOM_Y_MAX, ROOM_Z_MAX, ROOM_Z_MAX + WALL_THICK),
        mats["plaster"],
        parent=arch,
        subdiv_cuts=10,
        uv_scale=0.5,
        bake_ao=True,
    )
    base_sr.add_box(
        "Baseboard_South",
        (ROOM_X_MIN, ROOM_X_MAX, 0.0, 0.150, ROOM_Z_MAX - 0.016, ROOM_Z_MAX),
        mats["trim_white"],
        parent=arch,
        bake_ao=True,
    )
    base_sr.add_box(
        "Wainscot_ChairRail_South",
        (ROOM_X_MIN, ROOM_X_MAX, rail_y0, rail_y1, ROOM_Z_MAX - 0.018, ROOM_Z_MAX),
        mats["trim_white"],
        parent=arch,
        bake_ao=True,
    )

    # 6. Ceiling Tray + Gallery White LED Cove
    ceil_grp = bpy.data.objects.new("Ceiling_Assembly", None)
    bpy.context.collection.objects.link(ceil_grp)
    ceil_grp.parent = arch
    base_sr.add_box(
        "Ceiling_Main_Plane",
        (ROOM_X_MIN - 0.1, ROOM_X_MAX + 0.1, ROOM_Y_MAX, ROOM_Y_MAX + 0.12, ROOM_Z_MIN - 0.1, ROOM_Z_MAX + 0.1),
        mats["ceiling"],
        parent=ceil_grp,
        subdiv_cuts=10,
        uv_scale=0.5,
        bake_ao=True,
    )
    inset = 0.24
    base_sr.add_box(
        "Ceiling_Floating_Tray",
        (ROOM_X_MIN + inset, ROOM_X_MAX - inset, 2.92, 2.98, ROOM_Z_MIN + inset, ROOM_Z_MAX - inset),
        mats["ceiling"],
        parent=ceil_grp,
        subdiv_cuts=8,
        bevel_width=0.008,
        uv_scale=0.5,
        bake_ao=True,
    )
    cove_in = inset + 0.02
    base_sr.add_box("Ceiling_Cove_LED_N", (ROOM_X_MIN + cove_in, ROOM_X_MAX - cove_in, 2.98, 2.995, ROOM_Z_MIN + cove_in, ROOM_Z_MIN + cove_in + 0.02), mats["led_gallery"], parent=ceil_grp)
    base_sr.add_box("Ceiling_Cove_LED_S", (ROOM_X_MIN + cove_in, ROOM_X_MAX - cove_in, 2.98, 2.995, ROOM_Z_MAX - cove_in - 0.02, ROOM_Z_MAX - cove_in), mats["led_gallery"], parent=ceil_grp)
    base_sr.add_box("Ceiling_Cove_LED_W", (ROOM_X_MIN + cove_in, ROOM_X_MIN + cove_in + 0.02, 2.98, 2.995, ROOM_Z_MIN + cove_in, ROOM_Z_MAX - cove_in), mats["led_gallery"], parent=ceil_grp)
    base_sr.add_box("Ceiling_Cove_LED_E", (ROOM_X_MAX - cove_in - 0.02, ROOM_X_MAX - cove_in, 2.98, 2.995, ROOM_Z_MIN + cove_in, ROOM_Z_MAX - cove_in), mats["led_gallery"], parent=ceil_grp)

    dl_coords = [(-1.45, 0.70), (1.45, 0.70), (-1.45, 2.10), (1.45, 2.10), (-1.45, 3.50), (1.45, 3.50)]
    for idx, (dx, dz) in enumerate(dl_coords):
        base_sr.add_cylinder(f"Downlight_Bezel_{idx+1:02d}", (dx, 2.918, dz), 0.062, 0.062, 0.008, mats["matte_black"], parent=ceil_grp, segments=24)
        base_sr.add_cylinder(f"Downlight_Diffuser_{idx+1:02d}", (dx, 2.921, dz), 0.046, 0.046, 0.006, mats["led_gallery"], parent=ceil_grp, segments=20)

    return arch


def build_roslin_matte_black_shower(root, mats):
    """Matte-black grid & glass walk-in shower with dark rainfall fixtures."""
    shower = bpy.data.objects.new("Roslin_WalkIn_Shower", None)
    bpy.context.collection.objects.link(shower)
    shower.parent = root

    sx0, sx1 = 1.62, ROOM_X_MAX
    sz0, sz1 = ROOM_Z_MIN, 1.24

    base_sr.add_box("Shower_Curb_West", (sx0 - 0.03, sx0 + 0.03, 0.0, 0.055, sz0, sz1 + 0.03), mats["carrara_floor"], parent=shower, bevel_width=0.005, uv_scale=0.625, bake_ao=True)
    base_sr.add_box("Shower_Curb_South", (sx0 + 0.03, 2.14, 0.0, 0.055, sz1 - 0.03, sz1 + 0.03), mats["carrara_floor"], parent=shower, bevel_width=0.005, uv_scale=0.625, bake_ao=True)
    base_sr.add_box("Shower_Linear_Drain", (2.40, 2.47, 0.001, 0.004, 0.06, 0.94), mats["matte_black"], parent=shower)

    base_sr.add_box("Shower_Glass_West", (sx0 - 0.005, sx0 + 0.005, 0.055, 2.30, sz0 + 0.005, sz1), mats["glass"], parent=shower)
    base_sr.add_box("Shower_Glass_Return", (sx0 + 0.005, 2.12, 0.055, 2.30, sz1 - 0.005, sz1 + 0.005), mats["glass"], parent=shower)

    # Full matte-black perimeter enclosure channels + mid horizontal grid bar
    base_sr.add_box("Shower_Frame_Floor_W", (sx0 - 0.012, sx0 + 0.012, 0.055, 0.080, sz0, sz1 + 0.012), mats["matte_black"], parent=shower)
    base_sr.add_box("Shower_Frame_Top_W", (sx0 - 0.012, sx0 + 0.012, 2.28, 2.31, sz0, sz1 + 0.012), mats["matte_black"], parent=shower)
    base_sr.add_box("Shower_Frame_Corner_V", (sx0 - 0.013, sx0 + 0.013, 0.055, 2.31, sz1 - 0.013, sz1 + 0.013), mats["matte_black"], parent=shower)
    base_sr.add_box("Shower_Frame_Wall_N", (sx0 - 0.012, sx0 + 0.012, 0.055, 2.31, sz0, sz0 + 0.020), mats["matte_black"], parent=shower)
    base_sr.add_box("Shower_Frame_Floor_S", (sx0 - 0.012, 2.125, 0.055, 0.080, sz1 - 0.012, sz1 + 0.012), mats["matte_black"], parent=shower)
    base_sr.add_box("Shower_Frame_Top_S", (sx0 - 0.012, 2.125, 2.28, 2.31, sz1 - 0.012, sz1 + 0.012), mats["matte_black"], parent=shower)
    base_sr.add_box("Shower_Frame_End_S", (2.105, 2.125, 0.055, 2.31, sz1 - 0.012, sz1 + 0.012), mats["matte_black"], parent=shower)
    base_sr.add_box("Shower_Grid_H_West", (sx0 - 0.009, sx0 + 0.009, 1.16, 1.18, sz0, sz1), mats["matte_black"], parent=shower)
    base_sr.add_cylinder("Shower_Stabilizer_Bar", (2.10, 2.295, sz1), 0.009, 0.009, 0.98, mats["matte_black"], parent=shower, rot_euler_deg=(0, 90, 0))

    # Matte-Black Thermostatic Plate & Square Rainfall Head
    base_sr.add_box("Shower_Mixer_Plate", (ROOM_X_MAX - 0.008, ROOM_X_MAX, 1.08, 1.24, 0.44, 0.58), mats["matte_black"], parent=shower, bevel_width=0.002)
    base_sr.add_cylinder("Shower_Mixer_Dial", (ROOM_X_MAX - 0.025, 1.13, 0.51), 0.020, 0.020, 0.036, mats["matte_black"], parent=shower, rot_euler_deg=(0, 90, 0))
    base_sr.add_cylinder("Shower_Mixer_Lever", (ROOM_X_MAX - 0.025, 1.20, 0.51), 0.014, 0.014, 0.042, mats["matte_black"], parent=shower, rot_euler_deg=(0, 90, 0))
    base_sr.add_cylinder("Shower_Arm_Wall", (2.36, 2.26, 0.51), 0.011, 0.011, 0.48, mats["matte_black"], parent=shower, rot_euler_deg=(0, 90, 0))
    base_sr.add_cylinder("Shower_Arm_Drop", (2.13, 2.22, 0.51), 0.011, 0.011, 0.08, mats["matte_black"], parent=shower)
    base_sr.add_box("Shower_Rain_Head_Sq", (2.00, 2.26, 2.16, 2.18, 0.38, 0.64), mats["matte_black"], parent=shower, bevel_width=0.002)
    return shower


def build_roslin_towel_ring_and_art(root, mats):
    """Add signature Matte-Black Towel Ring + crisp white waffle towel right of vanity, plus framed print on left."""
    acc = bpy.data.objects.new("Roslin_North_Wall_Accents", None)
    bpy.context.collection.objects.link(acc)
    acc.parent = root

    # 1. Matte-Black Wall Towel Ring (X = +0.88, Y = 1.10, Z = -0.22)
    tx, ty, tz_wall = 0.88, 1.10, ROOM_Z_MIN
    base_sr.add_cylinder("TowelRing_Backplate", (tx, ty, tz_wall + 0.008), 0.026, 0.026, 0.016, mats["matte_black"], parent=acc, rot_euler_deg=(90, 0, 0))
    base_sr.add_cylinder("TowelRing_Standoff", (tx, ty, tz_wall + 0.026), 0.010, 0.010, 0.024, mats["matte_black"], parent=acc, rot_euler_deg=(90, 0, 0))

    # Build torus ring in glTF X-Y plane
    bm = bmesh.new()
    major_r, minor_r = 0.095, 0.0075
    n_maj, n_min = 32, 12
    ring_verts = []
    for i in range(n_maj):
        u = (i / n_maj) * 2.0 * math.pi
        cx = tx + math.cos(u) * major_r
        cy = (ty - major_r + 0.012) + math.sin(u) * major_r
        loop = []
        for j in range(n_min):
            v = (j / n_min) * 2.0 * math.pi
            rx = cx + math.cos(u) * math.cos(v) * minor_r
            ry = cy + math.sin(u) * math.cos(v) * minor_r
            rz = (tz_wall + 0.038) + math.sin(v) * minor_r
            loop.append(bm.verts.new(base_sr.g2b(rx, ry, rz)))
        ring_verts.append(loop)
    for i in range(n_maj):
        ni = (i + 1) % n_maj
        for j in range(n_min):
            nj = (j + 1) % n_min
            bm.faces.new((ring_verts[i][j], ring_verts[ni][j], ring_verts[ni][nj], ring_verts[i][nj]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new("TowelRing_MatteBlack")
    bm.to_mesh(mesh)
    bm.free()
    ring_obj = bpy.data.objects.new("TowelRing_MatteBlack", mesh)
    bpy.context.collection.objects.link(ring_obj)
    ring_obj.parent = acc
    for p in ring_obj.data.polygons:
        p.use_smooth = True
    ring_obj.data.materials.append(mats["matte_black"])

    # Hanging white waffle hand towel draped over ring bottom
    ring_bot_y = ty - 2 * major_r + 0.018
    base_sr.add_box("HandTowel_Front", (tx - 0.085, tx + 0.085, ring_bot_y - 0.28, ring_bot_y, tz_wall + 0.022, tz_wall + 0.036), mats["towel_white"], parent=acc, bevel_width=0.005, uv_scale=2.5, bake_ao=True)
    base_sr.add_box("HandTowel_Back", (tx - 0.082, tx + 0.082, ring_bot_y - 0.25, ring_bot_y, tz_wall + 0.040, tz_wall + 0.052), mats["towel_white"], parent=acc, bevel_width=0.005, uv_scale=2.5, bake_ao=True)

    # 2. Framed Minimalist Gallery Artwork (Left of Vanity: X = -1.12, Y = 1.48)
    ax0, ax1, ay0, ay1 = -1.36, -0.88, 1.24, 1.84
    base_sr.add_box("NorthArt_Frame_Top", (ax0, ax1, ay1 - 0.018, ay1, tz_wall, tz_wall + 0.026), mats["matte_black"], parent=acc)
    base_sr.add_box("NorthArt_Frame_Bot", (ax0, ax1, ay0, ay0 + 0.018, tz_wall, tz_wall + 0.026), mats["matte_black"], parent=acc)
    base_sr.add_box("NorthArt_Frame_L", (ax0, ax0 + 0.018, ay0 + 0.018, ay1 - 0.018, tz_wall, tz_wall + 0.026), mats["matte_black"], parent=acc)
    base_sr.add_box("NorthArt_Frame_R", (ax1 - 0.018, ax1, ay0 + 0.018, ay1 - 0.018, tz_wall, tz_wall + 0.026), mats["matte_black"], parent=acc)
    base_sr.add_box("NorthArt_MatBoard", (ax0 + 0.018, ax1 - 0.018, ay0 + 0.018, ay1 - 0.018, tz_wall, tz_wall + 0.010), mats["trim_white"], parent=acc)
    base_sr.add_box("NorthArt_Relief", (ax0 + 0.11, ax1 - 0.11, ay0 + 0.12, ay1 - 0.12, tz_wall + 0.010, tz_wall + 0.018), mats["ebonized_oak"], parent=acc, bevel_width=0.003)
    return acc


def build_roslin_south_wall_and_furnishings(root, mats):
    """Slate flatweave rug, matte-black towel rail, ebonized oak & boucle bench."""
    props = bpy.data.objects.new("Roslin_Furnishings", None)
    bpy.context.collection.objects.link(props)
    props.parent = root

    # 1. Slate Charcoal Flatweave Rug (Z in [1.45, 2.75], clear of cabinet front)
    base_sr.add_box(
        "Showroom_Woven_Rug",
        (-1.05, 0.90, 0.0, 0.010, 1.45, 2.75),
        mats["slate_rug"],
        parent=props,
        subdiv_cuts=4,
        bevel_width=0.004,
        uv_scale=0.85,
        bake_ao=True,
    )

    # 2. Opposite-Left Ebonized Oak & Carrara Bench + Boucle Cushion (Z in [3.78, 4.20])
    bench = bpy.data.objects.new("Gallery_Bench_Assembly", None)
    bpy.context.collection.objects.link(bench)
    bench.parent = props
    base_sr.add_box("Bench_Marble_Top", (-2.30, -1.30, 0.39, 0.43, 3.78, 4.20), mats["carrara_floor"], parent=bench, bevel_width=0.005, uv_scale=0.625, bake_ao=True)
    for lx in (-2.24, -1.36):
        for lz in (3.84, 4.14):
            base_sr.add_box(f"Bench_Leg_{int(abs(lx)*100)}_{int(lz*100)}", (lx - 0.024, lx + 0.024, 0.0, 0.39, lz - 0.024, lz + 0.024), mats["ebonized_oak"], parent=bench, bevel_width=0.003, uv_scale=1.0, bake_ao=True)
    for s_i, sz in enumerate([3.88, 3.95, 4.02, 4.09]):
        base_sr.add_box(f"Bench_Slat_{s_i+1}", (-2.22, -1.38, 0.14, 0.16, sz - 0.02, sz + 0.02), mats["ebonized_oak"], parent=bench, uv_scale=1.0)
    base_sr.add_cylinder("Bench_Towel_Roll_1", (-1.55, 0.475, 3.98), 0.045, 0.045, 0.28, mats["towel_white"], parent=bench, rot_euler_deg=(90, 0, 0), uv_scale=2.2)
    base_sr.add_cylinder("Bench_Towel_Roll_2", (-1.66, 0.475, 3.98), 0.045, 0.045, 0.28, mats["towel_slate"], parent=bench, rot_euler_deg=(90, 0, 0), uv_scale=2.2)
    base_sr.add_cylinder("Bench_Black_Vessel", (-2.05, 0.505, 3.96), 0.046, 0.055, 0.15, mats["matte_black"], parent=bench, segments=20)

    # 3. Matte-Black Heated Towel Rail on South Wall (X = -0.45, Z = 4.356)
    rail = bpy.data.objects.new("MatteBlack_Towel_Rail", None)
    bpy.context.collection.objects.link(rail)
    rail.parent = props
    rx, rw, rz_wall = -0.45, 0.56, ROOM_Z_MAX
    rz_bar = rz_wall - 0.085
    for side, x_off in [("L", rx - rw * 0.5), ("R", rx + rw * 0.5)]:
        base_sr.add_cylinder(f"SouthRail_Post_{side}", (x_off, 1.24, rz_bar), 0.015, 0.015, 1.04, mats["matte_black"], parent=rail, segments=16)
        for by in (0.78, 1.70):
            base_sr.add_cylinder(f"SouthRail_Mount_{side}_{int(by*100)}", (x_off, by, rz_wall - 0.042), 0.012, 0.012, 0.085, mats["matte_black"], parent=rail, rot_euler_deg=(90, 0, 0))
    for i, by in enumerate([0.76, 0.88, 1.00, 1.22, 1.34, 1.60, 1.70]):
        base_sr.add_cylinder(f"SouthRail_Bar_{i+1:02d}", (rx, by, rz_bar), 0.010, 0.010, rw, mats["matte_black"], parent=rail, rot_euler_deg=(0, 90, 0))
    base_sr.add_box("South_Towel_Upper", (rx - 0.20, rx + 0.08, 1.06, 1.35, rz_bar - 0.022, rz_bar + 0.018), mats["towel_white"], parent=rail, bevel_width=0.006, uv_scale=2.2)
    base_sr.add_box("South_Towel_Lower", (rx - 0.04, rx + 0.22, 0.66, 0.89, rz_bar - 0.022, rz_bar + 0.018), mats["towel_slate"], parent=rail, bevel_width=0.006, uv_scale=2.2)
    return props


def build_and_export_roslin():
    t_start = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)

    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0

    print("Synthesizing Roslin Gallery PBR textures (Carrara Marble, Crisp Plaster, White Subway Tile, Slate Rug)...")
    mats = {
        "carrara_floor": base_sr.create_pbr_material("MAT_Roslin_Carrara_Floor", synth_carrara_marble_tile),
        "plaster": base_sr.create_pbr_material("MAT_Roslin_Gallery_Plaster", synth_gallery_plaster),
        "subway_white": base_sr.create_pbr_material("MAT_Roslin_Subway_White", synth_subway_tile_white),
        "slate_rug": base_sr.create_pbr_material("MAT_Roslin_Slate_Rug", synth_charcoal_flatweave, sheen=0.70),
        "ebonized_oak": base_sr.create_pbr_material("MAT_Roslin_Ebonized_Oak", synth_ebonized_oak),
        "concrete": base_sr.create_pbr_material("MAT_Roslin_Terrace_Limestone", synth_gallery_plaster),
        "oak": base_sr.create_pbr_material("MAT_Roslin_Courtyard_Slate", synth_ebonized_oak),
        "trim_white": base_sr.create_pbr_material("MAT_Roslin_Trim_White", base_color=(0.955, 0.958, 0.962), roughness=0.38),
        "ceiling": base_sr.create_pbr_material("MAT_Roslin_Ceiling", base_color=(0.965, 0.968, 0.972), roughness=0.88),
        "matte_black": base_sr.create_pbr_material("MAT_Roslin_Matte_Black", base_color=(0.06, 0.065, 0.072), metallic=0.65, roughness=0.42),
        "glass": base_sr.create_pbr_material("MAT_Roslin_Glass", base_color=(0.82, 0.90, 0.94), metallic=0.08, roughness=0.02, alpha=0.06, double_sided=True),
        "towel_white": base_sr.create_pbr_material("MAT_Roslin_Towel_White", lambda: base_sr.synth_waffle_linen(512, (0.95, 0.96, 0.97)), sheen=0.76),
        "towel_slate": base_sr.create_pbr_material("MAT_Roslin_Towel_Slate", lambda: base_sr.synth_waffle_linen(512, (0.64, 0.67, 0.72)), sheen=0.74),
        "ceramic_matte": base_sr.create_pbr_material("MAT_Roslin_Ceramic_White", base_color=(0.93, 0.93, 0.94), roughness=0.45),
        "soil": base_sr.create_pbr_material("MAT_Roslin_Soil", base_color=(0.14, 0.12, 0.10), roughness=0.94),
        "bark": base_sr.create_pbr_material("MAT_Roslin_Bark", base_color=(0.24, 0.21, 0.18), roughness=0.82),
        "foliage_a": base_sr.create_pbr_material("MAT_Roslin_Foliage_Sage", base_color=(0.28, 0.42, 0.31), roughness=0.50, double_sided=True),
        "foliage_b": base_sr.create_pbr_material("MAT_Roslin_Foliage_Eucalyptus", base_color=(0.38, 0.50, 0.42), roughness=0.52, double_sided=True),
        "led_gallery": base_sr.create_pbr_material("MAT_Roslin_Gallery_LED", base_color=(0.97, 0.98, 1.0), roughness=0.22, emissive_color=(0.96, 0.97, 1.0), emissive_strength=1.35),
    }

    root = bpy.data.objects.new("Showroom_Bathroom_Roslin", None)
    bpy.context.collection.objects.link(root)

    print("Building 360-degree Roslin Gallery architectural showroom...")
    build_roslin_architecture(root, mats)
    base_sr.build_courtyard(root, mats)
    build_roslin_matte_black_shower(root, mats)
    build_roslin_towel_ring_and_art(root, mats)
    base_sr.build_sculptural_planter(root, mats)
    build_roslin_south_wall_and_furnishings(root, mats)
    base_sr.build_semantic_anchors(root)

    base_sr.bake_macro_vertex_ao()

    os.makedirs(os.path.dirname(ROSLIN_BLEND_OUT), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=ROSLIN_BLEND_OUT)
    print(f"Saved Blender checkpoint: {ROSLIN_BLEND_OUT}")

    os.makedirs(os.path.dirname(ROSLIN_GLB_OUT), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=ROSLIN_GLB_OUT,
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

    size_bytes = os.path.getsize(ROSLIN_GLB_OUT)
    with open(ROSLIN_GLB_OUT, "rb") as f:
        header = f.read(20)
        json_len = struct.unpack("<I", header[12:16])[0]
        gltf_json = json.loads(f.read(json_len))

    summary = {
        "glb_path": ROSLIN_GLB_OUT,
        "file_size_mb": round(size_bytes / (1024 * 1024), 2),
        "nodes": len(gltf_json.get("nodes", [])),
        "meshes": len(gltf_json.get("meshes", [])),
        "materials": len(gltf_json.get("materials", [])),
        "images": len(gltf_json.get("images", [])),
        "elapsed_sec": round(time.time() - t_start, 2),
    }
    print("ROSLIN EXPORT SUMMARY:", json.dumps(summary, indent=2))
    return summary


if __name__ == "__main__":
    log_f = open(ROSLIN_LOG_OUT, "w", encoding="utf-8")
    sys.stdout = log_f
    sys.stderr = log_f
    try:
        build_and_export_roslin()
    except Exception:
        import traceback
        traceback.print_exc()
        raise
    finally:
        log_f.flush()
        log_f.close()
