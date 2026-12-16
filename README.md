# EQ2 Speaker

Overlay for EverQuest 2 that translates NPC dialogue and quests from English and reads them aloud. Supports Russian, Polish, Ukrainian, German, Spanish and French. Everything runs locally, no API keys needed.

It reads NPC lines from the game log and quest text from a screenshot (OCR). The game process is never touched.

## Install

Download the installer from [Releases](https://github.com/pavel-labs/eq2-speaker/releases/latest). It isn't signed, so SmartScreen will complain.

The translation model is downloaded on first launch: about 110 MB for Russian, 630 MB for the other languages.

## Setup

1. Choose the EverQuest II folder in the settings.
2. Type `/log` in the game to turn logging on.
3. Open the quest journal, click "Select on screen" and draw a box around the text. Do the same for the new quest window.

Run the game windowed or borderless. If nothing is read aloud, install a voice for your language in Windows speech settings and restart the app.

| Hotkey     | Action                                 |
| ---------- | -------------------------------------- |
| Ctrl+Alt+Q | Read the open quest                    |
| Ctrl+Alt+S | Stop speaking                          |
| Ctrl+Alt+T | Lock the window, clicks go to the game |
| Ctrl+Alt+H | Hide or show the window                |

New quests are read automatically, once each.

## Known issues

- Only the visible part of a quest is read. Scroll down and press the hotkey again for the rest.
- If you move the quest window, select its area again.
- The built-in models get names and game terms wrong sometimes. Use the corrections list in the settings, or Ollama.

## Ollama

For better translations install [Ollama](https://ollama.com/download), select it in the settings and click "Download model". The default is `translategemma:4b` (3.3 GB). It runs on the CPU unless you enable the GPU option, which makes sense if you have more than 4 GB of VRAM.

## Development

Requires Node.js 22.

```sh
npm install
npm start
npm test
npm run test:model  # downloads the real models
npm run dist        # Windows installer
```

To publish a release, run the `release` workflow and choose the version bump. Only the repository owner can run it.

---

Fan project, not affiliated with Daybreak Game Company.
