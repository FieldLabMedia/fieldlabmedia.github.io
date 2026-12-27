#!/usr/bin/env python3
"""Local transcription and clip rendering helpers for JAMMAR86.

Requires: pip install faster-whisper (transcription only), plus FFmpeg/FFprobe.
No network upload, AI API, or social publishing is performed.
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
WORKING = DATA / "working"
CLIPS = DATA / "clips"


def safe_stem(value: str) -> str:
    stem = re.sub(r"[^A-Za-z0-9_-]+", "-", value).strip("-_")
    return stem[:70] or "clip"


def require_binary(name: str) -> str:
    path = shutil.which(name)
    if not path:
        raise RuntimeError(f"{name} was not found. Install FFmpeg/FFprobe and add it to PATH.")
    return path


def transcribe(args: argparse.Namespace) -> int:
    try:
        from faster_whisper import WhisperModel
    except ImportError as exc:
        raise RuntimeError("Install the optional transcription dependency: pip install -r requirements.txt") from exc

    source = Path(args.source).expanduser().resolve()
    if not source.is_file():
        raise FileNotFoundError(f"Source recording not found: {source}")
    WORKING.mkdir(parents=True, exist_ok=True)
    model = WhisperModel(args.model, device=args.device, compute_type=args.compute_type)
    segments, info = model.transcribe(
        str(source), language=args.language or None, vad_filter=True,
        word_timestamps=False, beam_size=5
    )
    rows = []
    for seg in segments:
        rows.append({
            "start": round(float(seg.start), 3),
            "end": round(float(seg.end), 3),
            "text": seg.text.strip()
        })
    payload = {
        "source_file": source.name,
        "language": info.language,
        "language_probability": round(float(info.language_probability), 4),
        "model": args.model,
        "segments": rows
    }
    output = Path(args.output).expanduser().resolve() if args.output else WORKING / f"{source.stem}.transcript.json"
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    def stamp(seconds: float) -> str:
        ms = max(0, round(seconds * 1000))
        hours, rem = divmod(ms, 3_600_000)
        minutes, rem = divmod(rem, 60_000)
        secs, millis = divmod(rem, 1000)
        return f"{hours:02}:{minutes:02}:{secs:02},{millis:03}"

    srt = []
    for i, row in enumerate(rows, 1):
        srt.extend([str(i), f"{stamp(row['start'])} --> {stamp(row['end'])}", row["text"], ""])
    output.with_suffix(".srt").write_text("\n".join(srt), encoding="utf-8")
    print(f"Transcript saved: {output}")
    print(f"Subtitle file saved: {output.with_suffix('.srt')}")
    print(f"Detected language: {info.language} ({info.language_probability:.0%} confidence)")
    return 0


def render(args: argparse.Namespace) -> int:
    require_binary("ffmpeg")
    manifest = Path(args.manifest).expanduser().resolve()
    if not manifest.is_file():
        raise FileNotFoundError(f"Highlight manifest not found: {manifest}")
    payload = json.loads(manifest.read_text(encoding="utf-8"))
    source_value = payload.get("source_file")
    source = Path(source_value).expanduser()
    if not source.is_absolute():
        source = (manifest.parent / source).resolve()
    if not source.is_file():
        raise FileNotFoundError(f"Source recording not found: {source}")
    items = payload.get("highlights")
    if not isinstance(items, list) or not items:
        raise ValueError("Manifest must contain a non-empty 'highlights' array.")

    CLIPS.mkdir(parents=True, exist_ok=True)
    created = 0
    for index, item in enumerate(items, 1):
        start = float(item["start"])
        end = float(item["end"])
        if start < 0 or end <= start or end - start > args.max_duration:
            print(f"SKIP {index}: invalid duration or exceeds {args.max_duration:g}s limit")
            continue
        title = str(item.get("title") or f"highlight-{index}")
        output = CLIPS / f"{safe_stem(source.stem)}-{index:02d}-{safe_stem(title)}.mp4"
        # Center-crop is intentionally conservative; face-aware reframing is a later stage.
        vf = "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920"
        cmd = [
            require_binary("ffmpeg"), "-hide_banner", "-y", "-ss", f"{start:.3f}",
            "-i", str(source), "-t", f"{end-start:.3f}", "-vf", vf,
            "-c:v", "libx264", "-preset", args.preset, "-crf", "21",
            "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(output)
        ]
        subprocess.run(cmd, check=True)
        print(f"CREATED {output}")
        created += 1
    print(f"Render complete: {created} clip(s) created.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="JAMMAR86 local transcript and clip tools")
    commands = parser.add_subparsers(dest="command", required=True)

    t = commands.add_parser("transcribe", help="Create a timestamped local transcript and SRT subtitles")
    t.add_argument("source", help="Path to a local VOD file")
    t.add_argument("--model", default="small", choices=("tiny", "base", "small", "medium", "large-v3"))
    t.add_argument("--device", default="cpu", choices=("cpu", "cuda"))
    t.add_argument("--compute-type", default="int8")
    t.add_argument("--language", default="", help="Optional language code, e.g. en; blank auto-detects")
    t.add_argument("--output", default="")
    t.set_defaults(func=transcribe)

    r = commands.add_parser("render", help="Render approved highlight timestamps from a JSON manifest")
    r.add_argument("manifest", help="JSON file with source_file and highlights [{start,end,title}]")
    r.add_argument("--max-duration", type=float, default=90)
    r.add_argument("--preset", default="veryfast", choices=("ultrafast", "superfast", "veryfast", "faster", "fast", "medium"))
    r.set_defaults(func=render)

    args = parser.parse_args()
    return args.func(args)


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (RuntimeError, OSError, ValueError, KeyError, json.JSONDecodeError, subprocess.CalledProcessError) as exc:
        raise SystemExit(f"ERROR: {exc}")
