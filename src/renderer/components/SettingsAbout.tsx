import { useEffect, useState } from "react";
import { Versions } from "../../types/interfaces";
import { clippyApi } from "../clippyApi";
import { useTranslation } from "../contexts/useTranslation";

export const SettingsAbout: React.FC = () => {
  const { t, language } = useTranslation();
  const [versions, setVersions] = useState<Partial<Versions>>({});

  useEffect(() => {
    clippyApi.getVersions().then((versions) => {
      setVersions(versions);
    });
  }, []);

  return (
    <div>
      <h1>{t("about.heading")}</h1>
      <fieldset>
        <legend>{t("about.version")}</legend>
        <p>
          Clippy <code>{versions.clippy || t("about.unknown")}</code> (
          {t("about.withElectron")}{" "}
          <code>{versions.electron || t("about.unknown")}</code>)
        </p>
      </fieldset>
      {language === "de" ? (
        <>
          <p>
            Diese App ist eine Hommage an Clippy, den Assistenten aus Microsoft
            Office 1997. Sie steht in keiner Verbindung zu Microsoft und wird
            von Microsoft weder unterstützt noch gebilligt.
          </p>
          <h3>{t("about.acknowledgments")}</h3>
          <p>
            Die App stammt von{" "}
            <a href="https://github.com/felixrieseberg" target="_blank">
              Felix Rieseberg
            </a>{" "}
            und basiert auf{" "}
            <a href="https://electronjs.org/" target="_blank">
              Electron
            </a>
            . Diese Version ist ein angepasster Fork, der über die Claude-API
            von Anthropic oder die Gemini-API von Google antwortet statt über
            ein lokales Modell.
          </p>
          <p>
            Die Figur wurde vom Illustrator{" "}
            <a href="https://www.kevanatteberry.com/" target="_blank">
              Kevan Atteberry
            </a>{" "}
            für die Office-Assistenten von Microsoft entworfen.
          </p>
          <p>
            Clippy und alle zugehörigen Grafiken gehören Microsoft. Diese App
            steht in keiner Verbindung zu Microsoft.
          </p>
        </>
      ) : (
        <>
          <p>
            This app is a love letter and homage to the late, great Clippy, the
            assistant from Microsoft Office 1997. It is <i>not</i> affiliated,
            approved, or supported by Microsoft. Consider it software art. If
            you don't like it, consider it software satire.
          </p>
          <h3>{t("about.acknowledgments")}</h3>
          <p>
            This app was made by{" "}
            <a href="https://github.com/felixrieseberg" target="_blank">
              Felix Rieseberg
            </a>{" "}
            using{" "}
            <a href="https://electronjs.org/" target="_blank">
              Electron
            </a>{" "}
            . The whimsical retro design was made possible by{" "}
            <a href="https://github.com/jdan" target="_blank">
              Jordan Scales
            </a>
            . This build is a modified fork that answers through Anthropic's
            Claude API or Google's Gemini API instead of a local model .
          </p>
          <p>
            The character was designed by illustrator{" "}
            <a href="https://www.kevanatteberry.com/" target="_blank">
              Kevan Atteberry
            </a>
            , who created more than 15 potential characters for Microsoft's
            Office Assistants. "He's a guy that just wants to help, and he's a
            little bit too helpful sometimes — and there's something fun and
            vulnerable about that.", he once said about Clippy.
          </p>
          <p>
            Clippy and all visual assets related to Clippy are owned by
            Microsoft. This app is not affiliated with Microsoft.
          </p>
        </>
      )}
    </div>
  );
};
