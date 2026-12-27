# JAMMAR86 VOD Engine

A no-subscription-first, local processing foundation for the JAMMAR86 content workflow.

## Design

- **Single source:** completed JAMMAR86 YouTube VODs.
- **Intake:** place VOD files that you own or are authorized to process in `data/inbox/`. For the first version, obtain your own archived streams through YouTube Studio's creator download/export controls. This tool does not scrape YouTube or bypass platform restrictions.
- **Catalog:** SQLite tracks each file by SHA-256 so the same recording is not ingested twice.
- **Media inspection:** FFprobe reads duration and stream metadata.
- **Local transcription:** optional faster-whisper creates timestamped JSON transcripts and SRT subtitles without uploading VODs.
- **Clip rendering:** FFmpeg renders approved timestamps into 1080×1920 MP4 clips. The first renderer uses a centered crop; it does not yet perform face-aware reframing.
- **Next stages:** AI highlight ranking, smarter reframing, caption styling, and authorized platform publishing.

This is a local tool, not a hosted service. It does not upload recordings or publish posts. No API keys are needed for the intake stage.

## Requirements

- Python 3.10+
- FFmpeg and FFprobe installed and available on PATH
- Local disk space for source VODs and generated clips

## Quick start

From this directory:

```bash
python -m venv .venv
# Windows:
.venv\\Scripts\\activate
# macOS/Linux:
source .venv/bin/activate

mkdir -p data/inbox data/working data/clips
python jammar86_engine.py init
# Copy your own YouTube VOD files into data/inbox/
python jammar86_engine.py scan
python jammar86_engine.py list

# Optional: install local speech-to-text and transcribe a VOD
pip install -r requirements.txt
python media_pipeline.py transcribe "data/inbox/your-stream.mp4" --model small

# Render selected timestamps from a reviewed highlight manifest
python media_pipeline.py render "data/working/highlights.json"
```

On Windows PowerShell, create folders with:

```powershell
New-Item -ItemType Directory -Force data/inbox, data/working, data/clips
```

## Safety and privacy

- Do not commit VODs, clips, credentials, cookies, tokens, or private metadata to Git.
- Keep the working directory on a device/account you control.
- Only process recordings and music/guest content you have rights or permission to reuse.
- YouTube's Data API is not a general-purpose video-download API. Use creator-authorized download/export methods.
- The intake engine catalogs files. The optional media pipeline can transcribe locally and render clips from a timestamp manifest, but it does not yet autonomously select highlights or publish posts.

## Planned implementation phases

1. **Intake and deduplication** — implemented in this foundation.
2. **Transcription** — local faster-whisper transcription with timestamps (implemented as an optional stage).
3. **Highlight selection** — AI ranking adapter; Grok can be added when the owner is ready. Reviewed timestamp manifests are supported now.
4. **Rendering** — basic FFmpeg vertical rendering is implemented; face-aware reframing, branded subtitles, audio checks and visual QA remain.
5. **Publishing** — official/authorized platform integrations only; per-platform capability checks, quotas, retry handling, and duplicate prevention.
6. **Operations** — run logs, retention controls, pause switch, and health checks.

The public Field Lab Media website must never contain private engine controls or secrets.
