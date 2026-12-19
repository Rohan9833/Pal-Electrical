#!/usr/bin/env python3
"""Generate Android launcher icons + splash from the final Pal logo.

Source is base64 text (client/assets/logo-1024.jpg.b64) so the logo can
live in git through text-only pushes; this runs in CI before Gradle.
"""
import base64
import io
import os

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, "android/app/src/main/res")

with open(os.path.join(HERE, "assets/logo-1024.jpg.b64")) as f:
    logo = Image.open(io.BytesIO(base64.b64decode(f.read()))).convert("RGB")


def save(img, path):
    img.save(path, "PNG")
    print("wrote", os.path.relpath(path, HERE), img.size)


for density, legacy, fg in [
    ("mdpi", 48, 108), ("hdpi", 72, 162), ("xhdpi", 96, 216),
    ("xxhdpi", 144, 324), ("xxxhdpi", 192, 432),
]:
    d = os.path.join(RES, f"mipmap-{density}")
    save(logo.resize((legacy, legacy), Image.LANCZOS), os.path.join(d, "ic_launcher.png"))
    save(logo.resize((legacy, legacy), Image.LANCZOS), os.path.join(d, "ic_launcher_round.png"))
    # adaptive foreground: logo at 76% on white so the mask never crops text
    inner = fg * 76 // 100
    canvas = Image.new("RGB", (fg, fg), "white")
    canvas.paste(logo.resize((inner, inner), Image.LANCZOS), ((fg - inner) // 2, (fg - inner) // 2))
    save(canvas, os.path.join(d, "ic_launcher_foreground.png"))

# splash screens: logo centred on white at existing dimensions
for name in sorted(os.listdir(RES)):
    path = os.path.join(RES, name, "splash.png")
    if name.startswith("drawable") and os.path.exists(path):
        w, h = Image.open(path).size
        size = min(w, h) * 55 // 100
        canvas = Image.new("RGB", (w, h), "white")
        canvas.paste(logo.resize((size, size), Image.LANCZOS), ((w - size) // 2, (h - size) // 2))
        save(canvas, path)

print("Android icons + splash generated from final logo")
