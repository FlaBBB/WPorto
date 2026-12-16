#!/usr/bin/env python3
"""Upscale the printed plates with Kandinsky ImageSR 2.0 on Modal.

The plates are flat spot inks, so a super-resolution model has an easy job:
it has to keep the hard edges and the screen-print linework, not invent
texture. Kandinsky's x2 pipeline (MIT, BF16 transformer + FLUX VAE) preserves
both, and runs on one L4.

    /home/FlaB/tmp/qwen-fusal-modal/.venv/bin/modal run scripts/upscale_kandinsky.py
    ... --only work-jmc          # one plate
    ... --factor 2 --creativity 4

Results land in art-incoming/upscaled/<name>.webp. The public files are then
cropped and re-encoded by hand; this script only produces the 2x source.
"""
from __future__ import annotations

import io
from pathlib import Path

import modal

APP = modal.App("wporto-upscale")
VOL = modal.Volume.from_name("wporto-upscale-cache", create_if_missing=True)

IMAGE = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("git", "libgl1", "libglib2.0-0")
    .pip_install(
        "torch",
        "torchvision",
        index_url="https://download.pytorch.org/whl/cu128",
    )
    .pip_install("git+https://github.com/kandinskylab/kandinsky-image-sr.git")
    .env({"HF_HOME": "/cache/hf"})
)


@APP.function(
    image=IMAGE,
    gpu="L4",
    timeout=3600,
    volumes={"/cache": VOL},
)
def upscale(files: list[tuple[str, bytes]], factor: int = 2, creativity: int = 4):
    import torch
    from PIL import Image
    from kandinsky_image_sr import KandinskyImageSRPipeline

    pipe = KandinskyImageSRPipeline.from_pretrained(
        "kandinskylab/Kandinsky-ImageSR-2.0",
        revision="44f95143faaac940723baba66e82ad01e8f0cba7",
        dtype=torch.bfloat16,
    ).to("cuda")

    results: list[tuple[str, bytes]] = []
    for name, data in files:
        image = Image.open(io.BytesIO(data)).convert("RGB")
        source = f"/tmp/{name}-in.png"
        image.save(source)
        print(f"[sr] {name} {image.width}x{image.height} x{factor} creativity={creativity}", flush=True)
        result = pipe(source, upscale_factor=factor, creativity=creativity).images[0]
        print(f"[sr] {name} -> {result.width}x{result.height}", flush=True)
        buffer = io.BytesIO()
        result.save(buffer, format="WEBP", quality=95, method=6)
        results.append((name, buffer.getvalue()))

    return results


@APP.local_entrypoint()
def main(factor: int = 2, creativity: int = 4, only: str = ""):
    source_dir = Path("public/art/print")
    names = [
        "about-field",
        "cover-field",
        "work-stack",
        "work-jmc",
        "work-harness",
    ]
    if only:
        names = [name for name in names if name == only]
        if not names:
            raise SystemExit(f"no plate named {only!r}")

    files = [(name, (source_dir / f"{name}.webp").read_bytes()) for name in names]
    results = upscale.remote(files, factor, creativity)

    target = Path("art-incoming/upscaled")
    target.mkdir(parents=True, exist_ok=True)
    for name, data in results:
        path = target / f"{name}.webp"
        path.write_bytes(data)
        print(f"wrote {path} ({len(data) / 1024 / 1024:.1f} MB)")
