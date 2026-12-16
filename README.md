# EQ2 Speaker

Overlay for EverQuest 2 that translates NPC dialogue and quests from English and reads them aloud. Supports Russian, Polish, Ukrainian, German, Spanish and French. Everything runs locally, no API keys needed.

It reads NPC lines from the game log and quest text from a screenshot (OCR). The game process is never touched.

## Install

Download the installer from [Releases](https://github.com/pavel-labs/eq2-speaker/releases/latest). It isn't signed, so SmartScreen will complain. Later versions are downloaded automatically, you can turn that off in the settings.

On first launch the app downloads a translation model (about 35 MB) and the voices for your language (up to 270 MB).

## Setup

1. Choose the EverQuest II folder in the settings.
2. Type `/log` in the game to turn logging on.
3. Open the quest journal, click "Select on screen" and draw a box around the text. Do the same for the new quest window.

Run the game windowed or borderless.

| Hotkey     | Action                                 |
| ---------- | -------------------------------------- |
| Ctrl+Alt+Q | Read the open quest                    |
| Ctrl+Alt+S | Stop speaking                          |
| Ctrl+Alt+T | Lock the window, clicks go to the game |
| Ctrl+Alt+H | Hide or show the window                |

New quests are read automatically, once each. If a quest does not fit in the window, scroll down and press the hotkey again: only the new part is read.

## Narrator and voices

A narrator reads the quests, and every NPC has a voice of their own. The voice depends on the name, so it stays the same between sessions. Ogres sound deep, gnomes high, ghosts have an echo.

To change the voice or the character of an NPC, click their name in the list. The narrator is chosen in the settings.

## Names and terms

Put your own translations of names under "Names and terms" in the settings, one per line:

```
Blackburrow = Чёрная Нора
Guard Bo = Стражник Бо
```

They are inserted as is, without changing the ending. Use "Translation corrections" to fix words in the finished translation.

## Known issues

- If you move the quest window, select its area again.
- The translation models are small and make mistakes, mostly with rare fantasy words.

## Ollama

For better translations install [Ollama](https://ollama.com/download), select it in the settings and click "Download model". The default is `translategemma:4b` (3.3 GB). It runs on the CPU unless you enable the GPU option, which makes sense if you have more than 4 GB of VRAM.

## Development

Requires Node.js 22.

```sh
npm install
npm start
npm test
npm run test:model  # downloads real models and voices, about 1 GB
npm run dist        # Windows installer
```

To publish a release, run the `release` workflow and choose the version bump. Only the repository owner can run it.

## Credits

- [Firefox Translations](https://github.com/mozilla/translations) models and [Bergamot](https://github.com/browsermt/bergamot-translator), MPL 2.0
- [Piper](https://github.com/rhasspy/piper) voices, run by [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx), Apache 2.0. The engine includes [eSpeak NG](https://github.com/espeak-ng/espeak-ng), GPL 3.0. Every voice has its own license, see `MODEL_CARD` in its folder.
- [Tesseract.js](https://github.com/naptha/tesseract.js), Apache 2.0

The code in this repository is licensed under [MIT](LICENSE).

Fan project, not affiliated with Daybreak Game Company.
