# Code Assistant

Local **Electron** desktop app that captures your screen, sends it to **OpenAI** vision models, and returns a structured **problem breakdown plus solution** in one place. Optional **live transcript** (mic → Whisper → suggested reply), **chat** follow-ups, and a **debug** helper for errors and code.

Your **API key** is stored only on your machine (app user settings), not in this repository.

## Features

| Capability | Description |
|------------|-------------|
| **Capture & solve** | Full-display screenshot under the cursor, then automatic analyze → solution on a single **Result** view |
| **Live transcript** | One-shot listening: speak, pause ~1.4s, get transcription + short reply (add-on under the main result) |
| **Chat** | Multi-turn Q&A using current screenshots and the last analysis as context |
| **Debug** | Paste errors and code for structured AI feedback |
| **Voice** | Optional text-to-speech for AI output |
| **Packaging** | `electron-builder` targets **macOS (.dmg)** and **Windows (.exe)** — see [Distribution](#distribution) |

## Requirements

- **Node.js** 18+ (22 recommended)
- **OpenAI API key** ([platform.openai.com](https://platform.openai.com/api-keys))
- **macOS**: Screen Recording permission for captures; Microphone for live transcript

## Quick start

```bash
git clone git@github.com:Kirteshsharma9/code-assistant.git
cd code-assistant
npm install
npm run dev
```

One-command install + run:

```bash
npm install && npm run dev
```

In the app, open **Settings** and paste your API key. Then use **Capture screen & solve** or **Cmd/Ctrl+H**.

## Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Development (electron-vite) |
| `npm run build` | Production build → `out/` |
| `npm run start` | Run packaged `out/` (after `build`) |
| `npm run typecheck` | TypeScript check |
| `npm run dist:mac` | macOS `.dmg` + `.zip` in `release/` |
| `npm run dist:win` | Windows installer + portable `.exe` in `release/` |

## Keyboard shortcuts

| Shortcut | Action |
|----------|--------|
| **Cmd/Ctrl+H** | Capture full screen → run AI (problem + solution) |
| **Cmd/Ctrl+Enter** | Re-run AI on current screenshots |
| **Cmd/Ctrl+Shift+M** | Arm live transcript (speak, then pause) |
| **Cmd/Ctrl+B** | Toggle window visibility |
| **Cmd/Ctrl+L** | Delete last screenshot |
| **Cmd/Ctrl+R** | New problem (clear session) |
| **Cmd/Ctrl+Q** | Quit |
| **Arrows** | Nudge window |
| **Cmd/Ctrl+[` / `]`** | Opacity |
| **Cmd/Ctrl+-` / `=`** | Zoom |

## Configuration

- **Settings** in-app: models (analyze, solve, debug, chat, Whisper), preferred language, window opacity, zoom, macOS content protection.
- Optional env file: see [`.env.example`](./.env.example) (dev-only notes; the app persists the key via the Settings UI).

## Distribution

Unsigned macOS builds may require **Right-click → Open** the first time. For public distribution, consider **Apple notarization** and a **Windows code-signing** certificate.

CI: GitHub Actions workflow [`.github/workflows/release.yml`](.github/workflows/release.yml) can build macOS and Windows artifacts (manual dispatch or `v*` tags).

## Tech stack

- **Electron** + **electron-vite** + **TypeScript**
- **React 18** + **react-markdown**
- OpenAI **Chat Completions** (vision) + **Audio transcriptions** (Whisper)

## Project layout

```
electron/          # Main process, preload, IPC, screenshot & AI helpers
src/               # React renderer
shared/            # Shared types
electron-builder.yml
```

## Ethics & compliance

Use responsibly. Automated assistance during real interviews may violate employer, school, or platform rules. This tool is intended for **legitimate practice and learning**.

## License

Private / unlicensed unless otherwise specified by the repository owner.

## Repository

**SSH:** `git@github.com:Kirteshsharma9/code-assistant.git`  
**HTTPS:** `https://github.com/Kirteshsharma9/code-assistant.git`

### Connect this folder to GitHub

If the project is not a git repository yet, or you need to set `origin`:

```bash
chmod +x scripts/setup-git-remote.sh
./scripts/setup-git-remote.sh
```

Or manually:

```bash
git init
git branch -M main
git remote add origin git@github.com:Kirteshsharma9/code-assistant.git
git add .
git commit -m "Initial commit"
git push -u origin main
```
