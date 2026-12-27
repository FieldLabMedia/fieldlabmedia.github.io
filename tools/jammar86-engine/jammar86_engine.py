#!/usr/bin/env python3
"""Local VOD intake catalog for the JAMMAR86 content engine.

This stage only inventories locally supplied recordings. It does not download
from YouTube, call an AI provider, upload media, or publish social posts.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import sqlite3
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
INBOX = DATA / "inbox"
DB = DATA / "jammar86_catalog.sqlite3"
MEDIA_EXTENSIONS = {".mp4", ".mkv", ".mov", ".webm", ".m4v"}


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def require_ffprobe() -> str:
    path = shutil.which("ffprobe")
    if not path:
        raise RuntimeError("FFprobe was not found. Install FFmpeg/FFprobe and add it to PATH.")
    return path


def connect() -> sqlite3.Connection:
    DATA.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS vods (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sha256 TEXT NOT NULL UNIQUE,
            filename TEXT NOT NULL,
            relative_path TEXT NOT NULL,
            size_bytes INTEGER NOT NULL,
            duration_seconds REAL,
            video_codec TEXT,
            width INTEGER,
            height INTEGER,
            audio_codec TEXT,
            status TEXT NOT NULL DEFAULT 'ingested',
            added_at TEXT NOT NULL
        )
    """)
    conn.commit()
    return conn


def digest_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()


def probe(path: Path) -> dict:
    cmd = [
        require_ffprobe(), "-v", "error", "-show_entries",
        "format=duration:stream=codec_type,codec_name,width,height",
        "-of", "json", str(path)
    ]
    result = subprocess.run(cmd, check=True, capture_output=True, text=True)
    payload = json.loads(result.stdout or "{}")
    streams = payload.get("streams", [])
    video = next((s for s in streams if s.get("codec_type") == "video"), {})
    audio = next((s for s in streams if s.get("codec_type") == "audio"), {})
    duration = (payload.get("format") or {}).get("duration")
    return {
        "duration_seconds": float(duration) if duration else None,
        "video_codec": video.get("codec_name"),
        "width": video.get("width"),
        "height": video.get("height"),
        "audio_codec": audio.get("codec_name"),
    }


def scan() -> int:
    INBOX.mkdir(parents=True, exist_ok=True)
    conn = connect()
    added = skipped = errors = 0
    for path in sorted(INBOX.rglob("*")):
        if not path.is_file() or path.suffix.lower() not in MEDIA_EXTENSIONS:
            continue
        try:
            sha = digest_file(path)
            exists = conn.execute("SELECT id FROM vods WHERE sha256=?", (sha,)).fetchone()
            if exists:
                skipped += 1
                continue
            meta = probe(path)
            rel = path.relative_to(ROOT).as_posix()
            conn.execute(
                """INSERT INTO vods
                (sha256, filename, relative_path, size_bytes, duration_seconds,
                 video_codec, width, height, audio_codec, status, added_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ingested', ?)""",
                (sha, path.name, rel, path.stat().st_size, meta["duration_seconds"],
                 meta["video_codec"], meta["width"], meta["height"],
                 meta["audio_codec"], utc_now())
            )
            conn.commit()
            added += 1
            print(f"ADDED  {path.name}  ({meta['duration_seconds'] or 'unknown'} sec)")
        except (OSError, subprocess.CalledProcessError, json.JSONDecodeError, sqlite3.Error) as exc:
            errors += 1
            print(f"ERROR  {path.name}: {exc}", file=sys.stderr)
    conn.close()
    print(f"\nScan complete: {added} added, {skipped} already cataloged, {errors} errors.")
    return 1 if errors else 0


def list_vods() -> None:
    conn = connect()
    rows = conn.execute(
        """SELECT id, filename, duration_seconds, width, height, status, added_at
           FROM vods ORDER BY added_at ASC"""
    ).fetchall()
    conn.close()
    if not rows:
        print("No VODs cataloged yet. Add your own recordings to data/inbox/ and run scan.")
        return
    for row in rows:
        ident, name, duration, width, height, status, added = row
        mins = f"{duration / 60:.1f} min" if duration else "duration unknown"
        dimensions = f"{width}x{height}" if width and height else "dimensions unknown"
        print(f"#{ident} [{status}] {name} — {mins}, {dimensions} — {added}")


def main() -> int:
    parser = argparse.ArgumentParser(description="JAMMAR86 local VOD catalog")
    parser.add_argument("command", choices=("init", "scan", "list"))
    args = parser.parse_args()
    if args.command == "init":
        INBOX.mkdir(parents=True, exist_ok=True)
        (DATA / "working").mkdir(parents=True, exist_ok=True)
        (DATA / "clips").mkdir(parents=True, exist_ok=True)
        connect().close()
        print(f"Initialized local workspace at: {DATA}")
        return 0
    if args.command == "scan":
        return scan()
    list_vods()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
