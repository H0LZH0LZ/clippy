import { useState } from "react";

import { clippyApi } from "../clippyApi";
import { useSharedState } from "../contexts/SharedStateContext";
import {
  ChatProvider,
  CloudProvider,
  DEFAULT_CLAUDE_MODEL,
  DEFAULT_GEMINI_MODEL,
  PROVIDER_LABELS,
} from "../../sharedState";

const PROVIDERS: Array<{ key: ChatProvider; description: string }> = [
  {
    key: "local",
    description: "Runs on this computer. Private, free and works offline.",
  },
  {
    key: "claude",
    description:
      "Anthropic's Claude. Needs an API key; messages are sent to Anthropic.",
  },
  {
    key: "gemini",
    description:
      "Google's Gemini. Needs an API key; messages are sent to Google.",
  },
];

export const SettingsProvider: React.FC = () => {
  const { settings } = useSharedState();
  const provider = settings.provider || "local";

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
              checked={provider === key}
              onChange={() => clippyApi.setState("settings.provider", key)}
            />
            <label htmlFor={`provider-${key}`}>
              <strong>{PROVIDER_LABELS[key]}</strong>: {description}
            </label>
          </div>
        ))}
      </fieldset>

      <CloudProviderFields
        provider="claude"
        hasKey={!!settings.hasClaudeKey}
        model={settings.claudeModel || DEFAULT_CLAUDE_MODEL}
        modelSetting="settings.claudeModel"
        keyHint="Create a key in the Claude Console (console.anthropic.com)."
      />
      <CloudProviderFields
        provider="gemini"
        hasKey={!!settings.hasGeminiKey}
        model={settings.geminiModel || DEFAULT_GEMINI_MODEL}
        modelSetting="settings.geminiModel"
        keyHint="Create a key in Google AI Studio (aistudio.google.com/apikey)."
      />

      <p style={{ marginTop: "16px" }}>
        API keys are encrypted with your operating system's keychain and stay on
        this computer. Usage is billed by the provider to the account the key
        belongs to.
      </p>
    </>
  );
};

type CloudProviderFieldsProps = {
  provider: CloudProvider;
  hasKey: boolean;
  model: string;
  modelSetting: string;
  keyHint: string;
};

const CloudProviderFields: React.FC<CloudProviderFieldsProps> = ({
  provider,
  hasKey,
  model,
  modelSetting,
  keyHint,
}) => {
  const [apiKey, setApiKey] = useState("");
  const [tempModel, setTempModel] = useState(model);
  const [notice, setNotice] = useState("");

  const handleSaveKey = async () => {
    const result = await clippyApi.setCloudApiKey(provider, apiKey);

    setApiKey("");
    setNotice(
      result.ok && !result.persisted
        ? "No keychain available: the key is kept only until Clippy quits."
        : "",
    );
  };

  const handleRemoveKey = async () => {
    await clippyApi.clearCloudApiKey(provider);
    setNotice("");
  };

  const handleModelBlur = () => {
    const trimmed = tempModel.trim();

    if (trimmed && trimmed !== model) {
      clippyApi.setState(modelSetting, trimmed);
    } else if (!trimmed) {
      setTempModel(model);
    }
  };

  return (
    <fieldset style={{ marginTop: "20px" }}>
      <legend>{PROVIDER_LABELS[provider]}</legend>
      <div className="field-row-stacked">
        <label htmlFor={`${provider}-model`}>Model</label>
        <input
          id={`${provider}-model`}
          type="text"
          value={tempModel}
          onChange={(e) => setTempModel(e.target.value)}
          onBlur={handleModelBlur}
        />
      </div>
      <div className="field-row-stacked">
        <label htmlFor={`${provider}-key`}>
          API key: {hasKey ? "saved" : "not set"}. {keyHint}
        </label>
        <input
          id={`${provider}-key`}
          type="password"
          autoComplete="off"
          value={apiKey}
          placeholder={hasKey ? "Enter a new key to replace the saved one" : ""}
          onChange={(e) => setApiKey(e.target.value)}
        />
      </div>
      <div className="field-row">
        <button disabled={!apiKey.trim()} onClick={handleSaveKey}>
          Save key
        </button>
        <button disabled={!hasKey} onClick={handleRemoveKey}>
          Remove key
        </button>
      </div>
      {notice && <p>{notice}</p>}
    </fieldset>
  );
};
