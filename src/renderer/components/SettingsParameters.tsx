import { useCallback, useEffect, useRef, useState } from "react";
import { clippyApi } from "../clippyApi";
import { useSharedState } from "../contexts/SharedStateContext";
import { DEFAULT_SYSTEM_PROMPT } from "../../sharedState";
import { useTranslation } from "../contexts/useTranslation";

export const SettingsParameters: React.FC = () => {
  const { settings } = useSharedState();
  const { t } = useTranslation();
  const [tempSystemPrompt, setTempSystemPrompt] = useState(
    settings.systemPrompt,
  );
  const latest = useRef({ tempSystemPrompt, saved: settings.systemPrompt });
  latest.current = { tempSystemPrompt, saved: settings.systemPrompt };

  // Save when leaving the tab instead of on every keystroke
  useEffect(() => {
    return () => {
      const { tempSystemPrompt, saved } = latest.current;

      if (tempSystemPrompt !== saved) {
        clippyApi.setState("settings.systemPrompt", tempSystemPrompt);
      }
    };
  }, []);

  const handleSystemPromptReset = useCallback(() => {
    const confirmed = window.confirm(t("prompt.confirmReset"));

    if (confirmed) {
      setTempSystemPrompt(DEFAULT_SYSTEM_PROMPT);
    }
  }, [t]);

  return (
    <fieldset>
      <legend>{t("prompt.legend")}</legend>
      <div className="field-row-stacked">
        <label htmlFor="systemPrompt">{t("prompt.label")}</label>
        <textarea
          id="systemPrompt"
          rows={8}
          style={{ resize: "vertical" }}
          value={tempSystemPrompt}
          onChange={(e) => {
            setTempSystemPrompt(e.target.value);
          }}
        />
      </div>
      <div className="field-row-stacked">
        <button onClick={handleSystemPromptReset} style={{ width: 100 }}>
          {t("prompt.reset")}
        </button>
      </div>
    </fieldset>
  );
};
