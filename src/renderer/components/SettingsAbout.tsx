import { useEffect, useState } from "react";

import { Language } from "../../i18n";
import { UpdateStatus, Versions } from "../../types/interfaces";
import { clippyApi, IS_ANDROID_APP } from "../clippyApi";
import { useSharedState } from "../contexts/SharedStateContext";
import { useTranslation } from "../contexts/useTranslation";
import { Checkbox } from "./Checkbox";

// Only there the app can replace itself
const IS_WINDOWS = navigator.userAgent.includes("Windows");

const Link: React.FC<{ href: string; children: React.ReactNode }> = ({
  href,
  children,
}) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {children}
  </a>
);

// Written out, so it can also be typed
const PAGE_URL = "https://h0lzh0lz.github.io/clippy/";
const PAGE = <Link href={PAGE_URL}>{PAGE_URL}</Link>;
const FORK_URL = "https://github.com/H0LZH0LZ/clippy";
const FORK = <Link href={FORK_URL}>{FORK_URL}</Link>;
const ORIGINAL = (
  <Link href="https://github.com/felixrieseberg/clippy">Felix Rieseberg</Link>
);
const ELECTRON = (
  <Link href="https://github.com/electron/electron">Electron</Link>
);
const ILLUSTRATOR = (
  <Link href="https://www.kevanatteberry.com/">Kevan Atteberry</Link>
);

/**
 * Automatic updates and the button to look for one right away
 */
const Updates: React.FC = () => {
  const { settings } = useSharedState();
  const { t } = useTranslation();
  const [status, setStatus] = useState<UpdateStatus | undefined>();
  const isBusy =
    status?.state === "checking" || status?.state === "downloading";

  useEffect(() => {
    clippyApi.getUpdateStatus().then(setStatus);
    clippyApi.offUpdateStatus();
    clippyApi.onUpdateStatus(setStatus);

    return () => clippyApi.offUpdateStatus();
  }, []);

  return (
    <>
      {!IS_ANDROID_APP && (
        <Checkbox
          id="autoUpdate"
          label={t(IS_WINDOWS ? "update.auto" : "update.announce")}
          checked={settings.autoUpdate !== false}
          onChange={(checked) => {
            clippyApi.setState("settings.autoUpdate", checked);
          }}
        />
      )}
      <div className="button-row is-even">
        <button disabled={isBusy} onClick={() => clippyApi.checkForUpdates()}>
          {t(
            IS_ANDROID_APP && status?.state === "available"
              ? "update.openPage"
              : "update.check",
          )}
        </button>
      </div>
      {status && (
        <p className="update-status" role="status">
          {t(`update.${status.state}`, { version: status.version || "" })}
        </p>
      )}
    </>
  );
};

const Configuration: React.FC = () => {
  const { t } = useTranslation();

  return (
    <fieldset>
      <legend>{t("config.legend")}</legend>
      <p>{t("config.text")}</p>
      <div className="button-row is-even">
        <button onClick={clippyApi.openStateInEditor}>
          {t("config.open")}
        </button>
        <button onClick={clippyApi.openDebugStateInEditor}>
          {t("config.openDebug")}
        </button>
      </div>
    </fieldset>
  );
};

type Section = { title: string; content: React.ReactNode };

const SECTIONS: Record<Language, (versions: Partial<Versions>) => Section[]> = {
  de: (versions) => [
    {
      title: "Version und Updates",
      content: (
        <>
          <p>
            Clippy {versions.clippy || "–"}
            {versions.electron && ` mit Electron ${versions.electron}`}
          </p>
          <Updates />
        </>
      ),
    },
    {
      title: "Änderungen",
      content: (
        <>
          <p>
            Clippy antwortet mit Claude, Gemini oder ChatGPT, sucht bei Google
            und versteht gesprochene Fragen. Design, Größe und Animationen
            lassen sich anpassen, auf Deutsch und Englisch.
          </p>
          <p>© 2026 Christian Holz</p>
          <p>Projektseite: {PAGE}</p>
          <p>Quelltext: {FORK}</p>
        </>
      ),
    },
    {
      title: "Original",
      content: (
        <>
          <p>
            Clippy stammt von {ORIGINAL} (© 2025, MIT-Lizenz) und basiert auf{" "}
            {ELECTRON}.
          </p>
          <p>
            Die Figur, auf Deutsch Karl Klammer, hat {ILLUSTRATOR} für die
            Office-Assistenten von Microsoft gezeichnet.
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
      title: "Version and updates",
      content: (
        <>
          <p>
            Clippy {versions.clippy || "–"}
            {versions.electron && ` with Electron ${versions.electron}`}
          </p>
          <Updates />
        </>
      ),
    },
    {
      title: "Changes",
      content: (
        <>
          <p>
            Clippy answers with Claude, Gemini or ChatGPT, searches on Google
            and understands spoken questions. Design, size and animations can be
            changed, in English and German.
          </p>
          <p>© 2026 Christian Holz</p>
          <p>Project page: {PAGE}</p>
          <p>Source code: {FORK}</p>
        </>
      ),
    },
    {
      title: "Original",
      content: (
        <>
          <p>
            Clippy was made by {ORIGINAL} (© 2025, MIT license) and is based on{" "}
            {ELECTRON}.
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
      {!IS_ANDROID_APP && <Configuration />}
    </div>
  );
};
