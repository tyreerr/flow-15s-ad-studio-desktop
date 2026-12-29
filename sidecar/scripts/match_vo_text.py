#!/usr/bin/env python3
"""Pair segmented voiceover audio files and subtitle text with a rough-cut timeline.

Reads a selection log CSV (or project.json) and a voiceover cues CSV, probes real
audio durations with ffprobe, checks overflow against each shot's timeline window,
generates an aligned .srt subtitle file and JSON report, and optionally merges
individual voiceover clips onto a single timeline-aligned WAV track.
"""

from __future__ import annotations

import argparse
import csv
import json
import pathlib
import subprocess
import sys
from typing import Any


def probe_duration(path: pathlib.Path) -> float:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0 or not res.stdout.strip():
        raise RuntimeError(f"ffprobe failed for {path}: {res.stderr.strip()}")
    return float(res.stdout.strip())


def parse_ts(val: str) -> float:
    val = str(val).strip()
    if ":" not in val:
        return float(val)
    parts = [float(p) for p in val.split(":")]
    if len(parts) == 2:
        return parts[0] * 60 + parts[1]
    if len(parts) == 3:
        return parts[0] * 3600 + parts[1] * 60 + parts[2]
    raise ValueError(f"Unsupported timestamp: {val}")


def fmt_srt_ts(sec: float) -> str:
    ms_total = max(0, int(round(sec * 1000)))
    ms = ms_total % 1000
    s_total = ms_total // 1000
    s = s_total % 60
    m_total = s_total // 60
    m = m_total % 60
    h = m_total // 60
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def load_timeline(path: pathlib.Path) -> dict[str, dict[str, Any]]:
    timeline: dict[str, dict[str, Any]] = {}
    if path.suffix.lower() == ".json":
        data = json.loads(path.read_text(encoding="utf-8"))
        cursor = 0.0
        for idx, clip in enumerate(data.get("clips", []), start=1):
            t_in = parse_ts(clip.get("in", 0))
            t_out = parse_ts(clip["out"]) if "out" in clip else None
            speed = float(clip.get("speed", 1.0))
            if t_out is None:
                dur = probe_duration(pathlib.Path(clip["src"])) / speed
            else:
                dur = (t_out - t_in) / speed
            sid = str(clip.get("shot_id", idx))
            timeline[sid] = {
                "shot_id": sid,
                "start": round(cursor, 3),
                "end": round(cursor + dur, 3),
                "duration": round(dur, 3),
            }
            cursor += dur
        return timeline

    with path.open("r", encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            sid = str(row["shot_id"]).strip()
            t_start = parse_ts(row["target_start"])
            t_end = parse_ts(row["target_end"])
            timeline[sid] = {
                "shot_id": sid,
                "start": round(t_start, 3),
                "end": round(t_end, 3),
                "duration": round(t_end - t_start, 3),
            }
    return timeline


def merge_audio(items: list[dict[str, Any]], total_dur: float, out_wav: pathlib.Path) -> None:
    valid = [x for x in items if x.get("audio_path") and pathlib.Path(x["audio_path"]).is_file()]
    if not valid:
        return
    cmd = ["ffmpeg", "-y", "-f", "lavfi", "-t", f"{total_dur:.3f}", "-i", "anullsrc=r=48000:cl=stereo"]
    filters = []
    labels = ["[0:a]"]
    for idx, item in enumerate(valid, start=1):
        cmd.extend(["-i", item["audio_path"]])
        delay_ms = int(round(item["sub_start"] * 1000))
        lbl = f"[a{idx}]"
        filters.append(f"[{idx}:a]aresample=48000,aformat=channel_layouts=stereo,adelay={delay_ms}|{delay_ms}{lbl}")
        labels.append(lbl)
    mix_in = "".join(labels)
    filters.append(f"{mix_in}amix=inputs={len(labels)}:duration=first:normalize=0[out]")
    cmd.extend(["-filter_complex", ";".join(filters), "-map", "[out]", "-c:a", "pcm_s16le", str(out_wav)])
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"ffmpeg audio merge failed: {res.stderr.strip()}")


