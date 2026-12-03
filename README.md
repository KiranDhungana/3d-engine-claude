# What If animation

Stick-figure episodes rendered in code (Remotion). One topic line, or your own script, becomes a finished video. Commands run from this folder. The skill lives in `.claude/skills/what-if-animation/`. The renderer lives in `what-if-studio/`.

## Run

1. Double-click `SETUP.bat` once. It installs Node, FFmpeg, Python, Whisper, and the studio packages, and asks for `GEMINI_API_KEY` if you want the Gemini voice.
2. Double-click `KOKORO-SETUP.bat` once if you want the free local voice (the default in `what-if-studio/voice.json`). The first run downloads the voice model.
3. Double-click `PREVIEW-EXAMPLES.bat` to play the Rewind and CopyPaste examples.
4. Double-click `START.bat` and type a topic, or write `MY-SCRIPT.txt` and double-click `MAKE-FROM-MY-SCRIPT.bat`.

You approve the scene plan, then a short preview, before the full render. Finished videos land in `what-if-studio/out/<name>/<name>-final.mp4`.

Long scripts go in `LONG-SCRIPT.txt` (`## Chapter` lines start chapters). Double-click `MAKE-LONG-VIDEO.bat`.

Set the narrator in `what-if-studio/voice.json`. `"engine": "kokoro"` is local. `"engine": "gemini"` uses your Gemini key. Sound comes from local files only.

## What git keeps

Source and the small files required to install and run:

- Studio source: `what-if-studio/src`, `what-if-studio/public`, `package.json`, `package-lock.json`, `voice.json`, and the starter clips in `what-if-studio/library/sfx`
- Skills and kit scripts: `.claude/skills/`, `.claude/kit/*.py`, kit fonts, and `vendor/`
- Launchers: `SETUP.bat`, `setup.ps1`, `START.bat`, and the other `MAKE-*.bat` / `*.bat` files
- Reel source (scripts and shot data), not rendered videos
- Fetch scripts for extra assets: `library/polyhaven/fetch.py`, `library/sfx-doc/fetch.py`, `library/sfx-doc/SOURCES.txt`

Left out of git (recreated on the machine that runs the project):

| Left out | How it comes back |
| --- | --- |
| `node_modules/`, `.venv/` | `SETUP.bat` (`npm install`, `pip`) |
| `what-if-studio/out/`, reel `.mp4`, stills, audio, Blender frames | Render again |
| Per-reel copies of `people/` (models and skies) | Copied from `.claude/skills/zach-d-films/people` when a reel is made |
| `.claude/kit/models/` (Kokoro, ~330 MB) | `KOKORO-SETUP.bat` or the first voice run |
| `library/polyhaven/` model files | `python library/polyhaven/fetch.py id1,id2` |
| `library/sfx-doc/` sound files | Re-download from the URLs in `SOURCES.txt` (Mixkit: do not redistribute the files themselves) |
| `Universal Animation Library 2[Standard]` and its `.zip` | Third-party pack, not used by this studio |
| `_incoming/`, `graphify-out/` | Local backups and generated graphs |
| `.env` and API keys | Set `GEMINI_API_KEY` in the user environment (`SETUP.bat` can do this). Never commit the key. |
