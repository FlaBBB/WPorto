#!/usr/bin/env python3
"""Upscale the art plates with Kandinsky ImageSR 2.0 on Modal.

Two kinds of input, both produced by the same model (MIT, BF16 transformer +
FLUX VAE, 1024 px tiles with 25% overlap):

- **scenes** — the full generated plate, *not* the cropped public file. The
  scene `.webp` files under `public/art/scenes/` are downscales of the generated
  PNG (the figure is even cut from it), so they carry no detail worth keeping
  through another resize. Feeding the originals keeps the hatching intact.
- **prints** — the five print plates. Their x2 masters already exist in
  `art-incoming/upscaled/`; re-running them here reads the public files (which
  are downscales of those masters) and overwrites the masters at the same size
  or worse. Only pass `--set prints` when the source itself changed.
- **backdrops** — the four 1536x1920 collage plates behind the door figure and
  panels. The public files are full-size WebP re-encodes of the PNGs in
  `art-incoming/backdrops/`, so the PNG is the source.
- **writing** — every screenshot under `public/images/writing/`. These have no
  master beyond the public file, so results stage in
  `art-incoming/upscaled/writing/` and `--apply` replaces the public asset as a
  2x WebP. Article references must use `.webp` after apply.

    /home/FlaB/tmp/qwen-fusal-modal/.venv/bin/modal run scripts/upscale_kandinsky.py
    ... --only fig-hero-cut
    ... --set all --force
    ... --set writing --creativity 1 --apply

Scenes are written lossless as PNG so a cut can be keyed at full resolution;
prints keep the WebP q95 that the first run produced. Each result gets a
sidecar JSON with its source, model revision and size.
"""
from __future__ import annotations

import io
import json
from datetime import datetime, timezone
from pathlib import Path

import modal

APP = modal.App("wporto-upscale")
VOL = modal.Volume.from_name("wporto-upscale-cache", create_if_missing=True)

MODEL = "kandinskylab/Kandinsky-ImageSR-2.0"
REVISION = "44f95143faaac940723baba66e82ad01e8f0cba7"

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

# name -> (source, kind). The name is the public asset's name, so the master
# and the file it was cut from stay one lookup apart.
SOURCES: dict[str, tuple[str, str]] = {
    "fig-hero-cut": ("art-incoming/scenes/same-face-1.png", "scene"),
    "work-field": ("art-incoming/scenes/work-1.png", "scene"),
    "chal-field": ("art-incoming/scenes/chal2-1.png", "scene"),
    "garden-wide": ("art-incoming/jk/gen/garden-test1.png", "scene"),
    "missing": ("art-incoming/scenes/missing-dress.png", "scene"),
    "about-field": ("public/art/print/about-field.webp", "print"),
    "cover-field": ("public/art/print/cover-field.webp", "print"),
    "work-stack": ("public/art/print/work-stack.webp", "print"),
    "work-jmc": ("public/art/print/work-jmc.webp", "print"),
    "work-harness": ("public/art/print/work-harness.webp", "print"),
    "backdrop-k": ("art-incoming/backdrops/backdrop-k.png", "backdrop"),
    "backdrop-m": ("art-incoming/backdrops/backdrop-m.png", "backdrop"),
    "backdrop-n": ("art-incoming/backdrops/backdrop-n.png", "backdrop"),
    "backdrop-p": ("art-incoming/backdrops/backdrop-p.png", "backdrop"),
    "backdrop-wall-v2": ("art-incoming/backdrops/backdrop-wall-v2.png", "backdrop"),
    "backdrop-top-v2": ("art-incoming/backdrops/backdrop-top-v2.png", "backdrop"),
}

WRITING_ROOT = Path("public/images/writing")
WRITING_STAGE = Path("art-incoming/upscaled/writing")
WRITING_SUFFIXES = {".png", ".webp"}

SETS = {
    "scenes": [n for n, (_, k) in SOURCES.items() if k == "scene"],
    "prints": [n for n, (_, k) in SOURCES.items() if k == "print"],
    "backdrops": [n for n, (_, k) in SOURCES.items() if k == "backdrop"],
    "all": list(SOURCES),
}


@APP.function(
    image=IMAGE,
    gpu="L4",
    timeout=3600,
    volumes={"/cache": VOL},
)
def upscale(
    files: list[tuple[str, bytes]],
    factor: int = 2,
    creativity: int = 4,
    fmt: str = "PNG",
):
    import torch
    from PIL import Image
    from kandinsky_image_sr import KandinskyImageSRPipeline

    pipe = KandinskyImageSRPipeline.from_pretrained(
        MODEL,
        revision=REVISION,
        dtype=torch.bfloat16,
    ).to("cuda")

    results: list[tuple[str, bytes, tuple[int, int], tuple[int, int]]] = []
    for name, data in files:
        image = Image.open(io.BytesIO(data))
        src_size = image.size
        # The generators saved RGBA with sparse alpha noise; the RGB under it is
        # the real ink, so dropping the channel is lossless here.
        image = image.convert("RGB")
        source = f"/tmp/{name.replace('/', '__')}-in.png"
        image.save(source)
        print(f"[sr] {name} {image.width}x{image.height} x{factor} creativity={creativity}", flush=True)
        result = pipe(source, upscale_factor=factor, creativity=creativity).images[0]
        print(f"[sr] {name} -> {result.width}x{result.height}", flush=True)
        buffer = io.BytesIO()
        if fmt == "PNG":
            result.save(buffer, format="PNG", compress_level=6)
        else:
            result.save(buffer, format="WEBP", quality=95, method=6)
        results.append((name, buffer.getvalue(), src_size, result.size))

    return results


