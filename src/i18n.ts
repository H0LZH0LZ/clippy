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
  "chat.placeholderNoKey": "Add an API key in Settings > Provider...",
  "chat.send": "Send",
  "chat.avatarAi": "AI",
  "chat.abort": "Abort",
  "chat.error": "Sorry, that request did not go through:",
  "chat.voice": "Voice input",

  // Chat history
  "chats.heading": "Chats",
  "chats.restore": "Open",
  "chats.deleteSelected": "Delete",
  "chats.deleteAll": "Delete all",
  "chats.confirmDelete": "Delete this chat?",
  "chats.confirmDeleteAll": "Delete ALL chats? This cannot be undone.",
  "chats.preview": "Preview",
  "chats.lastUpdated": "Last Updated",

  // Settings tabs
  "tab.appearance": "Appearance",
  "tab.provider": "Provider",
  "tab.parameters": "Prompt",
  "tab.advanced": "Advanced",
  "tab.about": "About",

  // Appearance
  "appearance.language": "Language",
  "appearance.languageLabel": "Language:",
  "appearance.character": "Clippy",
  "appearance.animations": "Animations:",
  "frequency.rare": "Rare",
  "frequency.medium": "Medium",
  "frequency.often": "Often",
  "appearance.clippySize": "Size:",
  "appearance.startup": "Startup and Position",
  "appearance.openAtLogin": "Start Clippy automatically at sign-in",
  "appearance.lockBottomRight": "Lock Clippy to the bottom right",
  "appearance.window": "Window Options",
  "appearance.clippyOnTop": "Clippy always on top",
  "appearance.chatOnTop": "Speech bubble always on top",
  "appearance.alwaysOpenChat": "Open the speech bubble at startup",
  "appearance.bubble": "Speech Bubble",
  "appearance.bubbleColor": "Color:",
  "color.yellow": "Yellow",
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
  "provider.auto": "Automatic",
  "provider.autoDescription":
    "short questions to Gemini, demanding ones to Claude",
  "provider.autoCodeDescription":
    "short questions to Gemini, demanding ones to Claude, programming to Claude Code",
  "provider.useClaudeCode":
    "Programming to Claude Code (stronger model, costs more)",
  "provider.autoNeedsKeys": " (needs at least two keys)",
  "provider.claudeDescription": "Anthropic's Claude",
  "provider.geminiDescription": "Google's Gemini",
  "provider.openaiDescription": "OpenAI's ChatGPT",
  "provider.needsKey": " (key missing)",
  "provider.connected": "(connected)",
  "provider.notSetUp": "(not set up)",
  "provider.howTo": "Get a {provider} API key",
  "provider.apiKey": "API key",
  "provider.replaceKey": "Replace API key",
  "provider.saveKey": "Save key",
  "provider.removeKey": "Remove key",
  "provider.model": "Model",
  "provider.useWebSearch":
    "Allow free web search (with Gemini)",
  "chat.searchSuggestions": "Search suggestions from Google",
  "provider.searchUsage.day": "Today: {used} of {limit} used, {left} left",
  "provider.searchUsage.month":
    "This month: {used} of {limit} used, {left} left",
  "chat.sources": "Sources:",
  "provider.codeModel": "Claude Code model (programming, automatic only)",
  "provider.noKeychain":
    "No keychain available: the key is kept only until Clippy quits.",
  "provider.geminiKeyPlaceholder": "Paste your Gemini API key",
  "provider.storageNote":
    "Keys are stored encrypted on this computer only. Your messages go to the chosen provider, which bills the usage to your account there.",

  // Setup guide
  "setup.welcome": "Welcome to Clippy!",
  "setup.homage":
    "This app is a love letter and homage to the late, great Clippy, the assistant from Microsoft Office 1997. It is not affiliated, approved, or supported by Microsoft.",
  "setup.intro":
    "Before we can chat, connect at least one AI service. You need an API key from Anthropic (Claude), Google (Gemini) or OpenAI (ChatGPT). One is enough, and you can add the others later in Settings > Provider.",
  "setup.outro":
    "As soon as a key is saved, the chat opens here. By the way, you can open or close this speech bubble by clicking right on Clippy's head.",

  // Prompt
  "prompt.legend": "System Prompt",
  "prompt.label":
    'Sent with every message. "[LIST OF ANIMATIONS]" is replaced by the available animations.',
  "prompt.reset": "Reset",
  "prompt.confirmReset":
    "Reset the system prompt to the default? Your changes will be lost.",

  // Advanced
  "advanced.legend": "Configuration",
  "advanced.text":
    "Clippy keeps its configuration in JSON files. Restart Clippy after editing them.",
  "advanced.openConfig": "Open Configuration File",
  "advanced.openDebug": "Open Debug File",

  // About
  "about.version": "Version",
  "about.unknown": "Unknown",
  "about.withElectron": "with Electron",
  "about.acknowledgments": "Acknowledgments",

  // Menu
  "menu.file": "File",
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
  "menu.copyImage": "Copy Image",
  "menu.searchWithGoogle": "Search with Google",
  "menu.learnSpelling": "Learn Spelling",
  "menu.inspect": "Inspect Element",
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
  "menu.devTools": "Open All Developer Tools",
  "menu.debugger": "Enable Main Process Debugger",
  "menu.openLogs": "Open Logs",
  "menu.logsErrorTitle": "Error",
  "menu.logsError": "Failed to open logs. The error was: {error}",

  // Dialogs and errors from the main process
  "update.title": "Update Check",
  "update.noFeed":
    "This is a custom build of Clippy without an update feed. To update, install a newer setup file.",
  "error.noKey": "No API key saved yet. Add one in Settings > Provider.",
  "error.noKeyFor":
    "No API key saved for {provider}. Add one in Settings > Provider.",
  "error.keyRejected":
    "The API key was rejected. Check it in Settings > Provider.",
  "error.modelNotFound":
    "The model was not found. Check the model name in Settings > Provider. ({message})",
  "error.searchLimit":
    "The free web search is used up for today. It is available again tomorrow.",
  "error.searchLimitMonth":
    "The free web search is used up for this month.",
  "error.searchNeedsBilling":
    "Google does not offer the free web search to your account yet. It needs billing to be set up in Google AI Studio, then 5,000 searches a month are free.",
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
    "API-Schlüssel unter Einstellungen > Anbieter hinzufügen...",
  "chat.send": "Senden",
  "chat.avatarAi": "KI",
  "chat.abort": "Abbrechen",
  "chat.error": "Die Anfrage ist leider fehlgeschlagen:",
  "chat.voice": "Spracheingabe",

  "chats.heading": "Chats",
  "chats.restore": "Öffnen",
  "chats.deleteSelected": "Löschen",
  "chats.deleteAll": "Alle löschen",
  "chats.confirmDelete": "Diesen Chat löschen?",
  "chats.confirmDeleteAll":
    "ALLE Chats löschen? Das lässt sich nicht rückgängig machen.",
  "chats.preview": "Vorschau",
  "chats.lastUpdated": "Zuletzt geändert",

  "tab.appearance": "Darstellung",
  "tab.provider": "Anbieter",
  "tab.parameters": "Prompt",
  "tab.advanced": "Erweitert",
  "tab.about": "Info",

  "appearance.language": "Sprache",
  "appearance.languageLabel": "Sprache:",
  "appearance.character": "Clippy",
  "appearance.animations": "Animationen:",
  "frequency.rare": "Selten",
  "frequency.medium": "Mittel",
  "frequency.often": "Häufig",
  "appearance.clippySize": "Größe:",
  "appearance.startup": "Start und Position",
  "appearance.openAtLogin": "Clippy automatisch starten bei Anmeldung",
  "appearance.lockBottomRight": "Clippy unten rechts fixieren",
  "appearance.window": "Fensteroptionen",
  "appearance.clippyOnTop": "Clippy immer im Vordergrund",
  "appearance.chatOnTop": "Sprechblase immer im Vordergrund",
  "appearance.alwaysOpenChat": "Sprechblase beim Start öffnen",
  "appearance.bubble": "Sprechblase",
  "appearance.bubbleColor": "Farbe:",
  "color.yellow": "Gelb",
  "color.white": "Weiß",
  "color.darkgray": "Dunkel",
  "appearance.transparency": "Transparenz:",
  "appearance.font": "Schrift",
  "appearance.fontSize": "Schriftgröße:",
  "appearance.fontFamily": "Schriftart:",
  "appearance.fontSystem": "Systemschrift",
  "appearance.reset": "Zurücksetzen",

  "provider.who": "Wer antwortet?",
  "provider.auto": "Automatisch",
  "provider.autoDescription":
    "kurze Fragen an Gemini, schwierige an Claude",
  "provider.autoCodeDescription":
    "kurze Fragen an Gemini, schwierige an Claude, Programmierfragen an Claude Code",
  "provider.useClaudeCode":
    "Programmierfragen an Claude Code (stärkeres Modell, kostet mehr)",
  "provider.autoNeedsKeys": " (braucht mindestens zwei Schlüssel)",
  "provider.claudeDescription": "Claude von Anthropic",
  "provider.geminiDescription": "Gemini von Google",
  "provider.openaiDescription": "ChatGPT von OpenAI",
  "provider.needsKey": " (Schlüssel fehlt)",
  "provider.connected": "(verbunden)",
  "provider.notSetUp": "(nicht eingerichtet)",
  "provider.howTo": "API-Schlüssel für {provider} erstellen",
  "provider.apiKey": "API-Schlüssel",
  "provider.replaceKey": "API-Schlüssel ersetzen",
  "provider.saveKey": "Schlüssel speichern",
  "provider.removeKey": "Schlüssel entfernen",
  "provider.model": "Modell",
  "provider.useWebSearch":
    "Kostenlose Internetsuche erlauben (über Gemini)",
  "chat.searchSuggestions": "Suchvorschläge von Google",
  "provider.searchUsage.day":
    "Heute: {used} von {limit} verbraucht, noch {left}",
  "provider.searchUsage.month":
    "Diesen Monat: {used} von {limit} verbraucht, noch {left}",
  "chat.sources": "Quellen:",
  "provider.codeModel": "Modell für Claude Code (Programmierfragen, nur automatisch)",
  "provider.noKeychain":
    "Kein Schlüsselbund verfügbar: Der Schlüssel bleibt nur erhalten, bis Clippy beendet wird.",
  "provider.geminiKeyPlaceholder": "Gemini-API-Schlüssel einfügen",
  "provider.storageNote":
    "Schlüssel werden verschlüsselt und nur auf diesem Computer gespeichert. Deine Nachrichten gehen an den gewählten Anbieter, der die Nutzung über dein Konto dort abrechnet.",

  "setup.welcome": "Willkommen bei Clippy!",
  "setup.homage":
    "Diese App ist eine Hommage an Clippy, den Assistenten aus Microsoft Office 1997. Sie steht in keiner Verbindung zu Microsoft und wird von Microsoft weder unterstützt noch gebilligt.",
  "setup.intro":
    "Bevor wir chatten können, verbinde mindestens einen KI-Dienst. Du brauchst einen API-Schlüssel von Anthropic (Claude), Google (Gemini) oder OpenAI (ChatGPT). Einer genügt, die anderen kannst du später unter Einstellungen > Anbieter ergänzen.",
  "setup.outro":
    "Sobald ein Schlüssel gespeichert ist, öffnet sich hier der Chat. Übrigens: Mit einem Klick auf Clippys Kopf öffnest und schließt du diese Sprechblase.",

  "prompt.legend": "System-Prompt",
  "prompt.label":
    'Wird mit jeder Nachricht gesendet. "[LIST OF ANIMATIONS]" wird durch die verfügbaren Animationen ersetzt.',
  "prompt.reset": "Zurücksetzen",
  "prompt.confirmReset":
    "System-Prompt auf den Standard zurücksetzen? Deine Anpassungen gehen verloren.",

  "advanced.legend": "Konfiguration",
  "advanced.text":
    "Clippy speichert seine Konfiguration in JSON-Dateien. Starte Clippy nach dem Bearbeiten neu.",
  "advanced.openConfig": "Konfigurationsdatei öffnen",
  "advanced.openDebug": "Debug-Datei öffnen",

  "about.version": "Version",
  "about.unknown": "Unbekannt",
  "about.withElectron": "mit Electron",
  "about.acknowledgments": "Danksagungen",

  "menu.file": "Datei",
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
  "menu.copyImage": "Bild kopieren",
  "menu.searchWithGoogle": "Mit Google suchen",
  "menu.learnSpelling": "Zum Wörterbuch hinzufügen",
  "menu.inspect": "Element untersuchen",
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
  "menu.devTools": "Alle Entwicklertools öffnen",
  "menu.debugger": "Debugger für den Hauptprozess aktivieren",
  "menu.openLogs": "Protokolle öffnen",
  "menu.logsErrorTitle": "Fehler",
  "menu.logsError":
    "Die Protokolle konnten nicht geöffnet werden. Der Fehler war: {error}",

  "update.title": "Update-Prüfung",
  "update.noFeed":
    "Dies ist eine angepasste Version von Clippy ohne Update-Kanal. Zum Aktualisieren installierst du eine neuere Setup-Datei.",
  "error.noKey":
    "Noch kein API-Schlüssel gespeichert. Füge einen unter Einstellungen > Anbieter hinzu.",
  "error.noKeyFor":
    "Für {provider} ist kein API-Schlüssel gespeichert. Füge ihn unter Einstellungen > Anbieter hinzu.",
  "error.keyRejected":
    "Der API-Schlüssel wurde abgelehnt. Prüfe ihn unter Einstellungen > Anbieter.",
  "error.modelNotFound":
    "Das Modell wurde nicht gefunden. Prüfe den Modellnamen unter Einstellungen > Anbieter. ({message})",
  "error.searchLimit":
    "Das Nutzungslimit der kostenlosen Internetsuche ist für heute aufgebraucht. Morgen geht es wieder.",
  "error.searchLimitMonth":
    "Das Nutzungslimit der kostenlosen Internetsuche ist für diesen Monat aufgebraucht.",
  "error.searchNeedsBilling":
    "Google bietet deinem Konto die kostenlose Internetsuche noch nicht an. Dafür muss in Google AI Studio die Abrechnung eingerichtet sein, dann sind 5.000 Suchen im Monat frei.",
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
