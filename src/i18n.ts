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
  "bubble.chats": "Chats",
  "bubble.settings": "Settings",
  "bubble.back": "Back",
  "bubble.close": "Close",
  "bubble.title.settings": "Settings",
  "bubble.title.chats": "Chat history",

  // Chat
  "chat.placeholder": "Type a message, press Enter to send...",
  "chat.placeholderNoKey":
    "Add an API key in Settings > Provider to start chatting...",
  "chat.send": "Send",
  "chat.avatarAi": "AI",
  "chat.abort": "Abort",
  "chat.error": "Sorry, that request did not go through:",

  // Chat history
  "chats.heading": "Chats",
  "chats.restore": "Open",
  "chats.deleteSelected": "Delete",
  "chats.deleteAll": "Delete all",
  "chats.confirmDelete": "Are you sure you want to delete this chat?",
  "chats.confirmDeleteAll":
    "Are you sure you want to delete ALL chats? This cannot be undone.",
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
  "appearance.startup": "Startup and Position",
  "appearance.openAtLogin":
    "Start Clippy automatically when I sign in to this computer",
  "appearance.lockBottomRight":
    "Lock Clippy to the bottom right corner (cannot be moved)",
  "appearance.window": "Window Options",
  "appearance.clippyOnTop": "Keep Clippy always on top of all other windows",
  "appearance.chatOnTop":
    "Keep the speech bubble always on top of all other windows",
  "appearance.alwaysOpenChat":
    "Always open the speech bubble when Clippy starts",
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
    "short questions go to Gemini, demanding ones to Claude",
  "provider.autoNeedsKeys": " (needs a key for both providers)",
  "provider.claudeDescription": "Anthropic's Claude",
  "provider.geminiDescription": "Google's Gemini",
  "provider.needsKey": " (add an API key below first)",
  "provider.connected": "(connected)",
  "provider.notSetUp": "(not set up)",
  "provider.howTo": "How to get a {provider} API key",
  "provider.apiKey": "API key",
  "provider.replaceKey": "Replace the saved API key",
  "provider.saveKey": "Save key",
  "provider.removeKey": "Remove key",
  "provider.model": "Model",
  "provider.noKeychain":
    "No keychain available: the key is kept only until Clippy quits.",
  "provider.geminiKeyPlaceholder": "Paste your Gemini API key",
  "provider.storageNote":
    "Keys are encrypted with your operating system's keychain and stay on this computer. Your messages are sent to the provider you choose, and usage is billed to the account the key belongs to.",

  // Setup guide
  "setup.welcome": "Welcome to Clippy!",
  "setup.homage":
    "This app is a love letter and homage to the late, great Clippy, the assistant from Microsoft Office 1997. It is not affiliated, approved, or supported by Microsoft.",
  "setup.intro":
    "Before we can chat, connect at least one AI service. You need an API key from Anthropic (Claude) or Google (Gemini). One is enough, and you can add the other later in Settings > Provider.",
  "setup.outro":
    "As soon as a key is saved, the chat opens here. By the way, you can open or close this speech bubble by clicking right on Clippy's head.",

  // Prompt
  "prompt.legend": "System Prompt",
  "prompt.label":
    'Sent to Claude or Gemini with every message. The key "[LIST OF ANIMATIONS]" will be automatically replaced by a full list of all available animations.',
  "prompt.reset": "Reset",
  "prompt.confirmReset":
    "Are you sure you want to reset the system prompt to the default? This will overwrite any customizations you have made.",

  // Advanced
  "advanced.legend": "Configuration",
  "advanced.text":
    "Clippy keeps its configuration in JSON files. Click these buttons to open them in your default JSON editor. After editing, restart Clippy to apply the changes.",
  "advanced.openConfig": "Open Configuration File",
  "advanced.openDebug": "Open Debug File",

  // About
  "about.heading": "About",
  "about.version": "Version",
  "about.unknown": "Unknown",
  "about.withElectron": "with Electron",
  "about.acknowledgments": "Acknowledgments",

  // Menu
  "menu.file": "File",
  "menu.view": "View",
  "menu.newChat": "New Chat",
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
  "error.rateLimit": "Rate limit or quota reached. Try again in a moment.",
};

export type TranslationKey = keyof typeof en;

