/**
 * Translations shared by the main process (menus, dialogs, errors) and the
 * renderer (everything in the speech bubble).
 */

export type Language = "en" | "de";

export const LANGUAGES: Record<Language, string> = {
  en: "English",
  de: "Deutsch",
};

const en = {
  // Bubble
  "bubble.chat": "Chat",
  "bubble.history": "History",
  "bubble.settings": "Settings",
  "bubble.close": "Close",

  // Chat
  "chat.placeholder": "Type a message, press Enter to send...",
  "chat.placeholderNoKey": "Add an API key in Settings > Models...",
  "chat.send": "Send",
  "chat.avatarAi": "AI",
  "chat.abort": "Abort",
  "chat.error": "Sorry, that request did not go through:",
  "chat.voice": "Voice input",

  // Chat history
  "chat.copyAnswer": "Copy answer",
  "chat.speak": "Read aloud",
  "chat.stopSpeaking": "Stop reading",
  "chat.deleteMessage": "Delete question and answer",
  "chat.deleteQuestion": "Delete?",
  "chat.deleteConfirm": "Click again to delete",
  "chat.copyCode": "Copy code",
  "chat.copied": "Copied",
  "chats.heading": "Chats",
  "chats.openHint": "Double-click to open the chat",
  "chats.deleteSelected": "Delete",
  "chats.deleteAll": "Delete all",
  "chats.confirmDelete": "Delete this chat?",
  "chats.confirmDeleteAll": "Delete ALL chats? This cannot be undone.",
  "chats.rename": "Rename",
  "chats.export": "Export",
  "chats.exportUser": "You",
  "chats.exportFailed": "The chat could not be saved.",
  "chats.name": "Name",
  "chats.lastUpdated": "Changed",

  // Settings tabs
  "tab.appearance": "Appearance",
  "tab.provider": "Models",
  "tab.parameters": "Prompt",
  "tab.about": "About",

  // Appearance
  "appearance.language": "Language",
  "appearance.languageLabel": "Language:",
  "appearance.character": "Clippy",
  "appearance.animations": "Animations:",
  "appearance.animationsHint": "Pause between two animations",
  "appearance.never": "never",
  "appearance.clippySize": "Size:",
  "appearance.speech": "Speech Output",
  "appearance.readAloud": "Read answers aloud automatically",
  "appearance.startup": "Startup and Position",
  "appearance.openAtLogin": "Start Clippy automatically at sign-in",
  "appearance.lockBottomRight": "Lock Clippy to the bottom right",
  "appearance.window": "Window Options",
  "appearance.clippyOnTop": "Clippy always on top",
  "appearance.chatOnTop": "Speech bubble always on top",
  "appearance.alwaysOpenChat": "Open the speech bubble at startup",
  "appearance.android": "Android",
  "appearance.showOverApps": "Show Clippy on top of other apps",
  "appearance.hideOnFullscreen": "Hide while a program is full screen",
  "appearance.bubble": "Speech Bubble",
  "appearance.bubbleColor": "Color:",
  "color.yellow": "Yellow",
  "color.system": "Automatic (light or dark)",
  "color.white": "White",
  "color.darkgray": "Dark",
  "appearance.transparency": "Transparency:",
  "appearance.font": "Font Options",
  "appearance.fontSize": "Font size:",
  "appearance.fontFamily": "Font:",
  "appearance.fontSystem": "System font",
  "appearance.reset": "Reset",

  // Provider
  "provider.who": "Who answers?",
  "provider.auto": "Automatic model choice",
  "provider.useClaudeCode": "Programming questions to Claude Code",
  "provider.autoNeedsKeys": " (needs at least two keys)",
  "provider.claudeDescription": "by Anthropic",
  "provider.geminiDescription": "by Google",
  "provider.openaiDescription": "by OpenAI",
  "provider.needsKey": " (key missing)",
  "provider.connected": "(connected)",
  "provider.notSetUp": "(not set up)",
  "provider.howTo": "Get a {provider} API key",
  "provider.apiKey": "API key",
  "provider.replaceKey": "Replace API key",
  "provider.saveKey": "Save key",
  "provider.removeKey": "Remove key",
  "provider.model": "Model",
  "provider.autoModel": "Automatic ({model})",
  "provider.recommended": "Recommended: {model}. {reason}",
  "provider.reason.claude": "Fast and cheap, good for everyday questions.",
  "provider.reason.code": "Strong at programming, but costs more.",
  "provider.reason.gemini": "Fast and economical, good for short questions.",
  "provider.reason.openai": "Cheap and quick, good for short questions.",
  "provider.useWebSearch": "Search Google for current topics",
  "chat.webSearch":
    "[Searching] I opened your browser and searched Google for: {link}",
  "error.noBrowser": "The browser could not be opened.",
  "provider.codeModel": "Model for programming questions",
  "provider.noKeychain":
    "No keychain available: the key is kept only until Clippy quits.",
  "provider.geminiKeyPlaceholder": "Paste your Gemini API key",
  "provider.storageNote":
    "Keys are stored encrypted on this device only. Your messages go to the chosen provider, which bills the usage to your account there.",

  // Setup guide
  "setup.welcome": "Welcome to Clippy!",
  "setup.homage":
    "This app is a love letter and homage to the late, great Clippy, the assistant from Microsoft Office 1997. It is not affiliated, approved, or supported by Microsoft.",
  "setup.intro":
    "Before we can chat, connect at least one AI service. You need an API key from Anthropic (Claude), Google (Gemini) or OpenAI (ChatGPT). One is enough, and you can add the others later in Settings > Models.",
  "setup.outro":
    "As soon as a key is saved, the chat opens here. By the way, you can open or close this speech bubble by clicking right on Clippy's head.",

  // Prompt
  "prompt.legend": "System Prompt",
  "prompt.label":
    'Sent with every message. "[LIST OF ANIMATIONS]" is replaced by the available animations.',
  "prompt.reset": "Reset",
  "prompt.confirmReset":
    "Reset the system prompt to the default? Your changes will be lost.",

  // Configuration
  "update.checking": "Looking for updates…",
  "update.latest": "You have the latest version ({version}).",
  "update.downloading":
    "A new version is being downloaded in the background. Clippy uses it from the next start on.",
  "update.ready": "A new version is ready. Clippy uses it after a restart.",
  "update.available": "Clippy {version} is available.",
  "update.failed": "Could not look for updates. Please try again later.",
  "update.restart": "Restart",
  "update.openPage": "Open download page",
  "update.later": "Later",
  "update.clickToRestart": "Click here to restart Clippy now.",
  "update.clickToOpen": "Click here to download it.",
  "update.noticeReady": "New version ready",
  "update.auto": "Update automatically",
  "update.announce": "Tell me about new versions",
  "update.check": "Look for updates now",
  "config.legend": "Configuration",
  "config.text":
    "Clippy keeps its configuration in JSON files. Restart Clippy after editing them.",
  "config.open": "Open configuration",
  "config.openDebug": "Open debug file",

  // About

  // Menu
  "menu.file": "File",
  "menu.showClippy": "Show Clippy",
  "menu.minimizeClippy": "Minimize Clippy",
  "menu.size": "Size:",
  "menu.view": "View",
  "menu.edit": "Edit",
  "menu.window": "Window",
  "menu.help": "Help",
  "menu.undo": "Undo",
  "menu.redo": "Redo",
  "menu.cut": "Cut",
  "menu.copy": "Copy",
  "menu.paste": "Paste",
  "menu.delete": "Delete",
  "menu.selectAll": "Select All",
  "menu.close": "Close Window",
  "menu.toggleDevTools": "Toggle Developer Tools",
  "menu.resetZoom": "Actual Size",
  "menu.zoomIn": "Zoom In",
  "menu.zoomOut": "Zoom Out",
  "menu.copyLink": "Copy Link",
  "menu.searchWithGoogle": "Search with Google",
  "menu.learnSpelling": "Learn Spelling",
  "menu.newChat": "New Chat",
  "bubble.newChatHint": "Start a new chat. The old one stays under History.",
  "menu.quit": "Quit Clippy",
  "menu.settings": "Settings",
  "menu.language": "Language",
  "menu.checkForUpdates": "Check for Updates…",
  "menu.chat": "Chat",
  "menu.chatHistory": "Chat History",
  "menu.general": "General",
  "menu.clippyOnTop": "Always Show Clippy on Top",
  "menu.chatOnTop": "Always Show Speech Bubble on Top",
  "menu.toggleChat": "Toggle Speech Bubble",
  "menu.website": "Open Clippy Website",
  "menu.reportIssue": "Report an Issue",
  "menu.debugger": "Enable Main Process Debugger",
  "menu.openLogs": "Open Logs",
  "menu.logsErrorTitle": "Error",
  "menu.logsError": "Failed to open logs. The error was: {error}",

  // Dialogs and errors from the main process
  "error.noKey": "No API key saved yet. Add one in Settings > Models.",
  "error.noKeyFor":
    "No API key saved for {provider}. Add one in Settings > Models.",
  "error.keyRejected":
    "The API key was rejected. Check it in Settings > Models.",
  "error.modelNotFound":
    "The model was not found. Check the model name in Settings > Models. ({message})",
  "error.noCredit":
    "The account has no credit left. Add some in the billing settings of the provider.",
  "error.rateLimit": "Rate limit or quota reached. Try again in a moment.",
};

