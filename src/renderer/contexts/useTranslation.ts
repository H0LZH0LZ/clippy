import { useCallback } from "react";

import { Language, TranslationKey, translate } from "../../i18n";
import { useSharedState } from "./SharedStateContext";

/**
 * Translations in the language chosen in the settings.
 */
export function useTranslation() {
  const { settings } = useSharedState();
  const language: Language = settings.language || "en";

  const t = useCallback(
    (key: TranslationKey, values?: Record<string, string>) =>
      translate(language, key, values),
    [language],
  );

  return { t, language };
}
