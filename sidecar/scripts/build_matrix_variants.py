#!/usr/bin/env python3
"""Generate anti-duplicate N×M matrix project.json files for ffmpeg-skill render.py.

Reads a base project.json (e.g. templates/project.matrix-base.json) and a variant
spec (e.g. templates/matrix-variants.spec.json), enforces the 3-point anti-duplicate
policy for cross-account distribution:
  1. >= 30% middle B-roll clip replacement (compared against base clips[1:-1])
  2. Shifted middle cut timestamps (cut_jitter_s) or reordered middle shots
  3. Distinct caption style/animation or BGM track (including pure-voice/ASMR)

Outputs one render.py-ready project_<variant_id>.json per variant plus a dry-run
audit report JSON. Stdlib only, zero external dependencies.
"""

from __future__ import annotations

import argparse
import copy
import json
import pathlib
import sys
from typing import Any


def parse_sec(val: Any) -> float:
    s = str(val).strip()
    if ":" not in s:
        return float(s)
    parts = [float(p) for p in s.split(":")]
    if len(parts) == 2:
        return parts[0] * 60 + parts[1]
    if len(parts) == 3:
        return parts[0] * 3600 + parts[1] * 60 + parts[2]
    raise ValueError(f"Unsupported timestamp: {val}")


def audit_variant(
    idx: int,
    base_clips: list[dict[str, Any]],
    var_spec: dict[str, Any],
    base_proj: dict[str, Any],
    min_mid_swap_ratio: float,
) -> dict[str, Any]:
    """Check the 3 anti-duplicate dimensions against the base variant (idx 0 is baseline)."""
    mid_count = max(1, len(base_clips) - 2)
    replacements = var_spec.get("mid_replacements") or {}
    mid_swap_ratio = round(len(replacements) / mid_count, 3)

    default_order = list(range(1, len(base_clips) - 1))
    mid_order = var_spec.get("mid_order") or default_order
    cut_jitter = float(var_spec.get("cut_jitter_s") or 0.0)
    cut_shifted = (mid_order != default_order) or (abs(cut_jitter) >= 0.15)

    base_bgm = (base_proj.get("audio") or {}).get("music")
    var_audio = var_spec.get("audio") or {}
    var_bgm = var_audio.get("music", base_bgm) if "music" in var_audio else base_bgm
    base_anim = (base_proj.get("captions") or {}).get("animate")
    var_anim = (var_spec.get("captions") or {}).get("animate", base_anim)
    style_or_audio_rotated = (var_bgm != base_bgm) or (var_anim != base_anim)

    passed_rules = []
    warnings = []
    if idx == 0:
        return {
            "variant_id": var_spec["id"],
            "role": "baseline",
            "mid_swap_ratio": mid_swap_ratio,
            "cut_shifted": cut_shifted,
            "style_or_audio_rotated": style_or_audio_rotated,
            "anti_dup_ok": True,
            "warnings": [],
        }

    if mid_swap_ratio >= min_mid_swap_ratio:
        passed_rules.append("mid_broll_swap>=30%")
    else:
        warnings.append(
            f"mid_broll_swap ({mid_swap_ratio:.0%}) < {min_mid_swap_ratio:.0%}: replace at least 30% of middle B-roll clips"
        )
    if cut_shifted:
        passed_rules.append("cut_timing_or_order_shifted")
    else:
        warnings.append("middle cut points and shot order are identical to baseline")
    if style_or_audio_rotated:
        passed_rules.append("caption_or_bgm_rotated")
    else:
        warnings.append("both caption animation and BGM track are identical to baseline")

    return {
        "variant_id": var_spec["id"],
        "role": "matrix_variant",
        "mid_swap_ratio": mid_swap_ratio,
        "cut_shifted": cut_shifted,
        "style_or_audio_rotated": style_or_audio_rotated,
        "passed_rules": passed_rules,
        "anti_dup_ok": len(warnings) == 0,
        "warnings": warnings,
    }


