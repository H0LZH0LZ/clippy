import { useEffect, useState } from "react";

import { clippyApi } from "../clippyApi";
import { animator } from "../clippy-animation-helpers";
import { useSharedState } from "../contexts/SharedStateContext";
import {
  ChatProvider,
  DEFAULT_CLAUDE_CODE_MODEL,
  DEFAULT_CLAUDE_MODEL,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_MODEL,
  PROVIDER_LABELS,
  getConnectedProviders,
} from "../../sharedState";
import { Language } from "../../i18n";
import { CloudModel } from "../../types/interfaces";
import { useTranslation } from "../contexts/useTranslation";

type ProviderGuide = {
  intro: string;
  steps: Array<React.ReactNode>;
};

const ExternalLink: React.FC<{ href: string; children: React.ReactNode }> = ({
  href,
  children,
}) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {children}
  </a>
);

const CLAUDE_CONSOLE = "https://platform.claude.com/";
const CLAUDE_BILLING = "https://platform.claude.com/settings/billing";
const CLAUDE_KEYS = "https://platform.claude.com/settings/keys";
const GEMINI_KEYS = "https://aistudio.google.com/apikey";
const OPENAI_KEYS =
  "https://platform.openai.com/settings/organization/api-keys";
const OPENAI_BILLING =
  "https://platform.openai.com/settings/organization/billing";

