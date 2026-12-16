# Open-model shortlist and one-test result

Date: 2026-12-16. Budget for this experiment: <$4. Spent: ~$0.065
(14.68 GB CPU download + one L4 probe); batch spend was $0.943 separately.

Target: flat printed editorial — warm paper, solid inks, hard edges, no
gradients/3D/photo, no text, large type areas, ornament at full density.

## Shortlist

| Model | Licence | Weights / fit | Verdict |
|---|---|---|---|
| **Qwen-Image-2.1 Uncensored Q8_0** (current) | base Qwen-Image is Apache-2.0; the Uncensored fine-tune card states no separate licence | 17.6 GB Q8 GGUF, already cached on L4 | **Keep.** Probe: flat, no gradients, dense ornament, clean type area, no text. 62 s inference / 112 s wall / $0.0485. |
| **Chroma1-HD** | Apache-2.0 | 8.9B, fp8 9.19 GB + T5 fp8 5.16 GB + FLUX VAE 0.34 GB = 14.68 GB; fits L4 | **Tested, loses.** Good negative space but gradients, bloom and airbrushed petals; fails the flat-print rule. 92 s inference / 129 s wall / $0.0557. |
| Z-Image-Turbo | Apache-2.0 | 6B, 8 steps; ~20 GB bf16 repack (or ~11 GB GGUF) | Not tested. Speed/cost play; positioned for photorealism, not editorial. Only revisit if iteration speed becomes the bottleneck. |
| FLUX.1-schnell | Apache-2.0 | 12B; ~18 GB with T5 | Not tested. Mature and fast, but photographic bias; style LoRAs are its real use, not the base model. |
| FLUX.1-Krea-dev | FLUX.1 [dev] **non-commercial** | 12B | Skip: licence blocks any commercial use; aesthetic is photographic. |
| HiDream-I1 | MIT | 17B + 4 text encoders, ~40 GB | Skip: over the 20 GB / one-session cap. |
| HunyuanImage 3.0 | Tencent Hunyuan Community Licence | 80B MoE, >40 GB even at Q4 | Skip: cannot fit L4 and download is far over cap. |
| Kolors 2.0 / Kolors | code Apache-2.0, **weights academic-only + commercial registration** | large; ComfyUI support unclear | Skip: licence friction, no proven ComfyUI/GGUF path. |
| SD 3.5 Large | Stability AI Community Licence (free under $1M revenue) | 8B, ~17 GB | Fallback only: decent prompt adherence, weaker at poster/design composition. |
| Illustrious / NoobAI + flat-vector LoRA | custom Fair AI Public Licences (verify) | SDXL 6.5 GB, very fast | Not editorial: anime-leaning base; flat-vector LoRAs are SDXL-centric and read as illustration, not print. |
| MOSS-Image-SFT + LoRA | see repo | 29.8 GB, text-to-image, slow | Already installed; not style-fit and 2× the Qwen load time. |
| Seedream | closed API | — | No open weights. |
| Step1X | editing model | — | Not a text-to-image base. |
| Neta Lumina | anime model | — | Wrong aesthetic. |

### Actionable LoRA lead

- **Poster Style REDMOND** — Apache-2.0, 81 MB safetensors, same file for
  Qwen-Image / Z-Image-Turbo / FLUX.2 Klein 9B, trigger `POSTER.`, strength
  0.8–1.0. This is the cheapest next experiment: add a `LoraLoaderModelOnly`
  node to the existing Qwen workflow and A/B the same probe prompt.
- `perpetual3x/US_Vintage_Poster` — Qwen-Image LoRA but
  **non-commercial** licence; only acceptable for a personal portfolio, and
  still not Apache-clean.

## The one test: Chroma1-HD

- Runner: `art-incoming/_model-probe/modal_chroma.py`, adapted from
  `modal_qwen.py`; same guardrails (one ephemeral L4, loopback ComfyUI,
  `min_containers=0`, `max_containers=1`, 15 s scaledown, $1 estimate guard,
  `--confirm-spend`). New Volume `chroma1-hd-probe`; existing model Volumes
  untouched.
- Files (SHA-256 recorded in the Volume manifest):
  - `silveroxides/Chroma1-HD-fp8-scaled` →
    `Chroma1-HD-fp8_scaled_defaultloader_hybrid_large_rev2.safetensors`
    (9,193,371,409 B)
  - `comfyanonymous/flux_text_encoders` → `t5xxl_fp8_e4m3fn_scaled.safetensors`
    (5,157,348,688 B)
  - `Comfy-Org/Lumina_Image_2.0_Repackaged` → `ae.safetensors` (335,304,388 B)
- Settings: 1024×1024, 26 steps, CFG 3.8, euler, BetaSamplingScheduler
  0.45/0.45, ModelSamplingAuraFlow shift 1.0, same prompt and seed 1201 as
  the Qwen probe.
- Timing: download 76 s; ComfyUI ready 24.2 s; inference 92.4 s; client wall
  128.6 s. Cost $0.0557.
- Result: `probe-chroma1-hd-v1.png`. Composition and negative space are good
  and there is no text, but petals and leaves carry visible gradients, bloom,
  soft shading and a dark inked border — the opposite of the flat two-ink
  brief. Raising steps or lowering CFG would not remove the base model's
  photographic/aesthetic bias, so the test was stopped after one image.

## Recommendation

Do **not** switch the pipeline. Qwen-Image-2.1 is both cheaper per run and
materially closer to the flat print target. For the next asset batch:

1. Keep Qwen-Image-2.1, same prompt scaffold that worked
   (`flat two-ink screen-print … muted dusty rose / pale antique gold /
   muted sage jade / no vivid magenta / no bright teal`).
2. Spend one $0.05 run A/B-ing the Apache REDMOND `POSTER.` LoRA on Qwen via a
   `LoraLoaderModelOnly` node; keep it only if it improves edge hardness or
   palette discipline without adding text.
3. Revisit Z-Image-Turbo only if generation volume makes speed the constraint;
   do not pay the setup cost for Hunyuan/Kolors/HiDream at this budget.

## Sources

- [Chroma1-HD model card (Apache-2.0)](https://huggingface.co/lodestones/Chroma1-HD)
- [ComfyUI Chroma1 tutorial](https://docs.comfy.org/tutorials/image/chroma/chroma1)
- [Chroma fp8 quants](https://huggingface.co/silveroxides/Chroma1-HD-fp8-scaled)
- [FLUX.1-Krea-dev licence](https://huggingface.co/black-forest-labs/FLUX.1-Krea-dev/blob/main/LICENSE.md)
- [Z-Image-Turbo (Apache-2.0)](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo)
- [ComfyUI Z-Image-Turbo blueprint](https://github.com/Comfy-Org/ComfyUI/blob/master/blueprints/Text%20to%20Image%20%28Z-Image-Turbo%29.json)
- [HiDream-I1 on ComfyUI (MIT)](https://www.runpod.io/articles/guides/comfyui-hidream-runpod)
- [HunyuanImage 3.0 (Tencent community licence, 80B MoE)](https://github.com/Tencent-Hunyuan/HunyuanImage-3.0)
- [Kolors weights/licence check](https://biegao.ai/en/kolors-commercial-use-license-checklist/)
- [Poster Style REDMOND LoRA (Apache-2.0, Qwen/Z-Image/FLUX)](https://artificialguy.com/blog/poster-style-redmond-lora-flux-qwen-zimage)
- [US Vintage Poster LoRA (Qwen-Image, non-commercial)](https://huggingface.co/perpetual3x/US_Vintage_Poster)
