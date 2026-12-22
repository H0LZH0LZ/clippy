import { useState } from "react";

import { clippyApi } from "../clippyApi";
import { useSharedState } from "../contexts/SharedStateContext";
import {
  ChatProvider,
  DEFAULT_CLAUDE_MODEL,
  DEFAULT_GEMINI_MODEL,
  PROVIDER_LABELS,
} from "../../sharedState";

type ProviderGuide = {
  intro: string;
  steps: Array<React.ReactNode>;
  keyPlaceholder: string;
};

const ExternalLink: React.FC<{ href: string; children: React.ReactNode }> = ({
  href,
  children,
}) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {children}
  </a>
);

const GUIDES: Record<ChatProvider, ProviderGuide> = {
  claude: {
    intro:
      "Claude is made by Anthropic. The API has its own account and billing, separate from a Claude chat subscription.",
    steps: [
      <>
        Open the{" "}
        <ExternalLink href="https://platform.claude.com/">
          Claude Console
        </ExternalLink>{" "}
        and sign in or create an account.
      </>,
      <>
        Add credits on the{" "}
        <ExternalLink href="https://platform.claude.com/settings/billing">
          Billing page
        </ExternalLink>
        . Requests are paid from this balance.
      </>,
      <>
        Open{" "}
        <ExternalLink href="https://platform.claude.com/settings/keys">
          Settings &gt; API keys
        </ExternalLink>{" "}
        and click <strong>Create key</strong>.
      </>,
      <>Copy the key right away (it is shown only once) and paste it below.</>,
    ],
    keyPlaceholder: "sk-ant-...",
  },
  gemini: {
    intro:
      "Gemini is made by Google. You need a Google account; the key comes from Google AI Studio.",
    steps: [
      <>
        Open{" "}
        <ExternalLink href="https://aistudio.google.com/apikey">
          Google AI Studio &gt; API keys
        </ExternalLink>{" "}
        and sign in with your Google account.
      </>,
      <>
        Click <strong>Create API key</strong> and pick or create a project when
        asked.
      </>,
      <>Copy the key and paste it below.</>,
      <>
        Limits and prices depend on the plan of that project. You can check them
        in AI Studio.
      </>,
    ],
    keyPlaceholder: "Paste your Gemini API key",
  },
};

export type ProviderSetupProps = {
  provider: ChatProvider;
  // Show the model field. Hidden during first-run setup to keep it short.
  showModel?: boolean;
  // Start with the step-by-step guide opened
  guideOpen?: boolean;
};

/**
 * Everything needed to connect one provider: how to get a key, a field to
 * paste it into and (optionally) the model name.
 */
export const ProviderSetup: React.FC<ProviderSetupProps> = ({
  provider,
  showModel = true,
  guideOpen = false,
}) => {
  const { settings } = useSharedState();
  const hasKey =
    provider === "claude" ? !!settings.hasClaudeKey : !!settings.hasGeminiKey;
  const model =
    provider === "claude"
      ? settings.claudeModel || DEFAULT_CLAUDE_MODEL
      : settings.geminiModel || DEFAULT_GEMINI_MODEL;
  const modelSetting =
    provider === "claude" ? "settings.claudeModel" : "settings.geminiModel";
  const guide = GUIDES[provider];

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
    <fieldset style={{ marginTop: "16px" }}>
      <legend>
        {PROVIDER_LABELS[provider]} {hasKey ? "(connected)" : "(not set up)"}
      </legend>
      <details open={guideOpen && !hasKey}>
        <summary style={{ cursor: "pointer" }}>
          How to get a {PROVIDER_LABELS[provider]} API key
        </summary>
        <p>{guide.intro}</p>
        <ol style={{ paddingLeft: "20px" }}>
          {guide.steps.map((step, index) => (
            <li key={index} style={{ marginBottom: "4px" }}>
              {step}
            </li>
          ))}
        </ol>
      </details>
      <div className="field-row-stacked">
        <label htmlFor={`${provider}-key`}>
          {hasKey ? "Replace the saved API key" : "API key"}
        </label>
        <input
          id={`${provider}-key`}
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={apiKey}
          placeholder={guide.keyPlaceholder}
          onChange={(e) => setApiKey(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && apiKey.trim()) {
              handleSaveKey();
            }
          }}
        />
      </div>
      <div className="field-row">
        <button disabled={!apiKey.trim()} onClick={handleSaveKey}>
          Save key
        </button>
        {hasKey && <button onClick={handleRemoveKey}>Remove key</button>}
      </div>
      {notice && <p>{notice}</p>}
      {showModel && (
        <div className="field-row-stacked">
          <label htmlFor={`${provider}-model`}>Model</label>
          <input
            id={`${provider}-model`}
            type="text"
            spellCheck={false}
            value={tempModel}
            onChange={(e) => setTempModel(e.target.value)}
            onBlur={handleModelBlur}
          />
        </div>
      )}
    </fieldset>
  );
};

export const KeyStorageNote: React.FC = () => (
  <p style={{ marginTop: "16px" }}>
    Keys are encrypted with your operating system's keychain and stay on this
    computer. Your messages are sent to the provider you choose, and usage is
    billed to the account the key belongs to.
  </p>
);