export type TranslationKey = keyof typeof en;

const de: Record<TranslationKey, string> = {
  "bubble.chat": "Chat",
  "bubble.history": "Verlauf",
  "bubble.settings": "Einstellungen",
  "bubble.close": "Schließen",

  "chat.placeholder": "Nachricht eingeben, mit Enter senden...",
  "chat.placeholderNoKey":
    "API-Schlüssel unter Einstellungen > Modelle hinzufügen...",
  "chat.send": "Senden",
  "chat.avatarAi": "KI",
  "chat.abort": "Abbrechen",
  "chat.error": "Die Anfrage ist leider fehlgeschlagen:",
  "chat.voice": "Spracheingabe",

  "chat.copyAnswer": "Antwort kopieren",
  "chat.speak": "Vorlesen",
  "chat.stopSpeaking": "Vorlesen beenden",
  "chat.deleteMessage": "Frage und Antwort löschen",
  "chat.deleteQuestion": "Löschen?",
  "chat.deleteConfirm": "Zum Löschen noch einmal klicken",
  "chat.copyCode": "Code kopieren",
  "chat.copied": "Kopiert",
  "chats.heading": "Chats",
  "chats.openHint": "Doppelklick öffnet den Chat",
  "chats.deleteSelected": "Löschen",
  "chats.deleteAll": "Alle löschen",
  "chats.confirmDelete": "Diesen Chat löschen?",
  "chats.confirmDeleteAll":
    "ALLE Chats löschen? Das lässt sich nicht rückgängig machen.",
  "chats.rename": "Umbenennen",
  "chats.export": "Exportieren",
  "chats.exportUser": "Du",
  "chats.exportFailed": "Der Chat konnte nicht gespeichert werden.",
  "chats.name": "Name",
  "chats.lastUpdated": "Geändert",

  "tab.appearance": "Darstellung",
  "tab.provider": "Modelle",
  "tab.parameters": "Prompt",
  "tab.about": "Info",

  "appearance.language": "Sprache",
  "appearance.languageLabel": "Sprache:",
  "appearance.character": "Clippy",
  "appearance.animations": "Animationen:",
  "appearance.animationsHint": "Pause zwischen zwei Animationen",
  "appearance.never": "nie",
  "appearance.clippySize": "Größe:",
  "appearance.speech": "Sprachausgabe",
  "appearance.readAloud": "Antworten automatisch vorlesen",
  "appearance.startup": "Start und Position",
  "appearance.openAtLogin": "Clippy automatisch starten bei Anmeldung",
  "appearance.lockBottomRight": "Clippy unten rechts fixieren",
  "appearance.window": "Fensteroptionen",
  "appearance.clippyOnTop": "Clippy immer im Vordergrund",
  "appearance.chatOnTop": "Sprechblase immer im Vordergrund",
  "appearance.alwaysOpenChat": "Sprechblase beim Start öffnen",
  "appearance.android": "Android",
  "appearance.showOverApps": "Clippy über anderen Apps anzeigen",
  "appearance.hideOnFullscreen": "Bei Programmen im Vollbild ausblenden",
  "appearance.bubble": "Sprechblase",
  "appearance.bubbleColor": "Farbe:",
  "color.yellow": "Gelb",
  "color.system": "Automatisch (hell oder dunkel)",
  "color.white": "Weiß",
  "color.darkgray": "Dunkel",
  "appearance.transparency": "Transparenz:",
  "appearance.font": "Schrift",
  "appearance.fontSize": "Schriftgröße:",
  "appearance.fontFamily": "Schriftart:",
  "appearance.fontSystem": "Systemschrift",
  "appearance.reset": "Zurücksetzen",

  "provider.who": "Wer antwortet?",
  "provider.auto": "Automatische Modellauswahl",
  "provider.useClaudeCode": "Programmierfragen an Claude Code",
  "provider.autoNeedsKeys": " (braucht mindestens zwei Schlüssel)",
  "provider.claudeDescription": "von Anthropic",
  "provider.geminiDescription": "von Google",
  "provider.openaiDescription": "von OpenAI",
  "provider.needsKey": " (Schlüssel fehlt)",
  "provider.connected": "(verbunden)",
  "provider.notSetUp": "(nicht eingerichtet)",
  "provider.howTo": "API-Schlüssel für {provider} erstellen",
  "provider.apiKey": "API-Schlüssel",
  "provider.replaceKey": "API-Schlüssel ersetzen",
  "provider.saveKey": "Schlüssel speichern",
  "provider.removeKey": "Schlüssel entfernen",
  "provider.model": "Modell",
  "provider.autoModel": "Automatisch ({model})",
  "provider.recommended": "Empfehlung: {model}. {reason}",
  "provider.reason.claude": "Schnell und günstig, gut für Alltagsfragen.",
  "provider.reason.code": "Stark beim Programmieren, kostet aber mehr.",
  "provider.reason.gemini": "Schnell und sparsam, gut für kurze Fragen.",
  "provider.reason.openai": "Günstig und flott, gut für kurze Fragen.",
  "provider.useWebSearch": "Aktuelles bei Google suchen",
  "chat.webSearch":
    "[Searching] Ich habe deinen Browser geöffnet und bei Google gesucht: {link}",
  "error.noBrowser": "Der Browser ließ sich nicht öffnen.",
  "provider.codeModel": "Modell für Programmierfragen",
  "provider.noKeychain":
    "Kein Schlüsselbund verfügbar: Der Schlüssel bleibt nur erhalten, bis Clippy beendet wird.",
  "provider.geminiKeyPlaceholder": "Gemini-API-Schlüssel einfügen",
  "provider.storageNote":
    "Schlüssel werden verschlüsselt und nur auf diesem Gerät gespeichert. Deine Nachrichten gehen an den gewählten Anbieter, der die Nutzung über dein Konto dort abrechnet.",

  "setup.welcome": "Willkommen bei Clippy!",
  "setup.homage":
    "Diese App ist eine Hommage an Clippy, den Assistenten aus Microsoft Office 1997. Sie steht in keiner Verbindung zu Microsoft und wird von Microsoft weder unterstützt noch gebilligt.",
  "setup.intro":
    "Bevor wir chatten können, verbinde mindestens einen KI-Dienst. Du brauchst einen API-Schlüssel von Anthropic (Claude), Google (Gemini) oder OpenAI (ChatGPT). Einer genügt, die anderen kannst du später unter Einstellungen > Modelle ergänzen.",
  "setup.outro":
    "Sobald ein Schlüssel gespeichert ist, öffnet sich hier der Chat. Übrigens: Mit einem Klick auf Clippys Kopf öffnest und schließt du diese Sprechblase.",

  "prompt.legend": "System-Prompt",
  "prompt.label":
    'Wird mit jeder Nachricht gesendet. "[LIST OF ANIMATIONS]" wird durch die verfügbaren Animationen ersetzt.',
  "prompt.reset": "Zurücksetzen",
  "prompt.confirmReset":
    "System-Prompt auf den Standard zurücksetzen? Deine Anpassungen gehen verloren.",

  "update.checking": "Suche nach Updates …",
  "update.latest": "Du hast die neueste Version ({version}).",
  "update.downloading":
    "Eine neue Version wird im Hintergrund geladen. Clippy nutzt sie ab dem nächsten Start.",
  "update.ready":
    "Eine neue Version ist bereit. Clippy nutzt sie nach einem Neustart.",
  "update.available": "Clippy {version} ist verfügbar.",
  "update.failed":
    "Die Suche nach Updates hat nicht geklappt. Versuche es später noch einmal.",
  "update.restart": "Neu starten",
  "update.openPage": "Download-Seite öffnen",
  "update.later": "Später",
  "update.clickToRestart": "Klicke hier, um Clippy jetzt neu zu starten.",
  "update.clickToOpen": "Klicke hier, um sie herunterzuladen.",
  "update.noticeReady": "Neue Version bereit",
  "update.auto": "Automatisch aktualisieren",
  "update.announce": "Auf neue Versionen hinweisen",
  "update.check": "Jetzt nach Updates suchen",
  "config.legend": "Konfiguration",
  "config.text":
    "Clippy speichert seine Konfiguration in JSON-Dateien. Starte Clippy nach dem Bearbeiten neu.",
  "config.open": "Konfiguration öffnen",
  "config.openDebug": "Debug-Datei öffnen",

  "menu.file": "Datei",
  "menu.showClippy": "Clippy anzeigen",
  "menu.minimizeClippy": "Clippy minimieren",
  "menu.size": "Größe:",
  "menu.view": "Ansicht",
  "menu.edit": "Bearbeiten",
  "menu.window": "Fenster",
  "menu.help": "Hilfe",
  "menu.undo": "Rückgängig",
  "menu.redo": "Wiederholen",
  "menu.cut": "Ausschneiden",
  "menu.copy": "Kopieren",
  "menu.paste": "Einfügen",
  "menu.delete": "Löschen",
  "menu.selectAll": "Alles auswählen",
  "menu.close": "Fenster schließen",
  "menu.toggleDevTools": "Entwicklertools ein-/ausblenden",
  "menu.resetZoom": "Originalgröße",
  "menu.zoomIn": "Vergrößern",
  "menu.zoomOut": "Verkleinern",
  "menu.copyLink": "Link kopieren",
  "menu.searchWithGoogle": "Mit Google suchen",
  "menu.learnSpelling": "Zum Wörterbuch hinzufügen",
  "menu.newChat": "Neuer Chat",
  "bubble.newChatHint":
    "Neuen Chat beginnen. Der alte bleibt unter „Verlauf“ erhalten.",
  "menu.quit": "Clippy beenden",
  "menu.settings": "Einstellungen",
  "menu.language": "Sprache",
  "menu.checkForUpdates": "Nach Updates suchen…",
  "menu.chat": "Chat",
  "menu.chatHistory": "Chatverlauf",
  "menu.general": "Allgemein",
  "menu.clippyOnTop": "Clippy immer im Vordergrund",
  "menu.chatOnTop": "Sprechblase immer im Vordergrund",
  "menu.toggleChat": "Sprechblase ein-/ausblenden",
  "menu.website": "Clippy-Website öffnen",
  "menu.reportIssue": "Problem melden",
  "menu.debugger": "Debugger für den Hauptprozess aktivieren",
  "menu.openLogs": "Protokolle öffnen",
  "menu.logsErrorTitle": "Fehler",
  "menu.logsError":
    "Die Protokolle konnten nicht geöffnet werden. Der Fehler war: {error}",

  "error.noKey":
    "Noch kein API-Schlüssel gespeichert. Füge einen unter Einstellungen > Modelle hinzu.",
  "error.noKeyFor":
    "Für {provider} ist kein API-Schlüssel gespeichert. Füge ihn unter Einstellungen > Modelle hinzu.",
  "error.keyRejected":
    "Der API-Schlüssel wurde abgelehnt. Prüfe ihn unter Einstellungen > Modelle.",
  "error.modelNotFound":
    "Das Modell wurde nicht gefunden. Prüfe den Modellnamen unter Einstellungen > Modelle. ({message})",
  "error.noCredit":
    "Das Konto hat kein Guthaben mehr. Lade es in den Abrechnungseinstellungen des Anbieters auf.",
  "error.rateLimit":
    "Limit oder Kontingent erreicht. Versuche es gleich noch einmal.",
};

