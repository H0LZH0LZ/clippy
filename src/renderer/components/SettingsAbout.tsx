import { useEffect, useState } from "react";

import { Language } from "../../i18n";
import { Versions } from "../../types/interfaces";
import { clippyApi } from "../clippyApi";
import { useTranslation } from "../contexts/useTranslation";

const Link: React.FC<{ href: string; children: React.ReactNode }> = ({
  href,
  children,
}) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {children}
  </a>
);

const FORK = (
  <Link href="https://github.com/H0LZH0LZ/clippy">H0LZH0LZ/clippy</Link>
);
const ORIGINAL = (
  <Link href="https://github.com/felixrieseberg/clippy">Felix Rieseberg</Link>
);
const ELECTRON = <Link href="https://electronjs.org/">Electron</Link>;
const DESIGN = <Link href="https://github.com/jdan/98.css">Jordan Scales</Link>;
const ILLUSTRATOR = (
  <Link href="https://www.kevanatteberry.com/">Kevan Atteberry</Link>
);

type Section = { title: string; content: React.ReactNode };

const SECTIONS: Record<Language, (versions: Partial<Versions>) => Section[]> = {
  de: (versions) => [
    {
      title: "Version",
      content: (
        <>
          <p>
            Clippy {versions.clippy || "–"} mit Electron{" "}
            {versions.electron || "–"}
          </p>
          <p>Änderungen: © 2026 Christian Holz</p>
          <p>Quelltext: {FORK}</p>
        </>
      ),
    },
    {
      title: "Neu in dieser Fassung",
      content: (
        <ul>
          <li>Antworten von Claude, Gemini oder ChatGPT, auch automatisch</li>
          <li>Aktuelles sucht Clippy bei Google im Browser</li>
          <li>Spracheingabe über das Mikrofon</li>
          <li>Sprechblase in drei Designs mit einstellbarer Transparenz</li>
          <li>Größe und Animationen von Clippy einstellbar</li>
          <li>Symbol mit Menü neben der Uhr</li>
          <li>Deutsch und Englisch</li>
        </ul>
      ),
    },
    {
      title: "Original",
      content: (
        <>
          <p>
            Clippy stammt von {ORIGINAL} (© 2025, MIT-Lizenz) und basiert auf{" "}
            {ELECTRON}. Das Retro-Design ist von {DESIGN}.
          </p>
          <p>
            Die Figur hat {ILLUSTRATOR} für die Office-Assistenten von Microsoft
            gezeichnet.
          </p>
        </>
      ),
    },
    {
      title: "Rechtliches",
      content: (
        <p>
          Diese App ist eine Hommage an den Assistenten aus Microsoft Office
          1997. Clippy und alle zugehörigen Grafiken gehören Microsoft. Die App
          steht in keiner Verbindung zu Microsoft und wird von Microsoft weder
          unterstützt noch gebilligt.
        </p>
      ),
    },
  ],
  en: (versions) => [
    {
      title: "Version",
      content: (
        <>
          <p>
            Clippy {versions.clippy || "–"} with Electron{" "}
            {versions.electron || "–"}
          </p>
          <p>Modifications: © 2026 Christian Holz</p>
          <p>Source code: {FORK}</p>
        </>
      ),
    },
    {
      title: "New in this edition",
      content: (
        <ul>
          <li>Answers from Claude, Gemini or ChatGPT, also automatically</li>
          <li>Clippy looks up current topics on Google in the browser</li>
          <li>Voice input with the microphone</li>
          <li>Speech bubble in three designs with adjustable transparency</li>
          <li>Adjustable size and animations of Clippy</li>
          <li>Icon with a menu next to the clock</li>
          <li>English and German</li>
        </ul>
      ),
    },
    {
      title: "Original",
      content: (
        <>
          <p>
            Clippy was made by {ORIGINAL} (© 2025, MIT license) and is based on{" "}
            {ELECTRON}. The retro design is by {DESIGN}.
          </p>
          <p>
            The character was drawn by {ILLUSTRATOR} for the Office Assistants
            of Microsoft.
          </p>
        </>
      ),
    },
    {
      title: "Legal",
      content: (
        <p>
          This app is an homage to the assistant from Microsoft Office 1997.
          Clippy and all related visual assets are owned by Microsoft. The app
          is not affiliated with, approved or supported by Microsoft.
        </p>
      ),
    },
  ],
};

export const SettingsAbout: React.FC = () => {
  const { language } = useTranslation();
  const [versions, setVersions] = useState<Partial<Versions>>({});

  useEffect(() => {
    clippyApi.getVersions().then((versions) => {
      setVersions(versions);
    });
  }, []);

  return (
    <div className="about">
      {SECTIONS[language](versions).map(({ title, content }) => (
        <fieldset key={title}>
          <legend>{title}</legend>
          {content}
        </fieldset>
      ))}
    </div>
  );
};