def main() -> int:
    ap = argparse.ArgumentParser(description="Match voiceover audio and subtitle cues to a shot timeline.")
    ap.add_argument("--timeline", required=True, type=pathlib.Path, help="selection-log.csv or project.json")
    ap.add_argument("--cues", required=True, type=pathlib.Path, help="vo-cues.csv with shot_id,audio_file,text_zh,text_th")
    ap.add_argument("--lang", choices=["zh", "th"], default="th", help="Subtitle text column to output (default: th)")
    ap.add_argument("--lead-pad", type=float, default=0.15, help="Seconds of breathing pad before voice starts (default: 0.15)")
    ap.add_argument("--tail-pad", type=float, default=0.15, help="Seconds of breathing pad at shot end (default: 0.15)")
    ap.add_argument("--out-srt", type=pathlib.Path, default=pathlib.Path("aligned_captions.srt"))
    ap.add_argument("--out-report", type=pathlib.Path, default=pathlib.Path("vo_timeline_report.json"))
    ap.add_argument("--out-wav", type=pathlib.Path, default=None, help="Optional merged timeline WAV output")
    args = ap.parse_args()

    timeline = load_timeline(args.timeline)
    total_dur = max((v["end"] for v in timeline.values()), default=0.0)
    text_col = f"text_{args.lang}"

    results = []
    srt_blocks = []
    srt_idx = 1

    with args.cues.open("r", encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            sid = str(row["shot_id"]).strip()
            if sid not in timeline:
                results.append({"shot_id": sid, "status": "missing_in_timeline"})
                continue
            slot = timeline[sid]
            avail = max(0.0, slot["duration"] - args.lead_pad - args.tail_pad)
            audio_rel = (row.get("audio_file") or "").strip()
            audio_path = (args.cues.parent / audio_rel).resolve() if audio_rel else None
            text = (row.get(text_col) or row.get("text") or "").strip()

            if audio_path and audio_path.is_file():
                vo_dur = round(probe_duration(audio_path), 3)
                overflow = round(vo_dur - avail, 3)
                status = "ok" if overflow <= 0 else "overflow"
                sub_start = round(slot["start"] + args.lead_pad, 3)
                sub_end = round(min(slot["end"], sub_start + vo_dur), 3)
            else:
                vo_dur = None
                overflow = None
                status = "pending_audio"
                sub_start = round(slot["start"] + args.lead_pad, 3)
                sub_end = round(max(sub_start + 0.5, slot["end"] - args.tail_pad), 3)

            entry = {
                "shot_id": sid,
                "shot_start": slot["start"],
                "shot_end": slot["end"],
                "available_s": round(avail, 3),
                "audio_path": str(audio_path) if audio_path else None,
                "vo_duration_s": vo_dur,
                "overflow_s": overflow,
                "sub_start": sub_start,
                "sub_end": sub_end,
                "text": text,
                "status": status,
            }
            results.append(entry)
            if text:
                srt_blocks.append(f"{srt_idx}\n{fmt_srt_ts(sub_start)} --> {fmt_srt_ts(sub_end)}\n{text}\n")
                srt_idx += 1

    args.out_srt.write_text("\n".join(srt_blocks), encoding="utf-8")
    if args.out_wav:
        merge_audio(results, total_dur, args.out_wav)

    report = {
        "total_timeline_s": round(total_dur, 3),
        "lang": args.lang,
        "paired_count": len(results),
        "overflow_count": sum(1 for r in results if r.get("status") == "overflow"),
        "pending_audio_count": sum(1 for r in results if r.get("status") == "pending_audio"),
        "items": results,
    }
    args.out_report.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"status": "completed", "srt": str(args.out_srt), "report": str(args.out_report), "overflow_count": report["overflow_count"], "pending_audio_count": report["pending_audio_count"]}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
