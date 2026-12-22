import { useCallback, useEffect, useRef, useState } from "react";
import { clippyApi } from "../clippyApi";
import { animator } from "../clippy-animation-helpers";
import { useSharedState } from "../contexts/SharedStateContext";
import {
  getActiveSystemPrompt,
  getDefaultSystemPrompt,
} from "../../sharedState";
import { useTranslation } from "../contexts/useTranslation";

export const SettingsParameters: React.FC = () => {
  const { settings } = useSharedState();
  const { t, language } = useTranslation();
  // Undefined until the user edits the text, so that an unchanged default
  // follows the language of the interface
  const [draft, setDraft] = useState<string | undefined>(undefined);
  const saved = getActiveSystemPrompt(settings);
  const latest = useRef({ draft, saved });
  latest.current = { draft, saved };

  // Save when leaving the tab instead of on every keystroke
  useEffect(() => {
    return () => {
      const { draft, saved } = latest.current;

      if (draft !== undefined && draft !== saved) {
        clippyApi.setState("settings.systemPrompt", draft);
        animator.react("saved");
      }
    };
  }, []);

  const handleSystemPromptReset = useCallback(() => {
    const confirmed = window.confirm(t("prompt.confirmReset"));

    if (confirmed) {
      setDraft(getDefaultSystemPrompt(language));
    }
  }, [t, language]);

  return (
    <fieldset>
      <legend>{t("prompt.legend")}</legend>
      <div className="field-row-stacked">
        <label htmlFor="systemPrompt">{t("prompt.label")}</label>
        <textarea
          id="systemPrompt"
          rows={8}
          style={{ resize: "vertical" }}
          value={draft ?? saved}
          onChange={(e) => {
            setDraft(e.target.value);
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
