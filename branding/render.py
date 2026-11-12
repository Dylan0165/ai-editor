"""Render the AI Editor brand assets from logo.blend.

Usage:
    blender -b branding/logo.blend -P branding/render.py
    blender -b -P branding/render.py

Outputs:
    branding/logo-1024.png        transparent 1024 x 1024 app icon
    branding/logo-lockup-1600.png transparent 1600 x 480 horizontal lockup

Optional flags after "--":
    --samples N    override the Cycles CPU sample count (default 88)
    --only icon|lockup   render only one asset
"""
from __future__ import annotations

import bpy
import sys
import time
from pathlib import Path

BRAND = Path(__file__).resolve().parent
BLEND_PATH = BRAND / "logo.blend"

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
samples = 88
only = None
i = 0
while i < len(args):
    if args[i] == "--samples" and i + 1 < len(args):
        samples = int(args[i + 1])
        i += 2
    elif args[i] == "--only" and i + 1 < len(args):
        only = args[i + 1]
        i += 2
    else:
        i += 1

# Make the script usable both with and without a .blend on the command line.
if not bpy.data.filepath:
    if not BLEND_PATH.exists():
        raise FileNotFoundError(f"Missing scene: {BLEND_PATH}")
    bpy.ops.wm.open_mainfile(filepath=str(BLEND_PATH))

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = samples
scene.cycles.use_denoising = True
scene.cycles.denoiser = "OPENIMAGEDENOISE"
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.025
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.color_depth = "8"
scene.render.resolution_percentage = 100
scene.render.use_persistent_data = True

try:
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
except Exception:
    pass

mark_root = bpy.data.objects["MarkRoot"]
word_coll = bpy.data.collections["AI_Editor_Wordmark"]
icon_cam = bpy.data.objects["CAM_Icon_1024"]
lockup_cam = bpy.data.objects["CAM_Lockup_1600"]


def render_icon():
    scene.camera = icon_cam
    mark_root.location = (0.0, 0.0, 0.0)
    mark_root.scale = (1.0, 1.0, 1.0)
    word_coll.hide_render = True
    scene.render.resolution_x = 1024
    scene.render.resolution_y = 1024
    scene.render.filepath = str(BRAND / "logo-1024.png")
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"ICON_RENDER {time.time() - t0:.1f}s -> {scene.render.filepath}")


def render_lockup():
    scene.camera = lockup_cam
    mark_root.location = (-0.95584, 0.0, 0.0)
    mark_root.scale = (0.6888889, 0.6888889, 0.6888889)
    word_coll.hide_render = False
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 480
    scene.render.filepath = str(BRAND / "logo-lockup-1600.png")
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"LOCKUP_RENDER {time.time() - t0:.1f}s -> {scene.render.filepath}")


if only != "lockup":
    render_icon()
if only != "icon":
    render_lockup()

print("DONE")
