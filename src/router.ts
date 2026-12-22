import type { ChatProvider } from "./sharedState";

/**
 * Decides which provider answers a message when the choice is automatic.
 *
 * The rule is deliberately simple and runs locally, so it costs nothing and
 * adds no delay: quick, short questions go to Gemini, anything long or
 * demanding goes to Claude.
 */

// Messages longer than this are treated as demanding
const LONG_MESSAGE_LENGTH = 280;

// Signs of code: fences, typical syntax, file names
const CODE_PATTERN =
  /```|=>|[{};]\s*$|\b(function|const|class|import|def|return|SELECT|npm|git)\b|\.\w{2,4}:\d+|\w+\.(js|ts|tsx|py|json|css|html|sql|sh)\b/m;

// Tasks that need reasoning or longer writing, in English and German
const DEMANDING_PATTERN =
  /\b(code|program\w*|script|skript|funktion|bug|debug\w*|fehler\w*|error|analy[sz]\w*|erkl[aä]r\w*|explain\w*|vergleich\w*|compare|schreib\w*|write|verfass\w*|formulier\w*|[uü]bersetz\w*|translate|zusammenfass\w*|fass\w*|summar\w*|plan\w*|entw[iu]rf\w*|draft|konzept\w*|warum|wieso|weshalb|why|beweis\w*|proof|prove|schritt f[uü]r schritt|step by step|ausf[uü]hrlich|detail\w*|review|refactor\w*|optimier\w*|optimi[sz]e)\b/i;

export type RouteDecision = {
  provider: ChatProvider;
  // The message without a leading /claude or /gemini command
  text: string;
  // True when the user picked the provider with a command
  forced: boolean;
};

/**
 * A message may start with /claude or /gemini to pick the provider by hand.
 */
export function parseProviderCommand(message: string): {
  provider?: ChatProvider;
  text: string;
} {
  const match = /^\s*\/(claude|gemini)\b[ \t]*/i.exec(message);

  if (!match) {
    return { text: message };
  }

  return {
    provider: match[1].toLowerCase() as ChatProvider,
    text: message.slice(match[0].length),
  };
}

/**
 * Whether a message is better served by the stronger model.
 */
export function isDemanding(message: string): boolean {
  const text = message.trim();

  return (
    text.length > LONG_MESSAGE_LENGTH ||
    text.split("\n").length > 4 ||
    CODE_PATTERN.test(text) ||
    DEMANDING_PATTERN.test(text)
  );
}

/**
 * Pick the provider for a message in automatic mode.
 */
export function pickProvider(message: string): ChatProvider {
  return isDemanding(message) ? "claude" : "gemini";
}
