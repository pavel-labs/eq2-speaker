# Questlingo

Overlay that translates NPC dialogue and quests in games from English and reads them aloud. Everything runs locally, no API keys needed.

- **Games:** EverQuest II and Dungeons & Dragons Online have their own modes, any other game works through a selected area of the screen.

- **Interface:** English, Belarusian, Czech, French, German, Polish, Russian, Spanish and Ukrainian.
- **Translation and voices:** Czech, French, German, Polish, Russian, Spanish and Ukrainian.

It takes text from the screen (OCR) and from the EverQuest II chat log. The game process is never touched.

Before version 0.6 the app was called EQ2 Speaker. It updates itself and keeps your settings.

## Install

Download the installer from [Releases](https://github.com/pavel-labs/questlingo/releases/latest). It isn't signed, so SmartScreen will complain. Later versions are downloaded automatically, you can turn that off in the settings.

On first launch the app downloads a translation model (about 35 MB) and the voices for your language (up to 270 MB).

Run the game windowed or borderless.

## EverQuest II

1. Choose the EverQuest II folder in the settings.
2. Type `/log` in the game to turn logging on.
3. Open the quest journal, click "Select on screen" and draw a box around the text. Do the same for the new quest window.

New quests are read automatically, once each. If a quest does not fit in the window, scroll down and press the hotkey again: only the new part is read.

## Dungeons & Dragons Online

Here NPC lines are read from the screen too, there is no log to set up. Choose the game in the settings and select three areas:

- **NPC dialog.** Talk to any NPC and draw a box around the whole window. Leave some room below it, because long texts make the window taller. The app takes the NPC's name from the window, reads the text in the voice of that NPC and shows a translation of your possible replies.
- **Chat with the Dungeon Master.** Open the General tab and draw a box around its text. Only the `(Dungeon Master):` lines are read, by the narrator. You may want to turn off the original Dungeon Master audio in the game options.
- **Quest journal.** Draw a box around the quest details and press the hotkey to read them.

## Other games

Choose "Other game" in the settings and select the areas:

- **Dialog or quest text.** Open a dialog in the game and draw a box around the text only, without buttons and the window frame. Everything new that appears there is translated and read aloud.
- **NPC name** (optional). With it every NPC gets a voice of their own, without it the narrator reads everything.
- **Quest journal.** It is read when you press the hotkey.

The game has to be in English, and its text has to stay in one place. Decorative fonts are recognized worse.

## Hotkeys

| Hotkey     | Action                                 |
| ---------- | -------------------------------------- |
| Ctrl+Alt+Q | Read the open quest                    |
| Ctrl+Alt+S | Stop speaking                          |
| Ctrl+Alt+T | Lock the window, clicks go to the game |
| Ctrl+Alt+H | Hide or show the window                |

## Narrator and voices

A narrator reads the quests and the Dungeon Master's lines, and every NPC has a voice of their own. The voice depends on the name, so it stays the same between sessions. Ogres sound deep, gnomes high, ghosts have an echo.

To change the voice or the character of an NPC, click their name in the list. The narrator is chosen in the settings.

## Names and terms

Put your own translations of names under "Names and terms" in the settings, one per line:

```
Blackburrow = Чёрная Нора
Guard Bo = Стражник Бо
```

They are inserted as is, without changing the ending. Use "Translation corrections" to fix words in the finished translation.

## Known issues

- If you move a game window, select its area again.
- In Dungeons & Dragons Online the app recognizes NPC text by its golden color on a dark window.
- The translation models are small and make mistakes, mostly with rare fantasy words.
- Czech and Ukrainian have only one voice, so NPCs differ only in pitch and character.
- There is no translation into Belarusian yet, only the interface.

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

Every game has its own file in `src/main/games`. To add a game, implement `GameReader` there and add it to `GAMES` in `src/shared.ts`, the type checker will point to the rest.

To publish a release, run the `release` workflow and choose the version bump. Only the repository owner can run it.

## Credits

- [Firefox Translations](https://github.com/mozilla/translations) models and [Bergamot](https://github.com/browsermt/bergamot-translator), MPL 2.0
- [Piper](https://github.com/rhasspy/piper) voices, run by [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx), Apache 2.0. The engine includes [eSpeak NG](https://github.com/espeak-ng/espeak-ng), GPL 3.0. Every voice has its own license, see `MODEL_CARD` in its folder.
- [Tesseract.js](https://github.com/naptha/tesseract.js), Apache 2.0

The code in this repository is licensed under [MIT](LICENSE).

Fan project, not affiliated with any game developer or publisher.