const GUIDES: Record<Language, Record<ChatProvider, ProviderGuide>> = {
  en: {
    claude: {
      intro:
        "Claude is made by Anthropic. The API has its own account and billing, separate from a Claude chat subscription.",
      steps: [
        <>
          Open the{" "}
          <ExternalLink href={CLAUDE_CONSOLE}>Claude Console</ExternalLink> and
          sign in or create an account.
        </>,
        <>
          Add credits on the{" "}
          <ExternalLink href={CLAUDE_BILLING}>Billing page</ExternalLink>.
          Requests are paid from this balance.
        </>,
        <>
          Open{" "}
          <ExternalLink href={CLAUDE_KEYS}>Settings &gt; API keys</ExternalLink>{" "}
          and click <strong>Create key</strong>.
        </>,
        <>
          Copy the key right away (it is shown only once) and paste it below.
        </>,
      ],
    },
    gemini: {
      intro:
        "Gemini is made by Google. You need a Google account; the key comes from Google AI Studio.",
      steps: [
        <>
          Open{" "}
          <ExternalLink href={GEMINI_KEYS}>
            Google AI Studio &gt; API keys
          </ExternalLink>{" "}
          and sign in with your Google account.
        </>,
        <>
          Click <strong>Create API key</strong> and pick or create a project
          when asked.
        </>,
        <>Copy the key and paste it below.</>,
        <>
          Limits and prices depend on the plan of that project. You can check
          them in AI Studio.
        </>,
      ],
    },
    openai: {
      intro:
        "ChatGPT is made by OpenAI. The API has its own billing, separate from a ChatGPT subscription.",
      steps: [
        <>
          Open the{" "}
          <ExternalLink href={OPENAI_BILLING}>billing page</ExternalLink> of the
          OpenAI platform, sign in and add credit.
        </>,
        <>
          Open <ExternalLink href={OPENAI_KEYS}>API keys</ExternalLink> and
          create a new secret key.
        </>,
        <>
          Copy the key right away (it is shown only once) and paste it below.
        </>,
      ],
    },
  },
  de: {
    claude: {
      intro:
        "Claude stammt von Anthropic. Die API hat ein eigenes Konto und eine eigene Abrechnung, getrennt von einem Claude-Abo für den Chat.",
      steps: [
        <>
          Öffne die{" "}
          <ExternalLink href={CLAUDE_CONSOLE}>Claude Console</ExternalLink> und
          melde dich an oder erstelle ein Konto.
        </>,
        <>
          Lade auf der{" "}
          <ExternalLink href={CLAUDE_BILLING}>Billing-Seite</ExternalLink>{" "}
          Guthaben auf. Anfragen werden von diesem Guthaben bezahlt.
        </>,
        <>
          Öffne{" "}
          <ExternalLink href={CLAUDE_KEYS}>Settings &gt; API keys</ExternalLink>{" "}
          und klicke auf <strong>Create key</strong>.
        </>,
        <>
          Kopiere den Schlüssel sofort (er wird nur einmal angezeigt) und füge
          ihn unten ein.
        </>,
      ],
    },
    gemini: {
      intro:
        "Gemini stammt von Google. Du brauchst ein Google-Konto, den Schlüssel gibt es in Google AI Studio.",
      steps: [
        <>
          Öffne{" "}
          <ExternalLink href={GEMINI_KEYS}>
            Google AI Studio &gt; API keys
          </ExternalLink>{" "}
          und melde dich mit deinem Google-Konto an.
        </>,
        <>
          Klicke auf <strong>Create API key</strong> und wähle oder erstelle ein
          Projekt, wenn du danach gefragt wirst.
        </>,
        <>Kopiere den Schlüssel und füge ihn unten ein.</>,
        <>
          Limits und Preise hängen vom Tarif dieses Projekts ab. Du kannst sie
          in AI Studio einsehen.
        </>,
      ],
    },
    openai: {
      intro:
        "ChatGPT stammt von OpenAI. Die API wird getrennt von einem ChatGPT-Abo abgerechnet.",
      steps: [
        <>
          Öffne die{" "}
          <ExternalLink href={OPENAI_BILLING}>Abrechnungsseite</ExternalLink>{" "}
          der OpenAI-Plattform, melde dich an und lade Guthaben auf.
        </>,
        <>
          Öffne{" "}
          <ExternalLink href={OPENAI_KEYS}>API-Schlüssel</ExternalLink> und
          erstelle einen neuen geheimen Schlüssel.
        </>,
        <>
          Kopiere den Schlüssel sofort (er wird nur einmal angezeigt) und füge
          ihn unten ein.
        </>,
      ],
    },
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
  const hasKey = getConnectedProviders(settings).includes(provider);
  const model = {
    claude: settings.claudeModel || DEFAULT_CLAUDE_MODEL,
    gemini: settings.geminiModel || DEFAULT_GEMINI_MODEL,
    openai: settings.openaiModel || DEFAULT_OPENAI_MODEL,
  }[provider];
  const modelSetting = `settings.${provider}Model`;
  const { t, language } = useTranslation();
  const guide = GUIDES[language][provider];
  const keyPlaceholder = {
    claude: "sk-ant-...",
    gemini: t("provider.geminiKeyPlaceholder"),
    openai: "sk-...",
  }[provider];

  const [apiKey, setApiKey] = useState("");
  const [tempModel, setTempModel] = useState(model);
  const [notice, setNotice] = useState("");
  const [models, setModels] = useState<CloudModel[]>([]);

  // Ask the provider which models exist, so new ones appear by themselves
  useEffect(() => {
    let isCurrent = true;

    if (!hasKey || !showModel) {
      setModels([]);
      return;
    }

    clippyApi.listCloudModels(provider).then((result) => {
      if (isCurrent) {
        setModels(result.ok ? result.models : []);
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [provider, hasKey, showModel]);

  useEffect(() => {
    setTempModel(model);
  }, [model]);

  const codeModel = settings.claudeCodeModel || DEFAULT_CLAUDE_CODE_MODEL;

  // The saved model stays selectable even if the provider no longer lists it
  const getModelOptions = (selected: string) =>
    models.some((entry) => entry.id === selected)
      ? models
      : [{ id: selected, label: selected }, ...models];

  const handleSaveKey = async () => {
    const result = await clippyApi.setCloudApiKey(provider, apiKey);

    animator.react(result.ok ? "connected" : "error");
    setApiKey("");
    setNotice(result.ok && !result.persisted ? t("provider.noKeychain") : "");
  };

  const handleRemoveKey = async () => {
    await clippyApi.clearCloudApiKey(provider);
    animator.react("disconnected");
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
    <fieldset>
      <legend>
        {PROVIDER_LABELS[provider]}{" "}
        {hasKey ? t("provider.connected") : t("provider.notSetUp")}
      </legend>
      <details open={guideOpen && !hasKey}>
        <summary style={{ cursor: "pointer" }}>
          {t("provider.howTo", { provider: PROVIDER_LABELS[provider] })}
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
          {hasKey ? t("provider.replaceKey") : t("provider.apiKey")}
        </label>
        <input
          id={`${provider}-key`}
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={apiKey}
          placeholder={keyPlaceholder}
          onChange={(e) => setApiKey(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && apiKey.trim()) {
              handleSaveKey();
            }
          }}
        />
      </div>
      <div className="button-row is-even">
        <button
          className="primary"
          disabled={!apiKey.trim()}
          onClick={handleSaveKey}
        >
          {t("provider.saveKey")}
        </button>
        {hasKey && (
          <button onClick={handleRemoveKey}>{t("provider.removeKey")}</button>
        )}
      </div>
      {notice && <p>{notice}</p>}
      {showModel && (
        <div className="field-row-stacked">
          <label htmlFor={`${provider}-model`}>{t("provider.model")}</label>
          {models.length > 0 ? (
            <select
              id={`${provider}-model`}
              value={model}
              onChange={(e) => clippyApi.setState(modelSetting, e.target.value)}
            >
              {getModelOptions(model).map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.label === entry.id
                    ? entry.id
                    : `${entry.label} (${entry.id})`}
                </option>
              ))}
            </select>
          ) : (
            <input
              id={`${provider}-model`}
              type="text"
              spellCheck={false}
              value={tempModel}
              onChange={(e) => setTempModel(e.target.value)}
              onBlur={handleModelBlur}
            />
          )}
        </div>
      )}
      {showModel && provider === "claude" &&
        settings.useClaudeCode !== false &&
        models.length > 0 && (
        <div className="field-row-stacked">
          <label htmlFor="claude-code-model">{t("provider.codeModel")}</label>
          <select
            id="claude-code-model"
            value={codeModel}
            onChange={(e) =>
              clippyApi.setState("settings.claudeCodeModel", e.target.value)
            }
          >
            {getModelOptions(codeModel).map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label === entry.id
                  ? entry.id
                  : `${entry.label} (${entry.id})`}
              </option>
            ))}
          </select>
        </div>
      )}
    </fieldset>
  );
};

export const KeyStorageNote: React.FC = () => {
  const { t } = useTranslation();

  return <p>{t("provider.storageNote")}</p>;
};
