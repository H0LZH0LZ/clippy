# Clippy KI-Assistent

🇩🇪 **Deutsch** · 🇬🇧 [English](README.en.md)

Die Büroklammer aus Microsoft Office 97, auf Deutsch „Karl Klammer“, sitzt wieder auf dem Bildschirm und beantwortet Fragen, diesmal mit
**Claude**, **Gemini** oder **ChatGPT**. Für Windows und Linux.

<p align="center"><img src="web/img/chat-yellow-de.png" alt="Clippys Sprechblase mit einer Beispielfrage und Antwort" width="380"></p>

> Diese Fassung baut auf [Clippy von Felix Rieseberg](https://github.com/felixrieseberg/clippy) auf. Was anders ist,
> steht unter [Vergleich mit dem Original](#vergleich-mit-dem-original).

### Links & Dokumente
- **[Projektseite](https://h0lzh0lz.github.io/clippy/?lang=de)** – Überblick, Anleitung und Clippy live zum Ausprobieren
- **[Herunterladen](#herunterladen)** – immer die neueste Fassung, ohne Anmeldung
- **[Original](https://github.com/felixrieseberg/clippy)** – mit Sprachmodellen, die auf dem eigenen Computer laufen

## Herunterladen
| System | Datei |
|---|---|
| Windows 10 und 11 | [Clippy-Windows-Setup.exe](https://github.com/H0LZH0LZ/clippy/releases/latest/download/Clippy-Windows-Setup.exe) |
| Ubuntu, Debian, Mint | [Clippy-Linux-x64.deb](https://github.com/H0LZH0LZ/clippy/releases/latest/download/Clippy-Linux-x64.deb) |
| Fedora, openSUSE | [Clippy-Linux-x64.rpm](https://github.com/H0LZH0LZ/clippy/releases/latest/download/Clippy-Linux-x64.rpm) |
| Android 8 und neuer | [Clippy-Android.apk](https://github.com/H0LZH0LZ/clippy/releases/latest/download/Clippy-Android.apk) |

Mac-Versionen werden nicht mehr gebaut und deshalb nicht mehr zum Herunterladen angeboten.

Clippy ist nicht kostenpflichtig signiert, deshalb warnen Windows und macOS beim ersten Start:

- **Windows:** auf **Weitere Informationen** und dann auf **Trotzdem ausführen** klicken.
- **Mac** (nur noch für die zuletzt veröffentlichte Fassung)**:** Clippy in „Programme“ ziehen, einmal öffnen und die Warnung schließen. Dann in den Systemeinstellungen unter
  **Datenschutz & Sicherheit** ganz unten auf **Dennoch öffnen** klicken.
- **Linux:** `sudo apt install ./Clippy-Linux-x64.deb` oder `sudo dnf install ./Clippy-Linux-x64.rpm`
- **Android:** Die APK-Datei herunterladen und öffnen. Android fragt einmal, ob der Browser Apps installieren darf. Die App fragt beim ersten Start nach den Schlüsseln, wie am Computer. In den Einstellungen unter „Darstellung“ lässt sich Clippy zusätzlich über anderen Apps anzeigen.

Die Fassung für Linux wird bei jedem Build automatisch gestartet und bedient, aber nicht von Hand auf
echten Geräten geprüft.

## Einrichten
Clippy braucht einen API-Schlüssel von mindestens einem Anbieter und zeigt beim ersten Start, wie man ihn bekommt:
[Claude](https://platform.claude.com/settings/keys), [Gemini](https://aistudio.google.com/apikey) oder
[ChatGPT](https://platform.openai.com/settings/organization/api-keys). Die Nutzung rechnet der Anbieter ab, getrennt
von Abos wie Claude Pro oder ChatGPT Plus.

Schritt für Schritt steht es auf der Projektseite:
**[Anleitung für jeden Anbieter](https://h0lzh0lz.github.io/clippy/?lang=de#kap3)**.

## Bedienung
| Aktion | So geht es |
|---|---|
| Chat öffnen und schließen | auf Clippys Kopf klicken |
| Clippy nach vorne holen, unter Windows auch wieder hinter andere Fenster schieben | Klick auf das Symbol neben der Uhr (Mac: Menüleiste) |
| Clippy minimieren | Rechtsklick auf das Symbol, dann **Clippy minimieren**. Ein Klick auf das Symbol holt Clippy zurück |
| Menü, Größe, Beenden | Rechtsklick auf das Symbol |
| Neuer Chat | **+ Neuer Chat** oben links, der alte bleibt im Verlauf |
| Alten Chat öffnen | Doppelklick im **Verlauf**. Dort lässt er sich auch umbenennen oder als Markdown-Datei exportieren |
| Antwort vorlesen | Lautsprecher unter der Antwort, noch ein Klick beendet es. Automatisch unter **Einstellungen > Darstellung** |
| Einzelne Frage löschen | Papierkorb unter der Antwort, zur Sicherheit zweimal klicken. Die Antwort verschwindet mit |
| Bei Vollbild ausblenden | geschieht von selbst, abschaltbar unter **Einstellungen > Darstellung** (nur Windows) |
| Anbieter von Hand wählen | Nachricht mit `/claude`, `/gemini`, `/chatgpt` oder `/code` beginnen |
| Bei Google suchen | „google …“ oder `/google`; Fragen nach Wetter, Nachrichten oder Preisen öffnen die Suche von selbst |
| Sprechen statt tippen | Mikrofon im Eingabefeld (nur Windows 11), noch ein Klick beendet es |

Alle Einstellungen sind auf der [Projektseite](https://h0lzh0lz.github.io/clippy/?lang=de#kap4) erklärt.

**Automatische Modellauswahl:** Mit mindestens zwei Schlüsseln wählt Clippy je Nachricht selbst. Kurze Fragen gehen an
Gemini, schwierige an Claude, Programmierfragen an ein stärkeres Claude-Modell („Claude Code“ in den Einstellungen; das
ist nur ein Name für diese Stufe, das Programm Claude Code wird nicht benutzt). Fällt ein Anbieter aus, springt ein
anderer ein. Welches Modell je Anbieter antwortet, wählt Clippy ebenfalls selbst, oder du legst es unter
**Einstellungen > Modelle** fest.

| Gelb | Weiß | Dunkel |
|---|---|---|
| <img src="web/img/chat-yellow-de.png" alt="Gelbe Sprechblase" width="260"> | <img src="web/img/chat-white-de.png" alt="Weiße Sprechblase" width="260"> | <img src="web/img/chat-darkgray-de.png" alt="Dunkle Sprechblase" width="260"> |

**Updates:** Unter Windows sucht Clippy selbst nach neuen Versionen, lädt sie im Hintergrund und nutzt sie ab dem nächsten
Start. Clippy gibt einen Hinweis, sobald es so weit ist. Unter Linux weist es darauf hin. Abschalten lässt sich das unter **Einstellungen > Info**.
Jeden Montag baut GitHub automatisch die neueste Fassung von Electron 45 ein, wenn Clippy damit den Test besteht
([Ablauf](.github/workflows/electron-update.yml)).

| Einstellungen: Darstellung | Einstellungen: Modelle | Einstellungen: Prompt | Einstellungen: Info |
|---|---|---|---|
| <img src="web/img/darstellung-de.png" alt="Einstellungen: Darstellung" width="200"> | <img src="web/img/modelle-de.png" alt="Einstellungen: Modelle" width="200"> | <img src="web/img/prompt-de.png" alt="Einstellungen: Prompt" width="200"> | <img src="web/img/info-de.png" alt="Einstellungen: Info" width="200"> |

## Vergleich mit dem Original
| | Original | Diese Fassung |
|---|---|---|
| Antworten | Sprachmodell auf dem eigenen Computer | Claude, Gemini oder ChatGPT über das Internet |
| Ohne Internet | ja | nein |
| Kosten | keine | der Anbieter rechnet nach Nutzung ab |
| Voraussetzung | Modell herunterladen, schneller Computer | API-Schlüssel, jeder Computer |
| Deine Nachrichten | bleiben auf dem Computer | gehen an den gewählten Anbieter |
| Chat | Fenster im Stil von Windows 98 | Sprechblase in drei Designs, Transparenz einstellbar |
| Oberfläche | Englisch | Deutsch und Englisch |
| Zusätzlich | eigene Modelle laden | Google-Suche, Spracheingabe (Windows 11), mehr Animationen, Größe von 50 bis 150 %, Symbol neben der Uhr |
| Updates | automatisch | automatisch, unter Linux mit einem Hinweis zum Herunterladen |

## Datenschutz
Clippy hat keinen eigenen Server, braucht kein Konto und enthält keine Werbung und keine Nutzungsstatistik.

- **Schlüssel** liegen verschlüsselt auf dem Computer (Electron `safeStorage`). Fehlt der Schlüsselbund des Systems,
  merkt sich Clippy sie nur bis zum Beenden.
- **Chats**, Einstellungen und Protokoll liegen nur auf dem Computer, die Chats unverschlüsselt.
- **Nachrichten** gehen mit dem bisherigen Verlauf des Chats direkt an den Anbieter, der antwortet. Schlägt eine Anfrage
  bei automatischer Modellauswahl fehl, geht sie an einen anderen Anbieter, für den ein Schlüssel eingetragen ist.
- **Kurze Namen für Chats** vergibt der Anbieter, der im Chat geantwortet hat. Dafür bekommt er einen Ausschnitt daraus.
- **Google-Suchen** öffnen sich im Browser. Die **Spracheingabe** erledigt Windows über den Onlinedienst von Microsoft.
- **Nach Updates** sucht Clippy beim Start und danach stündlich bei GitHub. Das lässt sich abschalten.

Was die Anbieter mit den Daten machen und wie man alles löscht, steht auf der
[Projektseite](https://h0lzh0lz.github.io/clippy/?lang=de#kap6) unter 6.2.

## Selbst bauen
Mit [Node.js](https://nodejs.org/) 22:
```
npm ci
npm start           # starten
npm run make        # Installationsdatei für das eigene System
```
| Ordner | Zweck |
|---|---|
| `src/main/` | Hauptprozess: Fenster, Menü, Symbol, Anbieter, Schlüssel |
| `src/renderer/` | Figur, Sprechblase und Einstellungen |
| `src/router.ts`, `src/models.ts`, `src/web-search.ts` | wer antwortet, empfohlene Modelle, was bei Google gesucht wird |
| `web/`, `tools/build-site.sh` | Projektseite |
| `tools/smoke-test.mjs` | startet und bedient die fertige App automatisch |
| `.github/workflows/` | baut bei jedem Push alle Fassungen und die Projektseite |

## Dank und Komponenten
| Bestandteil | Dank an | Lizenz |
|---|---|---|
| Electron, Grundlage der App | [Felix Rieseberg und das Electron-Team](https://github.com/electron/electron) | MIT |
| React, Oberfläche | [React-Team](https://github.com/facebook/react) | MIT |
| Raleway, Schrift | [Raleway-Projekt](https://github.com/impallari/Raleway) | SIL Open Font License 1.1 |
| Zeiten der Animationen | [Pooya Parsa](https://github.com/pi0) | |
| Die Figur | [Kevan Atteberry](https://www.kevanatteberry.com/), der sie für Microsoft gezeichnet hat | gehört Microsoft |

## Lizenz
**MIT-Lizenz** ([LICENSE.md](LICENSE.md)): Original © 2025 Felix Rieseberg, Änderungen © 2026 Christian Holz.

Clippy, die Figur und alle zugehörigen Grafiken gehören Microsoft und fallen nicht unter die MIT-Lizenz. Dieses Projekt
ist eine Hommage. Es steht in keiner Verbindung zu Microsoft und wird von Microsoft weder unterstützt noch gebilligt.
