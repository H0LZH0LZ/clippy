import { clippyApi } from "../clippyApi";
import { useSharedState } from "../contexts/SharedStateContext";
import {
  ChatProvider,
  PROVIDER_LABELS,
  getActiveProvider,
} from "../../sharedState";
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

  return (
    <>
      <fieldset>
        <legend>{t("provider.who")}</legend>
        {PROVIDERS.map((key) => (
          <div className="field-row" key={key}>
            <input
              type="radio"
              id={`provider-${key}`}
              name="provider"
              disabled={!hasKey[key]}
              checked={activeProvider === key}
              onChange={() => clippyApi.setState("settings.provider", key)}
            />
            <label htmlFor={`provider-${key}`}>
              <strong>{PROVIDER_LABELS[key]}</strong>:{" "}
              {t(`provider.${key}Description`)}
              {hasKey[key] ? "" : t("provider.needsKey")}
            </label>
          </div>
        ))}
      </fieldset>

      <ProviderSetup provider="claude" />
      <ProviderSetup provider="gemini" />

      <KeyStorageNote />
    </>
  );
};
