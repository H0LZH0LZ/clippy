import { DEFAULT_SETTINGS, SettingsState } from "../../sharedState";
import { clippyApi } from "../clippyApi";
import { useSharedState } from "../contexts/SharedStateContext";
import { Checkbox } from "./Checkbox";
import { useTranslation } from "../contexts/useTranslation";
import { LANGUAGES, Language } from "../../i18n";

export const SettingsAppearance: React.FC = () => {
  const { settings } = useSharedState();
  const { t, language } = useTranslation();

  const onChangeFontSize = (event: React.ChangeEvent<HTMLInputElement>) => {
    const newSize = parseInt(event.target.value, 10);

    if (!isNaN(newSize)) {
      clippyApi.setState("settings.defaultFontSize", newSize);
    }
  };

  const onReset = () => {
    const defaultAppareanceSettings: SettingsState = {
      defaultFont: DEFAULT_SETTINGS.defaultFont,
      defaultFontSize: DEFAULT_SETTINGS.defaultFontSize,
      clippyAlwaysOnTop: DEFAULT_SETTINGS.clippyAlwaysOnTop,
      chatAlwaysOnTop: DEFAULT_SETTINGS.chatAlwaysOnTop,
      alwaysOpenChat: DEFAULT_SETTINGS.alwaysOpenChat,
      bubbleColor: DEFAULT_SETTINGS.bubbleColor,
    };

    for (const key in defaultAppareanceSettings) {
      clippyApi.setState(
        `settings.${key}`,
        defaultAppareanceSettings[key as keyof SettingsState],
      );
    }
  };

  return (
    <div>
      <fieldset>
        <legend>{t("appearance.language")}</legend>
        <div className="field-row">
          <label htmlFor="language" style={{ width: 90 }}>
            {t("appearance.languageLabel")}
          </label>
          <select
            id="language"
            value={language}
            onChange={(event) => {
              clippyApi.setState("settings.language", event.target.value);
            }}
          >
            {(Object.keys(LANGUAGES) as Language[]).map((key) => (
              <option key={key} value={key}>
                {LANGUAGES[key]}
              </option>
            ))}
          </select>
        </div>
      </fieldset>
      <fieldset>
        <legend>{t("appearance.bubble")}</legend>
        <div className="field-row">
          <label htmlFor="bubbleColor" style={{ width: 90 }}>
            {t("appearance.bubbleColor")}
          </label>
          <select
            id="bubbleColor"
            value={settings.bubbleColor || "yellow"}
            onChange={(event) => {
              clippyApi.setState("settings.bubbleColor", event.target.value);
            }}
          >
            <option value="yellow">{t("color.yellow")}</option>
            <option value="white">{t("color.white")}</option>
            <option value="mint">{t("color.mint")}</option>
            <option value="sky">{t("color.sky")}</option>
          </select>
        </div>
      </fieldset>
      <fieldset>
        <legend>{t("appearance.startup")}</legend>
        <Checkbox
          id="openAtLogin"
          label={t("appearance.openAtLogin")}
          checked={settings.openAtLogin}
          onChange={(checked) => {
            clippyApi.setState("settings.openAtLogin", checked);
          }}
        />
        <Checkbox
          id="lockBottomRight"
          label={t("appearance.lockBottomRight")}
          checked={settings.lockBottomRight}
          onChange={(checked) => {
            clippyApi.setState("settings.lockBottomRight", checked);
          }}
        />
        <p>{t("appearance.dockNote")}</p>
      </fieldset>
      <fieldset>
        <legend>{t("appearance.window")}</legend>
        <Checkbox
          id="clippyAlwaysOnTop"
          label={t("appearance.clippyOnTop")}
          checked={settings.clippyAlwaysOnTop}
          onChange={(checked) => {
            clippyApi.setState("settings.clippyAlwaysOnTop", checked);
          }}
        />
        <Checkbox
          id="chatAlwaysOnTop"
          label={t("appearance.chatOnTop")}
          checked={settings.chatAlwaysOnTop}
          onChange={(checked) => {
            clippyApi.setState("settings.chatAlwaysOnTop", checked);
          }}
        />
        <Checkbox
          id="alwaysOpenChat"
          label={t("appearance.alwaysOpenChat")}
          checked={settings.alwaysOpenChat}
          onChange={(checked) => {
            clippyApi.setState("settings.alwaysOpenChat", checked);
          }}
        />
      </fieldset>
      <fieldset>
        <legend>{t("appearance.font")}</legend>
        <div className="field-row" style={{ width: 300 }}>
          <label style={{ width: 100 }}>{t("appearance.fontSize")}</label>
          <label>8px</label>
          <input
            type="range"
            min="8"
            max="20"
            step={1}
            value={settings.defaultFontSize}
            onChange={onChangeFontSize}
          />
          <label>20px</label>
        </div>
        <div className="field-row" style={{ width: 300 }}>
          <label htmlFor="defaultFont" style={{ width: 58 }}>
            {t("appearance.fontFamily")}
          </label>
          <select
            id="defaultFont"
            value={settings.defaultFont}
            onChange={(event) => {
              clippyApi.setState("settings.defaultFont", event.target.value);
            }}
          >
            <option value="Pixelated MS Sans Serif">
              Pixelated MS Sans Serif
            </option>
            <option value="Comic Sans MS">Comic Sans MS</option>
            <option value="Tahoma">Tahoma</option>
            <option value="System Default">{t("appearance.fontSystem")}</option>
          </select>
        </div>
      </fieldset>
      <button style={{ marginTop: 10 }} onClick={onReset}>
        {t("appearance.reset")}
      </button>
    </div>
  );
};
