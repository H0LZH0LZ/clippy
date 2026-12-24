# Clippy AI Assistant

🇩🇪 [Deutsch](README.md) · 🇬🇧 **English**

The paperclip from Microsoft Office 97 sits on your screen again and answers questions, this time with **Claude**,
**Gemini** or **ChatGPT**. For Windows and Linux.

<p align="center"><img src="web/img/chat-yellow-en.png" alt="Clippy's speech bubble with an example question and answer" width="380"></p>

> This edition is based on [Clippy by Felix Rieseberg](https://github.com/felixrieseberg/clippy). See
> [Compared with the original](#compared-with-the-original) for the differences.

### Links & documents
- **[Project page](https://h0lzh0lz.github.io/clippy/?lang=en)** – overview, guide and Clippy live to try out
- **[Download](#download)** – always the newest build, no account needed
- **[Original](https://github.com/felixrieseberg/clippy)** – with language models that run on your own computer

## Download
| System | File |
|---|---|
| Windows 10 and 11 | [Clippy-Windows-Setup.exe](https://github.com/H0LZH0LZ/clippy/releases/latest/download/Clippy-Windows-Setup.exe) |
| Ubuntu, Debian, Mint | [Clippy-Linux-x64.deb](https://github.com/H0LZH0LZ/clippy/releases/latest/download/Clippy-Linux-x64.deb) |
| Fedora, openSUSE | [Clippy-Linux-x64.rpm](https://github.com/H0LZH0LZ/clippy/releases/latest/download/Clippy-Linux-x64.rpm) |
| Android 8 and newer | [Clippy-Android.apk](https://github.com/H0LZH0LZ/clippy/releases/latest/download/Clippy-Android.apk) |

Mac versions are no longer built and are therefore no longer offered for download.

Clippy has no paid signature, so Windows and macOS show a warning on first launch:

- **Windows:** click **More info** and then **Run anyway**.
- **Mac** (only for the last published version)**:** drag Clippy to Applications, open it once and close the warning. Then go to System Settings > **Privacy &
  Security** and click **Open Anyway** at the bottom.
- **Linux:** `sudo apt install ./Clippy-Linux-x64.deb` or `sudo dnf install ./Clippy-Linux-x64.rpm`
- **Android:** Download the APK file and open it. Android asks once whether the browser may install apps. The app asks for the keys at the first start, like on a computer. In the settings under "Appearance", Clippy can also be shown on top of other apps.

The build for Linux is started and operated automatically each time, but not tested by hand on real devices.

## Setting up
Clippy needs an API key from at least one provider and shows how to get it on first launch:
[Claude](https://platform.claude.com/settings/keys), [Gemini](https://aistudio.google.com/apikey) or
[ChatGPT](https://platform.openai.com/settings/organization/api-keys). The provider bills the usage, separately from
subscriptions such as Claude Pro or ChatGPT Plus.

The project page explains it step by step:
**[Guide for each provider](https://h0lzh0lz.github.io/clippy/?lang=en#kap3)**.

## Using it
| Action | How |
|---|---|
| Open and close the chat | click Clippy's head |
| Bring Clippy to the front, on Windows also back behind other windows | click the icon next to the clock (Mac: menu bar) |
| Minimize Clippy | right-click the icon, then **Minimize Clippy**. A click on the icon brings it back |
| Menu, size, quit | right-click the icon |
| New chat | **+ New Chat** at the top left, the old one stays in the history |
| Open an old chat | double-click it in the **History**. It can also be renamed there or exported as a Markdown file |
| Hear an answer | speaker below the answer, another click stops it. Automatically in **Settings > Appearance** |
| Delete a single question | trash can below the answer, click twice to confirm. The answer goes with it |
| Hide during full screen | happens by itself, can be switched off in **Settings > Appearance** (Windows only) |
| Pick the provider by hand | start the message with `/claude`, `/gemini`, `/chatgpt` or `/code` |
| Search Google | "google …" or `/google`; questions about the weather, news or prices open the search by themselves |
| Speak instead of typing | microphone in the message field (Windows 11 only), another click ends it |

All settings are explained on the [project page](https://h0lzh0lz.github.io/clippy/?lang=en#kap4).

**Automatic model choice:** with at least two keys Clippy picks for each message. Short questions go to Gemini,
demanding ones to Claude, programming questions to a stronger Claude model ("Claude Code" in the settings; that is only
the name of this stage, the program Claude Code is not used). If one provider fails, another steps in. Clippy also picks
the model of each provider, or you set it in **Settings > Models**.

| Yellow | White | Dark |
|---|---|---|
| <img src="web/img/chat-yellow-en.png" alt="Yellow speech bubble" width="260"> | <img src="web/img/chat-white-en.png" alt="White speech bubble" width="260"> | <img src="web/img/chat-darkgray-en.png" alt="Dark speech bubble" width="260"> |

**Updates:** on Windows Clippy looks for new versions by itself, downloads them in the background and uses them from the
next start on. Clippy gives you a hint when it is ready. On Linux it tells you about them. This can be switched off in **Settings > About**.
Every Monday GitHub builds in the newest release of Electron 45 automatically, if Clippy passes its test with it
([workflow](.github/workflows/electron-update.yml)).

| Settings: Appearance | Settings: Models | Settings: Prompt | Settings: About |
|---|---|---|---|
| <img src="web/img/darstellung-en.png" alt="Settings: Appearance" width="200"> | <img src="web/img/modelle-en.png" alt="Settings: Models" width="200"> | <img src="web/img/prompt-en.png" alt="Settings: Prompt" width="200"> | <img src="web/img/info-en.png" alt="Settings: About" width="200"> |

## Compared with the original
| | Original | This edition |
|---|---|---|
| Answers | language model on your own computer | Claude, Gemini or ChatGPT over the internet |
| Works offline | yes | no |
| Cost | none | billed by the provider per use |
| Needs | model download, fast computer | API key, any computer |
| Your messages | stay on the computer | go to the chosen provider |
| Chat | window in the style of Windows 98 | speech bubble in three designs, adjustable transparency |
| Interface | English | English and German |
| Extras | load your own models | Google search, voice input (Windows 11), more animations, size from 50 to 150%, icon next to the clock |
| Updates | automatic | automatic, on Linux with a note to download it |

## Privacy
Clippy has no server of its own, needs no account and contains no advertising and no usage statistics.

- **Keys** are stored encrypted on the computer (Electron `safeStorage`). Without a system keychain Clippy only keeps
  them until it quits.
- **Chats**, settings and log are stored on the computer only, the chats without encryption.
- **Messages** go directly to the provider that answers, together with the chat so far. If a request fails with the
  automatic model choice, it goes to another provider a key has been entered for.
- **Short names for chats** come from the provider that answered in the chat. It gets an excerpt of it for that.
- **Google searches** open in the browser. **Voice input** is done by Windows through Microsoft's online service.
- **Updates:** Clippy asks GitHub at the start and every hour after that. This can be switched off.

What the providers do with the data and how to delete everything is explained on the
[project page](https://h0lzh0lz.github.io/clippy/?lang=en#kap6) in 6.2.

## Building it yourself
With [Node.js](https://nodejs.org/) 22:
```
npm ci
npm start           # run it
npm run make        # installer for your own system
```
| Folder | Purpose |
|---|---|
| `src/main/` | main process: windows, menu, icon, providers, keys |
| `src/renderer/` | character, speech bubble and settings |
| `src/router.ts`, `src/models.ts`, `src/web-search.ts` | who answers, recommended models, what is searched on Google |
| `web/`, `tools/build-site.sh` | project page |
| `tools/smoke-test.mjs` | starts and operates the finished app automatically |
| `.github/workflows/` | builds all editions and the project page on every push |

## Thanks and components
| Part | Thanks to | Licence |
|---|---|---|
| Electron, foundation of the app | [Felix Rieseberg and the Electron team](https://github.com/electron/electron) | MIT |
| React, interface | [React team](https://github.com/facebook/react) | MIT |
| Raleway, font | [Raleway project](https://github.com/impallari/Raleway) | SIL Open Font License 1.1 |
| Timing of the animations | [Pooya Parsa](https://github.com/pi0) | |
| The character | [Kevan Atteberry](https://www.kevanatteberry.com/), who drew it for Microsoft | belongs to Microsoft |

## Licence
**MIT licence** ([LICENSE.md](LICENSE.md)): original © 2025 Felix Rieseberg, modifications © 2026 Christian Holz.

Clippy, the character and all related artwork belong to Microsoft and are not covered by the MIT licence. This project
is an homage. It is not affiliated with, approved or supported by Microsoft.