@APP.local_entrypoint()
def main(
    factor: int = 2,
    creativity: int = 4,
    set: str = "scenes",
    only: str = "",
    force: bool = False,
    apply: bool = False,
):
    if set == "writing":
        run_writing(factor, creativity, only, force, apply)
        return
    if apply:
        raise SystemExit("--apply is only valid with --set writing")
    if set not in SETS:
        raise SystemExit(f"--set must be one of {', '.join([*SETS, 'writing'])}")
    names = SETS[set]
    if only:
        names = [name for name in names if name == only]
        if not names:
            raise SystemExit(f"no art named {only!r} in set {set!r}")

    target = Path("art-incoming/upscaled")
    target.mkdir(parents=True, exist_ok=True)

    files = []
    kinds = {}
    for name in names:
        source, kind = SOURCES[name]
        suffix = ".png" if kind == "scene" else ".webp"
        out = target / f"{name}{suffix}"
        if out.exists() and not force:
            print(f"skip {name}: {out} exists (--force to redo)")
            continue
        files.append((name, Path(source).read_bytes()))
        kinds[name] = kind
    if not files:
        return

    fmt = "PNG" if any(k == "scene" for k in kinds.values()) else "WEBP"
    results = upscale.remote(files, factor, creativity, fmt)

    for name, data, src_size, out_size in results:
        kind = kinds[name]
        suffix = ".png" if kind == "scene" else ".webp"
        path = target / f"{name}{suffix}"
        path.write_bytes(data)
        sidecar = {
            "source": SOURCES[name][0],
            "model": MODEL,
            "revision": REVISION,
            "upscale_factor": factor,
            "creativity": creativity,
            "source_size": list(src_size),
            "output_size": list(out_size),
            "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        }
        path.with_suffix(".json").write_text(json.dumps(sidecar, indent=2) + "\n")
        print(f"wrote {path} ({out_size[0]}x{out_size[1]}, {len(data) / 1024 / 1024:.1f} MB)")


def run_writing(factor: int, creativity: int, only: str, force: bool, apply: bool):
    sources = sorted(
        path
        for path in WRITING_ROOT.rglob("*")
        if path.is_file() and path.suffix.lower() in WRITING_SUFFIXES
    )
    if only:
        needle = only.removesuffix(".png").removesuffix(".webp")
        sources = [
            path
            for path in sources
            if needle in path.relative_to(WRITING_ROOT).with_suffix("").as_posix()
        ]
    if not sources:
        raise SystemExit(f"no writing image matches {only!r}" if only else "no writing images found")

    jobs = []
    for source in sources:
        relative = source.relative_to(WRITING_ROOT)
        out = (WRITING_STAGE / relative).with_suffix(".webp")
        if out.exists() and not force:
            print(f"skip {relative}: {out} exists (--force to redo)")
            continue
        jobs.append((relative.as_posix(), source.read_bytes()))

    if jobs:
        results = upscale.remote(jobs, factor, creativity, "WEBP")
        applied = []
        for name, data, src_size, out_size in results:
            relative = Path(name)
            staged = (WRITING_STAGE / relative).with_suffix(".webp")
            staged.parent.mkdir(parents=True, exist_ok=True)
            staged.write_bytes(data)
            applied.append(
                {
                    "source": f"{WRITING_ROOT}/{relative}",
                    "output": f"{WRITING_ROOT}/{relative.with_suffix('.webp')}",
                    "source_size": list(src_size),
                    "output_size": list(out_size),
                }
            )
            print(f"wrote {staged} ({out_size[0]}x{out_size[1]}, {len(data) / 1024 / 1024:.1f} MB)")

        manifest = {
            "model": MODEL,
            "revision": REVISION,
            "upscale_factor": factor,
            "creativity": creativity,
            "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "images": applied,
        }
        (WRITING_STAGE / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")

    if not apply:
        print("staged only; rerun with --apply to replace the public assets")
        return
    applied_count = 0
    for source in sources:
        relative = source.relative_to(WRITING_ROOT)
        staged = (WRITING_STAGE / relative).with_suffix(".webp")
        if not staged.exists():
            print(f"missing stage for {relative}; run without --apply first")
            continue
        dest = (WRITING_ROOT / relative).with_suffix(".webp")
        dest.write_bytes(staged.read_bytes())
        if source.suffix.lower() != ".webp":
            source.unlink()
        applied_count += 1
    print(f"applied {applied_count} images; references must use .webp")
