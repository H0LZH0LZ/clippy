import { clippyApi } from "../clippyApi";
import { useSharedState } from "../contexts/SharedStateContext";
import { useTranslation } from "../contexts/useTranslation";
import { Checkbox } from "./Checkbox";

// Only there the app can replace itself
const IS_WINDOWS = navigator.userAgent.includes("Windows");

export const SettingsAdvanced: React.FC = () => {
  const { settings } = useSharedState();
  const { t } = useTranslation();

  return (
    <div>
      <fieldset>
        <legend>{t("update.title")}</legend>
        <Checkbox
          id="autoUpdate"
          label={t(
            IS_WINDOWS ? "advanced.autoUpdate" : "advanced.announceUpdates",
          )}
          checked={settings.autoUpdate !== false}
          onChange={(checked) => {
            clippyApi.setState("settings.autoUpdate", checked);
          }}
        />
        <div className="button-row is-even">
          <button onClick={() => clippyApi.checkForUpdates()}>
            {t("advanced.checkForUpdates")}
          </button>
        </div>
      </fieldset>
      <fieldset>
        <legend>{t("advanced.legend")}</legend>
        <p>{t("advanced.text")}</p>
        <div className="button-row is-even">
          <button onClick={clippyApi.openStateInEditor}>
            {t("advanced.openConfig")}
          </button>
          <button onClick={clippyApi.openDebugStateInEditor}>
            {t("advanced.openDebug")}
          </button>
        </div>
      </fieldset>
    </div>
  );
};