const TRANSLATIONS: Record<Language, Record<TranslationKey, string>> = {
  en,
  de,
};

/**
 * Look up a text in the given language.
 *
 * @param language The language to use
 * @param key The text to look up
 * @param values Replacements for {placeholders} in the text
 */
export function translate(
  language: Language | undefined,
  key: TranslationKey,
  values: Record<string, string> = {},
): string {
  const table = TRANSLATIONS[language || "en"] || en;
  let text = table[key] ?? en[key] ?? key;

  for (const [name, value] of Object.entries(values)) {
    text = text.split(`{${name}}`).join(value);
  }

  return text;
}

const ANSWER_LANGUAGES: Record<Language, string> = {
  en: "English",
  de: "German",
};

/**
 * Add the rule that answers use the language of the interface. It is appended
 * for every request, so it also applies to a custom system prompt.
 */
export function withAnswerLanguage(
  systemPrompt: string,
  language: Language | undefined,
): string {
  const name = ANSWER_LANGUAGES[language || "en"] || ANSWER_LANGUAGES.en;

  return `${systemPrompt}\n\nAlways answer in ${name}, no matter which language the user writes in or earlier messages use. If the user asks for a translation or a text in another language, only that text is in the other language and everything around it stays in ${name}. Animation keywords are not part of the answer text: write them exactly as listed and never translate them.`;
}

/**
 * Pick the app language for a system locale such as "de-DE" or "en-US".
 */
export function languageFromLocale(locale: string | undefined): Language {
  return (locale || "").toLowerCase().startsWith("de") ? "de" : "en";
}
