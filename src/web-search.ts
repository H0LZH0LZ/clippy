import { isDemanding, isProgramming } from "./router";

/**
 * Decides which messages are better answered by a web search. The models know
 * nothing about today, so Clippy opens the search in the browser instead.
 */

// "/google Wetter", "Google mal ...", "Suche im Internet nach ..."
const COMMAND_PATTERN = /^\s*\/google\b\s*/i;
const REQUEST_PATTERN =
  /^\s*(?:und\s+|and\s+|bitte\s+|please\s+|kannst du\s+|can you\s+)*(?:(?:mir\s+|mal\s+|bitte\s+)*(?:google|googel|googl)(?:\s+(?:mal|bitte|doch|nach|for|mir))*|such\w*(?:\s+(?:mal|bitte|doch|mir))*\s+(?:im|in|bei|auf)\s+(?:dem\s+)?(?:internet|netz|web|google)(?:\s+(?:nach|mal|bitte))*|search\s+(?:the\s+)?(?:web|internet|google|online)(?:\s+for)?)(?![\wäöüß])[\s:,]*/i;
// "Suche nach ... im Internet"
const TRAILING_REQUEST_PATTERN =
  /^\s*(?:such\w*|search)(?:\s+(?:mal|bitte|mir))*\s+(?:nach\s+|for\s+)?(.+?)\s+(?:im internet|im netz|im web|bei google|online|on the web|on google)\s*[.!?]*$/i;

// Topics that change all the time
const CURRENT_PATTERN =
  /(?<![\wäöüß])(\w*wetter\w*|regnet es|schneit es|nachrichten|schlagzeilen|news|aktuell\w*|neu?este\w*|aktienkurs\w*|aktie\w*|börse\w*|wechselkurs\w*|benzinpreis\w*|strompreis\w*|goldpreis\w*|(?:was|wie ?viel) kostet|spielstand|spielt heute|öffnungszeiten|hat \w+ (?:heute|gerade) (?:offen|geöffnet)|wann (?:kommt|erscheint|startet)|wer ist (?:gerade|derzeit)|weather|headlines|latest|stock price|exchange rate|opening hours|how much (?:is|does)|who is currently)(?![\wäöüß])/i;

// What is left of "Such im Internet nach möglichen Ergebnissen"
const EMPTY_TOPIC =
  /^(?:(?:nach|for|möglichen?|passenden?|weiteren?|mehr|den|die|das|dem|dazu|danach|darüber|davon|it|that|this|more|about)\s*|(?:ergebnis\w*|informationen|infos|antworten|results?|information)\s*)*[.!?]*$/i;

/**
 * What to search the web for, or undefined if a model should answer
 *
 * @param questions The user's messages, latest first
 */
export function getWebSearchQuery(questions: string[]): string | undefined {
  const question = (questions[0] || "").trim();
  const topic = getRequestedTopic(question);

  if (topic !== undefined) {
    // "Such im Internet danach" means the question before
    return EMPTY_TOPIC.test(topic) ? clean(questions[1] || "") : clean(topic);
  }

  if (
    CURRENT_PATTERN.test(question) &&
    !question.startsWith("/") &&
    !isProgramming(question) &&
    !isDemanding(question)
  ) {
    return clean(question);
  }

  return undefined;
}

function getRequestedTopic(question: string): string | undefined {
  for (const pattern of [COMMAND_PATTERN, REQUEST_PATTERN]) {
    if (pattern.test(question)) {
      return question.replace(pattern, "").trim();
    }
  }

  return TRAILING_REQUEST_PATTERN.exec(question)?.[1];
}

function clean(text: string): string | undefined {
  const query = text
    .replace(COMMAND_PATTERN, "")
    .replace(/\s+/g, " ")
    .replace(/[\s.!]+$/, "")
    .trim()
    .slice(0, 300);

  return query || undefined;
}

export function getWebSearchUrl(query: string): string {
  return `https://www.google.com/search?${new URLSearchParams({ q: query })}`;
}