def build_variant_project(
    base_proj: dict[str, Any],
    var_spec: dict[str, Any],
    output_dir: str,
) -> dict[str, Any]:
    proj = copy.deepcopy(base_proj)
    vid = var_spec["id"]
    proj["output"] = f"{output_dir.rstrip('/')}/{vid}.mp4"

    base_clips = copy.deepcopy(base_proj.get("clips") or [])
    if len(base_clips) < 3:
        raise ValueError("Base project must have at least 3 clips (hook + middle + cta).")

    # 1. Hook clip
    hook_clip = copy.deepcopy(var_spec.get("hook_clip") or base_clips[0])

    # 2. Middle clips (replacement + reorder + subtle in/out jitter)
    replacements = var_spec.get("mid_replacements") or {}
    mid_order = var_spec.get("mid_order") or list(range(1, len(base_clips) - 1))
    jitter = float(var_spec.get("cut_jitter_s") or 0.0)

    mid_clips = []
    for clip_idx in mid_order:
        key = str(clip_idx)
        if key in replacements:
            clip = copy.deepcopy(replacements[key])
        else:
            clip = copy.deepcopy(base_clips[clip_idx])
            if jitter and "in" in clip and "out" in clip:
                t_in = max(0.0, round(parse_sec(clip["in"]) + jitter, 2))
                t_out = round(parse_sec(clip["out"]) + jitter, 2)
                clip["in"] = f"{t_in:.2f}"
                clip["out"] = f"{t_out:.2f}"
        mid_clips.append(clip)

    # 3. CTA clip
    cta_clip = copy.deepcopy(var_spec.get("cta_clip") or base_clips[-1])
    proj["clips"] = [hook_clip] + mid_clips + [cta_clip]

    # 4. Captions override
    if var_spec.get("captions"):
        proj.setdefault("captions", {}).update(var_spec["captions"])

    # 5. Audio override (music: null switches to pure-voice / ASMR mode)
    if var_spec.get("audio"):
        audio = proj.setdefault("audio", {})
        for k, v in var_spec["audio"].items():
            if k == "music" and v is None:
                audio.pop("music", None)
                audio.pop("music_volume", None)
                audio.pop("duck", None)
                audio.pop("music_fade_out", None)
            else:
                audio[k] = v

    return proj


def main() -> int:
    ap = argparse.ArgumentParser(description="Expand anti-duplicate N×M matrix project.json files.")
    ap.add_argument("--base", required=True, type=pathlib.Path, help="Base project.matrix-base.json")
    ap.add_argument("--spec", required=True, type=pathlib.Path, help="matrix-variants.spec.json")
    ap.add_argument("--out-dir", type=pathlib.Path, default=pathlib.Path("work/matrix_projects"))
    ap.add_argument("--strict", action="store_true", help="Exit non-zero if any variant fails the 3-point anti-dup audit")
    ap.add_argument("--dry-run", action="store_true", help="Audit and print plan without writing project files")
    args = ap.parse_args()

    base_proj = json.loads(args.base.read_text(encoding="utf-8"))
    spec = json.loads(args.spec.read_text(encoding="utf-8"))
    base_clips = base_proj.get("clips") or []
    min_ratio = float(spec.get("min_mid_swap_ratio", 0.30))
    output_dir = spec.get("output_dir", "delivery/matrix")

    audits = []
    written = []
    if not args.dry_run:
        args.out_dir.mkdir(parents=True, exist_ok=True)

    for idx, var_spec in enumerate(spec.get("variants") or []):
        audit = audit_variant(idx, base_clips, var_spec, base_proj, min_ratio)
        audits.append(audit)
        proj = build_variant_project(base_proj, var_spec, output_dir)
        out_path = args.out_dir / f"project_{var_spec['id']}.json"
        if not args.dry_run:
            out_path.write_text(json.dumps(proj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        written.append(str(out_path))

    failed = [a for a in audits if not a["anti_dup_ok"]]
    summary = {
        "matrix_name": spec.get("matrix_name"),
        "dry_run": args.dry_run,
        "variant_count": len(audits),
        "anti_dup_passed": len(audits) - len(failed),
        "anti_dup_failed": len(failed),
        "projects": written,
        "audits": audits,
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    if args.strict and failed:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
