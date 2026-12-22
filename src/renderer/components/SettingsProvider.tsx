import { clippyApi } from "../clippyApi";
import { useSharedState } from "../contexts/SharedStateContext";
import {
  PROVIDERS,
  PROVIDER_LABELS,
  getActiveProvider,
  getConnectedProviders,
  isAutoModeActive,
} from "../../sharedState";
import { Checkbox } from "./Checkbox";
import { KeyStorageNote, ProviderSetup } from "./ProviderSetup";
import { useTranslation } from "../contexts/useTranslation";

export const SettingsProvider: React.FC = () => {
  const { settings } = useSharedState();
  const { t } = useTranslation();
  const activeProvider = getActiveProvider(settings);
  const connected = getConnectedProviders(settings);
  const canUseAuto = connected.length > 1;
  const isAuto = isAutoModeActive(settings);
  const useClaudeCode = settings.useClaudeCode !== false;

  return (
    <>
      <fieldset>
        <legend>{t("provider.who")}</legend>
        <div className="field-row">
          <input
            type="radio"
            id="provider-auto"
            name="provider"
            disabled={!canUseAuto}
            checked={isAuto}
            onChange={() => clippyApi.setState("settings.providerMode", "auto")}
          />
          <label htmlFor="provider-auto">
            <strong>{t("provider.auto")}</strong>
            {canUseAuto ? "" : t("provider.autoNeedsKeys")}
          </label>
        </div>
        {isAuto && connected.includes("claude") && (
          <Checkbox
            id="useClaudeCode"
            label={t("provider.useClaudeCode")}
            checked={useClaudeCode}
            onChange={(checked) => {
              clippyApi.setState("settings.useClaudeCode", checked);
            }}
          />
        )}
        {PROVIDERS.map((key) => (
          <div className="field-row" key={key}>
            <input
              type="radio"
              id={`provider-${key}`}
              name="provider"
              disabled={!connected.includes(key)}
              checked={!isAuto && activeProvider === key}
              onChange={() => {
                clippyApi.setState("settings.providerMode", "manual");
                clippyApi.setState("settings.provider", key);
              }}
            />
            <label htmlFor={`provider-${key}`}>
              <strong>{PROVIDER_LABELS[key]}</strong>{" "}
              {t(`provider.${key}Description`)}
              {connected.includes(key) ? "" : t("provider.needsKey")}
            </label>
          </div>
        ))}
        {activeProvider && (
          <Checkbox
            id="useWebSearch"
            label={t("provider.useWebSearch")}
            checked={settings.useWebSearch !== false}
            onChange={(checked) => {
              clippyApi.setState("settings.useWebSearch", checked);
            }}
          />
        )}
      </fieldset>

      <ProviderSetup provider="claude" />
      <ProviderSetup provider="gemini" />
      <ProviderSetup provider="openai" />

      <KeyStorageNote />
    </>
  );
};
