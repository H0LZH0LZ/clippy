import { clippyApi } from "../clippyApi";
import { useSharedState } from "../contexts/SharedStateContext";
import {
  ChatProvider,
  PROVIDER_LABELS,
  getActiveProvider,
} from "../../sharedState";
import { KeyStorageNote, ProviderSetup } from "./ProviderSetup";

const PROVIDERS: Array<{ key: ChatProvider; description: string }> = [
  { key: "claude", description: "Anthropic's Claude" },
  { key: "gemini", description: "Google's Gemini" },
];

export const SettingsProvider: React.FC = () => {
  const { settings } = useSharedState();
  const activeProvider = getActiveProvider(settings);
  const hasKey: Record<ChatProvider, boolean> = {
    claude: !!settings.hasClaudeKey,
    gemini: !!settings.hasGeminiKey,
  };

  return (
    <>
      <fieldset>
        <legend>Who answers?</legend>
        {PROVIDERS.map(({ key, description }) => (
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
              <strong>{PROVIDER_LABELS[key]}</strong>: {description}
              {hasKey[key] ? "" : " (add an API key below first)"}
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
