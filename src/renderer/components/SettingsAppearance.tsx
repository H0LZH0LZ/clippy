import {
  ANIMATION_PAUSES,
  BUBBLE_COLOR_CHOICES,
  MAX_BUBBLE_TRANSPARENCY,
  MAX_CLIPPY_ZOOM,
  MIN_CLIPPY_ZOOM,
  DEFAULT_SETTINGS,
  FONTS,
  SettingsState,
  getAnimationPause,
  getBubbleAppearance,
  getClippyZoom,
} from "../../sharedState";
import { clippyApi, IS_ANDROID_APP } from "../clippyApi";
import { stopSpeaking } from "../speech";
import { useSharedState } from "../contexts/SharedStateContext";
import { Checkbox } from "./Checkbox";
import { useSystemDark } from "../system-theme";
import { useTranslation } from "../contexts/useTranslation";
import { LANGUAGES, Language } from "../../i18n";

const IS_WINDOWS = navigator.userAgent.includes("Windows");

export const SettingsAppearance: React.FC = () => {
  const { settings } = useSharedState();
  const { t, language } = useTranslation();
  const isSystemDark = useSystemDark();
  const { color, transparency } = getBubbleAppearance(settings, isSystemDark);
  const colorChoice = BUBBLE_COLOR_CHOICES.includes(settings.bubbleColor)
    ? settings.bubbleColor
    : color;
  const pause = getAnimationPause(settings);
  const pauseLabel =
    pause === 0
      ? t("appearance.never")
      : pause < 60
        ? `${pause} s`
        : `${pause / 60} min`;
  const zoom = Math.round(getClippyZoom(settings) * 100);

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
      readAloud: DEFAULT_SETTINGS.readAloud,
      bubbleColor: DEFAULT_SETTINGS.bubbleColor,
      bubbleTransparencies: DEFAULT_SETTINGS.bubbleTransparencies,
      animationPause: DEFAULT_SETTINGS.animationPause,
      clippyZoom: DEFAULT_SETTINGS.clippyZoom,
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
          <label htmlFor="language" style={{ width: "7.5em" }}>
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
          <label htmlFor="bubbleColor" style={{ width: "7.5em" }}>
            {t("appearance.bubbleColor")}
          </label>
          <select
            id="bubbleColor"
            value={colorChoice}
            onChange={(event) => {
              clippyApi.setState("settings.bubbleColor", event.target.value);
            }}
          >
            {BUBBLE_COLOR_CHOICES.map((option) => (
              <option key={option} value={option}>
                {t(`color.${option}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="field-row">
          <label htmlFor="bubbleTransparency" style={{ width: "7.5em" }}>
            {t("appearance.transparency")}
          </label>
          <input
            id="bubbleTransparency"
            type="range"
            min={0}
            max={MAX_BUBBLE_TRANSPARENCY}
            step={5}
            value={transparency}
            onChange={(event) => {
              clippyApi.setState(
                `settings.bubbleTransparencies.${color}`,
                parseInt(event.target.value, 10),
              );
            }}
          />
          <span className="slider-value">{transparency} %</span>
        </div>
      </fieldset>
      <fieldset>
        <legend>{t("appearance.font")}</legend>
        <div className="field-row">
          <label htmlFor="defaultFont" style={{ width: "7.5em" }}>
            {t("appearance.fontFamily")}
          </label>
          <select
            id="defaultFont"
            value={settings.defaultFont}
            onChange={(event) => {
              clippyApi.setState("settings.defaultFont", event.target.value);
            }}
          >
            {FONTS.map((font) => (
              <option key={font} value={font}>
                {font === "System Default" ? t("appearance.fontSystem") : font}
              </option>
            ))}
          </select>
        </div>
        <div className="field-row">
          <label htmlFor="defaultFontSize" style={{ width: "7.5em" }}>
            {t("appearance.fontSize")}
          </label>
          <input
            id="defaultFontSize"
            type="range"
            min="8"
            max="20"
            step={1}
            value={settings.defaultFontSize}
            onChange={onChangeFontSize}
          />
          <span className="slider-value">{settings.defaultFontSize} px</span>
        </div>
      </fieldset>
      <fieldset>
        <legend>{t("appearance.character")}</legend>
        <div className="field-row">
          <label htmlFor="animationPause" style={{ width: "7.5em" }}>
            {t("appearance.animations")}
          </label>
          <input
            id="animationPause"
            type="range"
            min={0}
            max={ANIMATION_PAUSES.length - 1}
            step={1}
            value={ANIMATION_PAUSES.indexOf(pause)}
            title={t("appearance.animationsHint")}
            aria-valuetext={pauseLabel}
            onChange={(event) => {
              clippyApi.setState(
                "settings.animationPause",
                ANIMATION_PAUSES[parseInt(event.target.value, 10)],
              );
            }}
          />
          <span className="slider-value" title={t("appearance.animationsHint")}>
            {pauseLabel}
          </span>
        </div>
        <div className="field-row">
          <label htmlFor="clippyZoom" style={{ width: "7.5em" }}>
            {t("appearance.clippySize")}
          </label>
          <input
            id="clippyZoom"
            type="range"
            min={MIN_CLIPPY_ZOOM * 100}
            max={MAX_CLIPPY_ZOOM * 100}
            step={5}
            value={zoom}
            onChange={(event) => {
              clippyApi.setState(
                "settings.clippyZoom",
                parseInt(event.target.value, 10) / 100,
              );
            }}
          />
          <span className="slider-value">{zoom} %</span>
        </div>
      </fieldset>
      {/* The web view of Android has no voices */}
      <fieldset hidden={IS_ANDROID_APP}>
        <legend>{t("appearance.speech")}</legend>
        <Checkbox
          id="readAloud"
          label={t("appearance.readAloud")}
          checked={!!settings.readAloud}
          onChange={(checked) => {
            clippyApi.setState("settings.readAloud", checked);

            if (!checked) {
              stopSpeaking();
            }
          }}
        />
      </fieldset>
      {IS_ANDROID_APP && (
        <fieldset>
          <legend>{t("appearance.android")}</legend>
          <Checkbox
            id="showOverApps"
            label={t("appearance.showOverApps")}
            checked={!!settings.showOverApps}
            onChange={(checked) => {
              clippyApi.setState("settings.showOverApps", checked);
            }}
          />
        </fieldset>
      )}
      <fieldset hidden={IS_ANDROID_APP}>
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
      </fieldset>
      <fieldset hidden={IS_ANDROID_APP}>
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
        {IS_WINDOWS && (
          <Checkbox
            id="hideOnFullscreen"
            label={t("appearance.hideOnFullscreen")}
            checked={!!settings.hideOnFullscreen}
            onChange={(checked) => {
              clippyApi.setState("settings.hideOnFullscreen", checked);
            }}
          />
        )}
        <Checkbox
          id="alwaysOpenChat"
          label={t("appearance.alwaysOpenChat")}
          checked={settings.alwaysOpenChat}
          onChange={(checked) => {
            clippyApi.setState("settings.alwaysOpenChat", checked);
          }}
        />
      </fieldset>
      <div className="button-row is-even">
        <button onClick={onReset}>{t("appearance.reset")}</button>
      </div>
    </div>
  );
};
