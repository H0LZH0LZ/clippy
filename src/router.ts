import type { ChatProvider } from "./sharedState";

// "code" is answered by Claude as well, but with a stronger model
export type Route = ChatProvider | "code";

/**
 * Decides which provider answers a message when the choice is automatic.
 *
 * The rule is deliberately simple and runs locally, so it costs nothing and
 * adds no delay: quick, short questions go to Gemini, anything long or
 * demanding goes to Claude, and programming goes to a stronger Claude model.
 */

// Messages longer than this are treated as demanding
const LONG_MESSAGE_LENGTH = 280;

// Signs of code: fences, typical syntax, file names
const CODE_PATTERN =
  /```|=>|[{};]\s*$|\b(function|const|class|import|def|return|SELECT|npm|git)\b|\.\w{2,4}:\d+|\w+\.(js|ts|tsx|py|json|css|html|sql|sh)\b/m;

// The model for programming costs far more, so single words that are also used
// in other contexts ("class", "return", "QR code") do not count here.
const CODE_SYNTAX_PATTERN =
  /```|=>|[{}]\s*$|^\s*(#include\b|import .+ from |from \w+ import )|\b(function|def|class|void|int)\s+\w+\s*[({:]|\b(const|let|var)\s+\w+\s*=|\bSELECT\b.+\bFROM\b|\b(npm|npx|pip|git) \w+|\.\w{2,4}:\d+|\w+\.(js|jsx|ts|tsx|py|java|cs|cpp|ino|php|rb|rs|sh|ps1|json|ya?ml|css|html|sql)\b/m;
const PROGRAMMING_PATTERN =
  /\b(programmier\w*|programming|coding|quellcode|source code|debug\w*|refactor\w*|refaktor\w*|compiler\w*|kompilier\w*|stack ?trace|syntaxfehler|syntax error|regex|regul[aä]re[rn]? ausdr[uü]ck\w*|javascript|typescript|python-?(skript|script|code|programm)?|node\.?js|react|html|css|sql|php|arduino|esp32|esp8266|micropython|powershell|bash|shell-?s[ck]ript\w*|skript|script|algorithmus|algorithm|unit-?tests?)\b|\b(c\+\+|c#)|(?<!(qr|bar|strich|post|zip|dress|area|pin|t[uü]r|zugangs|gutschein|rabatt|morse)[- ]?)\bcode\b/i;

// Tasks that need reasoning or longer writing, in English and German. The
// lookarounds are word boundaries that also know umlauts.
const DEMANDING_PATTERN =
  /(?<![\wäöüß])(program\w*|script|skript|funktion|bug|debug\w*|fehler\w*|error|analy[sz]\w*|erkl[aä]r\w*|explain\w*|vergleich\w*|compare|schreib\w*|write|verfass\w*|formulier\w*|[uü]bersetz\w*|translate|zusammenfass\w*|fass\w*|summar\w*|plan\w*|entw[iu]rf\w*|draft|konzept\w*|warum|wieso|weshalb|why|beweis\w*|proof|prove|schritt f[uü]r schritt|step by step|ausf[uü]hrlich|detail\w*|review|refactor\w*|optimier\w*|optimi[sz]e)(?![\wäöüß])/i;

// Questions about something current, which only a web search can answer
const CURRENT_PATTERN =
  /(?<![\wäöüß])(internet|im netz|im web|online|google\w*|aktuell\w*|neu?este\w*|heute|heutige\w*|gestern|derzeit\w*|momentan\w*|nachrichten|schlagzeilen|news|wetter\w*|preis\w*|kostet|kurs|aktie\w*|börse\w*|spielstand|öffnungszeiten|bundeskanzler\w*|präsident\w*|wann (kommt|erscheint|startet)|202[5-9]|latest|newest|current\w*|today|yesterday|weather|price|stock|score|web search|search the web|look up)(?![\wäöüß])/i;

/**
 * A message may start with /claude, /gemini, /chatgpt or /code to pick by hand
 * who answers.
 */
export function parseProviderCommand(message: string): {
  route?: Route;
  text: string;
} {
  const match = /^\s*\/(claude|gemini|chatgpt|gpt|code)\b[ \t]*/i.exec(message);

  if (!match) {
    return { text: message };
  }

  const command = match[1].toLowerCase();

  return {
    route: command.endsWith("gpt") ? "openai" : (command as Route),
    text: message.slice(match[0].length),
  };
}

/**
 * Whether a message is about programming.
 */
export function isProgramming(message: string): boolean {
  return CODE_SYNTAX_PATTERN.test(message) || PROGRAMMING_PATTERN.test(message);
}

/**
 * Whether a message asks for something current.
 */
export function needsWebSearch(message: string): boolean {
  return CURRENT_PATTERN.test(message);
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
 * Pick who answers a message in automatic mode.
 *
 * @param useCode Whether programming goes to the stronger model
 * @param useWebSearch Whether the web may be searched. Google's search is free
 * up to a daily limit, so it comes first.
 */
export function pickRoute(
  message: string,
  useCode = true,
  useWebSearch = true,
): Route {
  if (isProgramming(message)) {
    return useCode ? "code" : "claude";
  }

  if (useWebSearch && needsWebSearch(message)) {
    return "gemini";
  }

  return isDemanding(message) ? "claude" : "gemini";
}

/**
 * The provider behind a route
 */
export function getRouteProvider(route: Route): ChatProvider {
  return route === "code" ? "claude" : route;
}

/**
 * Who steps in, in this order, if the first choice fails or has no key
 */
export function getFallbackRoutes(route: Route): Route[] {
  switch (route) {
    case "code":
      return ["claude", "openai", "gemini"];
    case "claude":
      return ["openai", "gemini"];
    case "gemini":
      return ["claude", "openai"];
    default:
      return ["claude", "gemini"];
  }
}
