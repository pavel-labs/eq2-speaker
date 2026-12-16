# EQ2 Speaker

An overlay for EverQuest 2 that translates NPC dialogue and quests from English into Russian, Polish, Ukrainian, German, Spanish or French and reads them aloud. Free, with no API keys: translation, text recognition and speech all run on your computer.

The app only reads the game's log file and a screenshot of the screen area you select. It does not touch the game process or its memory.

## Features

- Translates and voices NPC lines from the log as they appear
- "▶ Quest" button reads the quest currently open in your journal
- New quest windows are translated and voiced automatically, once per quest
- Settings for voices, speed, pitch, volume, text size, opacity, hotkeys and translation corrections

The interface is available in English, Polish and Russian.

## Getting started

1. Download the installer from [Releases](https://github.com/pavel-labs/eq2-speaker/releases/latest) and run it. It is not code-signed, so Windows SmartScreen may show a warning.
2. Start the app. The translation model is downloaded on first launch (about 110 MB for Russian, 630 MB shared by all other languages); after that no internet connection is needed.
3. In the settings, pick the languages and your EverQuest II folder, then type `/log` in the game.
4. Open the quest journal, click "Select on screen" and draw a box around the text. Do the same for the new quest window.

Run the game in windowed or borderless mode, and keep the overlay off the new quest area.

If there is no voice for your language, add one in Windows Settings → Time & language → Speech, then restart the app.

| Default hotkey | Action |
|---|---|
| Ctrl+Alt+Q | Read the open quest |
| Ctrl+Alt+S | Stop speaking |
| Ctrl+Alt+T | Lock the overlay and let clicks through to the game |
| Ctrl+Alt+H | Hide or show the overlay |

## Limitations

- Only the visible part of a quest is read. Scroll long text and press the button again.
- If you move the quest window in the game, select its area again.
- The built-in models are small, so names and game terms are sometimes mistranslated. See below for a stronger one.

## Better translation with Ollama

1. Install [Ollama](https://ollama.com/download).
2. In the app settings, under Translation, choose Ollama and click "Download model". The default is `translategemma:4b`, a 3.3 GB download.

It runs on the CPU by default so the game keeps its video memory. With more than 4 GB of VRAM, try the GPU option. If Ollama is unavailable, the app falls back to the built-in model.

## Development

Built with TypeScript, Electron, React, Tesseract.js and Transformers.js. Requires Node.js 22.

    npm install
    npm start            # run the app
    npm test             # unit tests
    npm run test:model   # check the real translation model (downloads it)
    npm run typecheck    # type check
    npm run dist         # build the Windows installer into dist/

- `src/main`: log, screen capture, OCR, translation, window
- `src/ui`: interface and speech
- `src/shared.ts`: settings, languages and types shared between processes
- `src/i18n.ts`: interface texts

### Releasing

Versions follow [semver](https://semver.org). Pushes do not trigger builds. The repository owner starts a release manually: Actions → release → Run workflow, then picks `patch`, `minor`, `major`, or `current` to release the version already in `package.json`. The workflow runs the checks, builds the installer, commits the version, tags it and publishes a GitHub release.

Unofficial fan project, not affiliated with Daybreak Game Company.
