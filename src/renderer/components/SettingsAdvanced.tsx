import { clippyApi } from "../clippyApi";
import { useTranslation } from "../contexts/useTranslation";

export const SettingsAdvanced: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div>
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