const de: Record<TranslationKey, string> = {
  "bubble.chats": "Chats",
  "bubble.settings": "Einstellungen",
  "bubble.back": "Zurück",
  "bubble.close": "Schließen",
  "bubble.title.settings": "Einstellungen",
  "bubble.title.chats": "Chatverlauf",

  "chat.placeholder": "Nachricht eingeben, mit Enter senden...",
  "chat.placeholderNoKey":
    "Zum Chatten einen API-Schlüssel unter Einstellungen > Anbieter hinzufügen...",
  "chat.send": "Senden",
  "chat.avatarAi": "KI",
  "chat.abort": "Abbrechen",
  "chat.error": "Die Anfrage ist leider fehlgeschlagen:",

  "chats.heading": "Chats",
  "chats.restore": "Öffnen",
  "chats.deleteSelected": "Löschen",
  "chats.deleteAll": "Alle löschen",
  "chats.confirmDelete": "Soll dieser Chat wirklich gelöscht werden?",
  "chats.confirmDeleteAll":
    "Sollen wirklich ALLE Chats gelöscht werden? Das lässt sich nicht rückgängig machen.",
  "chats.preview": "Vorschau",
  "chats.lastUpdated": "Zuletzt geändert",

  "tab.appearance": "Darstellung",
  "tab.provider": "Anbieter",
  "tab.parameters": "Prompt",
  "tab.advanced": "Erweitert",
  "tab.about": "Info",

  "appearance.language": "Sprache",
  "appearance.languageLabel": "Sprache:",
  "appearance.startup": "Start und Position",
  "appearance.openAtLogin":
    "Clippy automatisch starten, wenn ich mich an diesem Computer anmelde",
  "appearance.lockBottomRight":
    "Clippy unten rechts einrasten (nicht verschiebbar)",
  "appearance.window": "Fensteroptionen",
  "appearance.clippyOnTop": "Clippy immer über allen anderen Fenstern anzeigen",
  "appearance.chatOnTop":
    "Sprechblase immer über allen anderen Fenstern anzeigen",
  "appearance.alwaysOpenChat": "Sprechblase beim Start von Clippy immer öffnen",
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
    "kurze Fragen an Gemini, anspruchsvolle an Claude",
  "provider.autoNeedsKeys": " (braucht einen Schlüssel für beide Anbieter)",
  "provider.claudeDescription": "Claude von Anthropic",
  "provider.geminiDescription": "Gemini von Google",
  "provider.needsKey": " (zuerst unten einen API-Schlüssel hinzufügen)",
  "provider.connected": "(verbunden)",
  "provider.notSetUp": "(nicht eingerichtet)",
  "provider.howTo": "So bekommst du einen API-Schlüssel für {provider}",
  "provider.apiKey": "API-Schlüssel",
  "provider.replaceKey": "Gespeicherten API-Schlüssel ersetzen",
  "provider.saveKey": "Schlüssel speichern",
  "provider.removeKey": "Schlüssel entfernen",
  "provider.model": "Modell",
  "provider.noKeychain":
    "Kein Schlüsselbund verfügbar: Der Schlüssel bleibt nur erhalten, bis Clippy beendet wird.",
  "provider.geminiKeyPlaceholder": "Gemini-API-Schlüssel einfügen",
  "provider.storageNote":
    "Schlüssel werden mit dem Schlüsselbund deines Betriebssystems verschlüsselt und bleiben auf diesem Computer. Deine Nachrichten gehen an den gewählten Anbieter, und die Nutzung wird über das Konto abgerechnet, zu dem der Schlüssel gehört.",

  "setup.welcome": "Willkommen bei Clippy!",
  "setup.homage":
    "Diese App ist eine Hommage an Clippy, den Assistenten aus Microsoft Office 1997. Sie steht in keiner Verbindung zu Microsoft und wird von Microsoft weder unterstützt noch gebilligt.",
  "setup.intro":
    "Bevor wir chatten können, verbinde mindestens einen KI-Dienst. Du brauchst einen API-Schlüssel von Anthropic (Claude) oder Google (Gemini). Einer genügt, den anderen kannst du später unter Einstellungen > Anbieter ergänzen.",
  "setup.outro":
    "Sobald ein Schlüssel gespeichert ist, öffnet sich hier der Chat. Übrigens: Mit einem Klick auf Clippys Kopf öffnest und schließt du diese Sprechblase.",

  "prompt.legend": "System-Prompt",
  "prompt.label":
    'Wird mit jeder Nachricht an Claude oder Gemini gesendet. Der Platzhalter "[LIST OF ANIMATIONS]" wird automatisch durch die Liste aller verfügbaren Animationen ersetzt.',
  "prompt.reset": "Zurücksetzen",
  "prompt.confirmReset":
    "Soll der System-Prompt wirklich auf den Standard zurückgesetzt werden? Deine Anpassungen gehen dabei verloren.",

  "advanced.legend": "Konfiguration",
  "advanced.text":
    "Clippy speichert seine Konfiguration in JSON-Dateien. Mit diesen Schaltflächen öffnest du sie in deinem Standard-Editor für JSON. Starte Clippy nach dem Bearbeiten neu, damit die Änderungen wirken.",
  "advanced.openConfig": "Konfigurationsdatei öffnen",
  "advanced.openDebug": "Debug-Datei öffnen",

  "about.heading": "Info",
  "about.version": "Version",
  "about.unknown": "Unbekannt",
  "about.withElectron": "mit Electron",
  "about.acknowledgments": "Danksagungen",

  "menu.file": "Datei",
  "menu.view": "Ansicht",
  "menu.newChat": "Neuer Chat",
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
