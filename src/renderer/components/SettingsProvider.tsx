import { clippyApi } from "../clippyApi";
import { useSharedState } from "../contexts/SharedStateContext";
import {
  ChatProvider,
  PROVIDER_LABELS,
  getActiveProvider,
  isAutoModeActive,
} from "../../sharedState";
import { Checkbox } from "./Checkbox";
import { KeyStorageNote, ProviderSetup } from "./ProviderSetup";
import { useTranslation } from "../contexts/useTranslation";

const PROVIDERS: ChatProvider[] = ["claude", "gemini"];

export const SettingsProvider: React.FC = () => {
  const { settings } = useSharedState();
  const { t } = useTranslation();
  const activeProvider = getActiveProvider(settings);
  const hasKey: Record<ChatProvider, boolean> = {
    claude: !!settings.hasClaudeKey,
    gemini: !!settings.hasGeminiKey,
  };
  const hasBothKeys = hasKey.claude && hasKey.gemini;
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
            disabled={!hasBothKeys}
            checked={isAuto}
            onChange={() => clippyApi.setState("settings.providerMode", "auto")}
          />
          <label htmlFor="provider-auto">
            <strong>{t("provider.auto")}</strong>:{" "}
            {t(
              useClaudeCode
                ? "provider.autoCodeDescription"
                : "provider.autoDescription",
            )}
            {hasBothKeys ? "" : t("provider.autoNeedsKeys")}
          </label>
        </div>
        {isAuto && (
          <div style={{ marginLeft: "20px" }}>
            <Checkbox
              id="useClaudeCode"
              label={t("provider.useClaudeCode")}
              checked={useClaudeCode}
              onChange={(checked) => {
                clippyApi.setState("settings.useClaudeCode", checked);
              }}
            />
          </div>
        )}
        {PROVIDERS.map((key) => (
          <div className="field-row" key={key}>
            <input
              type="radio"
              id={`provider-${key}`}
              name="provider"
              disabled={!hasKey[key]}
              checked={!isAuto && activeProvider === key}
              onChange={() => {
                clippyApi.setState("settings.providerMode", "manual");
                clippyApi.setState("settings.provider", key);
              }}
            />
            <label htmlFor={`provider-${key}`}>
              <strong>{PROVIDER_LABELS[key]}</strong>:{" "}
              {t(`provider.${key}Description`)}
              {hasKey[key] ? "" : t("provider.needsKey")}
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

      <KeyStorageNote />
    </>
  );
};
