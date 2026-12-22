# Clippy

[Clippy](https://felixrieseberg.github.io/clippy/) let's you run a variety of large language models (LLMs) locally on your computer while sticking with a user interface of the 1990s. Through Llama.cpp, it supports models in the popular GGUF format, which is to say most publicly available models. It comes with one-click installation support for Google's Gemma3, Meta's Llama 3.2, Microsoft's Phi-4, and Qwen's Qwen3.

It's a love letter and homage to the late, great Clippy, the assistant from Microsoft Office 1997. The character was designed by illustrator Kevan Atteberry, who created more than 15 potential characters for Microsoft's Office Assistants. This app is not affiliated, approved, or supported by Microsoft. Consider it software art. If you don't like it, consider it software satire.

It is also meant to be a reference implementation of [@electron/llm](https://github.com/electron/llm), hoping to help other developers of Electron apps make use of local language models.

## Features

- Simple, familiar, and classic chat interface. Send messages to your models, get a response.
- Batteries included: No complicated setup. Just open the app and chat away. Thanks to llama.cpp and `node-llama-cpp`, the app will automatically discover the most efficient way to run your models (Metal, CUDA, Vulkan, etc).
- Custom models, prompts, and parameters: Load your own downloaded models and play with the settings.
- Offline, local, free: Everything runs on your computers. The only network request Clippy makes is to check for updates (which you can disable).

## About this fork

This fork replaces the local models with hosted ones. Clippy answers through **Claude** (Anthropic API), **Gemini** (Google API) or **ChatGPT** (OpenAI API), so there is nothing to download and no GPU needed, but your messages leave your computer and usage is billed by the provider.

- **First start**: the chat window shows a short setup guide with links to the pages where you create an API key, and a field to paste it into. One provider is enough.
- **Settings > Provider**: choose who answers. _Manual_ always uses the selected one. _Automatic_ (needs at least two keys) picks per message with a simple local rule that costs nothing: short questions go to Gemini, long or demanding ones (explanations, writing) go to Claude, programming goes to a stronger Claude model, and another one steps in if the first one fails. The settings call this stage "Claude Code"; it uses the Claude API with your key, not the Claude Code program, and has no access to your files. Its default, `claude-opus-5-6`, costs about 40 times as much per token as `claude-haiku-5-5` and can be changed, or the stage can be switched off. ChatGPT steps in for a missing or failing provider. Start a message with `/claude`, `/gemini`, `/chatgpt` or `/code` to pick by hand. Each answer shows who wrote it. The model lists are loaded from the providers each time, so new models appear without an app update; your chosen model stays until you change it. Keys can be replaced or removed here. Defaults: `claude-haiku-5-5`, `gemini-3.8-flash` and `gpt-6-luna`.
- **Keys** are encrypted with the operating system's keychain (Electron `safeStorage`), stay in the main process and are never exposed to the window code.
- **Autostart and position**: the app adds itself to the programs started at sign-in (switch off in Settings > Appearance). The character starts in the bottom right corner of the primary screen and returns there when the screen resolution changes. You can drag it anywhere in between, or lock it to the corner in Settings > Appearance.
- **No taskbar button**: Clippy only shows on the desktop. Start it again to bring it to the front and open the chat; right-click the character and choose File > Quit Clippy to close it.
- **Speech bubble**: the chat is shown in a speech bubble above the character instead of a retro window. It is only as tall as its content and its color can be changed in Settings > Appearance: pale yellow, white, or dark gray. The white one looks like the light theme of the Claude app. The dark one looks like the Rainmeter skin "illustro" and at the same transparency setting. The transparency (0% is solid) is remembered per color; by default yellow and white are solid and the dark one has 30%. Checkboxes, radio buttons, sliders and scrollbars use a modern flat style.
- **Web search**: only the free one, through Gemini. In automatic mode questions about something current go there. Clippy finds out which model the account may use: `gemini-2.5-flash` and `gemini-2.5-flash-lite` search 500 times a day without a paid plan, but Google no longer offers them to new accounts; `gemini-3.5-flash-lite` searches 5,000 times a month for free, but needs billing to be set up (checked in December 2026). Clippy counts the searches itself and says so when the limit is reached. Sources and Google's search suggestions are shown below such answers, as its terms require. It can be switched off in Settings > Provider.
- **New chat**: the button at the top left of the speech bubble starts a new chat (also Ctrl+N or File > New Chat). The old one stays in the chat history.
- **Voice input** (Windows 11): the microphone in the message field starts Windows voice typing (the same as Win+H), which types what you say into the message field. Speech recognition is done by Windows through Microsoft's online service, in the language of the active keyboard layout. Another click on the microphone ends it, and if nothing is said for 20 seconds, Clippy closes the panel as well.
- **Animations**: Clippy uses nearly all of its original animations. It greets you, points at the bubble, works while it waits for an answer, reacts to errors, deleted chats and settings, looks towards the mouse, falls asleep after a while and waves goodbye. The animation of an answer is picked by the model. How often it moves by itself and how big it is can be set in Settings > Appearance.
- **Fonts**: the Windows system font is the default; Tahoma, Trebuchet MS, the pixelated MS Sans Serif and Raleway (bundled, SIL Open Font License) can be chosen in Settings > Appearance.
- **Language**: the interface is available in English and German. It follows the system language on first start and can be switched in Settings > Appearance or in the app menu. Clippy always answers in the language of the interface, whatever language you write in.
- **Updates**: the automatic updater is switched off, because it would replace this build with the original app.

### Windows installer

The workflow in `.github/workflows/build.yml` builds an unsigned `Clippy-<version>-setup-x64.exe` on GitHub Actions. The latest one can be downloaded without signing in: [Clippy-Windows-Setup.exe](https://github.com/H0LZH0LZ/clippy/releases/latest/download/Clippy-Windows-Setup.exe). Because the file is not code-signed, Windows SmartScreen shows a warning on first launch.

The feature list below describes the original app and is kept for reference.

## Non-Features

Countless little chat apps for local LLMs exist out there. Many of them are likely better - and that's okay. This project isn't trying to be your best chat bot. I'd like you to enjoy a weird mix of nostalgia for 1990s technology paired with one the most magical technologies we can run on our computers in 2025.

## Downloading More Models

Clippy supports (thanks to Llama.cpp) most GGUF models. You can find GGUF models in plenty of online sources - I tend to go with models quantized by [TheBloke](https://huggingface.co/thebloke) or [Unsloth](https://huggingface.co/unsloth).

## Acknowledgements

Thanks to:

- I am so grateful to Microsoft - not only for everything they've done for Electron, but also for giving us one of the most iconic characters and designs of computing history.
- [Kevan Atteberry](https://www.kevanatteberry.com/) for Clippy
- [Jordan Scales (@jdan)](https://github.com/jdan) for the Windows 98 design
- [Pooya Parsa (@pi0)](https://github.com/pi0) for being the (as far as I know) person to extract the length of each frame from the Clippy spritesheet.
- [node-llama-cpp](https://github.com/withcatai/node-llama-cpp) for squeezing llama.cpp into Node.js
