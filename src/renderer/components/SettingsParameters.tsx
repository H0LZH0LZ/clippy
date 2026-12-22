import { useCallback, useEffect, useRef, useState } from "react";
import { clippyApi } from "../clippyApi";
import { useSharedState } from "../contexts/SharedStateContext";
import { DEFAULT_SYSTEM_PROMPT } from "../../sharedState";

export const SettingsParameters: React.FC = () => {
  const { settings } = useSharedState();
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
    const confirmed = window.confirm(
      "Are you sure you want to reset the system prompt to the default? This will overwrite any customizations you have made.",
    );

    if (confirmed) {
      setTempSystemPrompt(DEFAULT_SYSTEM_PROMPT);
    }
  }, []);

  return (
    <fieldset>
      <legend>System Prompt</legend>
      <div className="field-row-stacked">
        <label htmlFor="systemPrompt">
          Sent to Claude or Gemini with every message. The key "[LIST OF
          ANIMATIONS]" will be automatically replaced by a full list of all
          available animations.
        </label>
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
          Reset
        </button>
      </div>
    </fieldset>
  );
};
