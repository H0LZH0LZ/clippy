import type { Route } from "./router";
import type { SettingsState } from "./sharedState";

// Saved instead of a model id: Clippy picks the recommended model
export const AUTO_MODEL = "auto";

// The recommended models, best choice first. The next one is used if an
// account does not offer the one before. Checked in December 2026.
const RECOMMENDED_MODELS: Record<Route, string[]> = {
  // Fast and cheap, good enough for everyday questions
  claude: ["claude-haiku-5-5", "claude-haiku-4-5"],
  // Strong at programming, but about 40 times the price of Haiku
  code: ["claude-opus-5-6", "claude-opus-5-5", "claude-sonnet-5-6"],
  gemini: ["gemini-3.5-flash-lite", "gemini-3.8-flash"],
  openai: ["gpt-6-luna", "gpt-6.1-terra"],
};

/**
 * The recommended models in the order to try them
 *
 * @param listed The ids the provider lists for the account, if they are known
 */
export function getRecommendedModels(
  route: Route,
  listed: string[] = [],
): string[] {
  const recommended = RECOMMENDED_MODELS[route];
  const offered = recommended.flatMap((model) => {
    // Some models are only listed with their date: "claude-haiku-4-5-20251001"
    const id =
      listed.find((entry) => entry === model) ||
      listed.find((entry) => entry.startsWith(`${model}-20`));

    return id ? [id] : [];
  });

  return offered.length > 0 ? offered : recommended;
}

/**
 * The model selected in the settings, or AUTO_MODEL
 */
export function getSelectedModel(
  settings: SettingsState,
  route: Route,
): string {
  const selected: Record<Route, string | undefined> = {
    claude: settings.claudeModel,
    code: settings.claudeCodeModel,
    gemini: settings.geminiModel,
    openai: settings.openaiModel,
  };

  return selected[route] || AUTO_MODEL;
}
