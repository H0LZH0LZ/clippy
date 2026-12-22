import { safeStorage, WebContents } from "electron";
import Store from "electron-store";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";

import { IpcMessages } from "../ipc-messages";
import {
  ChatProvider,
  DEFAULT_CLAUDE_CODE_MODEL,
  DEFAULT_CLAUDE_MODEL,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_MODEL,
  PROVIDER_LABELS,
  getActiveProvider,
  isAutoModeActive,
} from "../sharedState";
import {
  Route,
  getFallbackRoutes,
  getRouteProvider,
  needsWebSearch,
  parseProviderCommand,
  pickRoute,
} from "../router";
import {
  CloudChatMessage,
  CloudKeyResult,
  CloudModel,
  CloudModelsResult,
  CloudPromptRequest,
  CloudPromptResult,
} from "../types/interfaces";
import { getLogger } from "./logger";
import { listOpenAiModels, streamOpenAi } from "./openai";
import {
  REPLACEMENT_GEMINI_MODEL,
  canSearchAnytime,
  countSearch,
  getSearchModels,
  getSearchUsage,
  isModelAvailable,
  markModelUnavailable,
  markNeedsBilling,
  resetModelAvailability,
} from "./search-limit";
import { getStateManager } from "./state";
import { Language, translate, withAnswerLanguage } from "../i18n";

const MAX_OUTPUT_TOKENS = 4096;
// Code is longer, and the thinking of the stronger model counts as well
const MAX_CODE_OUTPUT_TOKENS = 32000;
// Room for the search queries as well
const MAX_SEARCH_OUTPUT_TOKENS = 8192;
const MAX_SOURCES = 5;
const MODEL_CACHE_MS = 10 * 60 * 1000;
const MAX_LISTED_MODELS = 200;
// Gemini lists many models that cannot hold a text chat
const GEMINI_NON_CHAT =
  /embedding|imagen|image|tts|audio|live|veo|aqa|robotics|computer-use/i;

type CredentialStore = Partial<Record<ChatProvider, string>>;

type Attempt = { route: Route; model: string; webSearch: boolean };

type StreamParams = {
  apiKey: string;
  model: string;
  maxTokens: number;
  systemPrompt: string;
  messages: CloudChatMessage[];
  signal: AbortSignal;
  webSearch: boolean;
  language?: Language;
  onText: (text: string) => void;
};

/**
 * Talks to hosted models (Claude, Gemini, ChatGPT) on behalf of the renderer.
 *
 * API keys stay in the main process. They are encrypted with the operating
 * system's keychain through Electron's safeStorage and are never sent to the
 * renderer, which only learns whether a key is present.
 */
export class CloudManager {
  private store = new Store<CredentialStore>({ name: "credentials" });
  private sessionKeys: CredentialStore = {};
  private requests = new Map<string, AbortController>();
  private modelCache: Partial<
    Record<ChatProvider, { models: CloudModel[]; fetchedAt: number }>
  > = {};

  public hasApiKey(provider: ChatProvider): boolean {
    return !!this.getApiKey(provider);
  }

  public setApiKey(provider: ChatProvider, apiKey: string): CloudKeyResult {
    const trimmed = (apiKey || "").trim();

    if (!trimmed) {
      this.clearApiKey(provider);
      return { ok: false, persisted: false };
    }

    let persisted = false;

    if (safeStorage.isEncryptionAvailable()) {
      const encrypted = safeStorage.encryptString(trimmed).toString("base64");
      this.store.set(provider, encrypted);
      delete this.sessionKeys[provider];
      persisted = true;
    } else {
      // Without a keychain we refuse to write the key to disk in plain text
      // and only keep it until the app quits.
      this.sessionKeys[provider] = trimmed;
      this.store.delete(provider);
    }

    delete this.modelCache[provider];

    if (provider === "gemini") {
      resetModelAvailability();
    }

    this.syncKeyState();
    getLogger().info(`Cloud: API key set for ${provider}`, { persisted });

    return { ok: true, persisted };
  }

  public clearApiKey(provider: ChatProvider) {
    this.store.delete(provider);
    delete this.sessionKeys[provider];
    delete this.modelCache[provider];
    this.syncKeyState();
    getLogger().info(`Cloud: API key removed for ${provider}`);
  }

  /**
   * The models the saved key can use, straight from the provider, so new
   * models show up without an app update. Cached briefly to keep the
   * settings snappy.
   */
  public async listModels(provider: ChatProvider): Promise<CloudModelsResult> {
    const apiKey = this.getApiKey(provider);

    if (!apiKey) {
      return { ok: false, models: [] };
    }

    const cached = this.modelCache[provider];

    if (cached && Date.now() - cached.fetchedAt < MODEL_CACHE_MS) {
      return { ok: true, models: cached.models };
    }

    try {
      const models =
        provider === "claude"
          ? await listClaudeModels(apiKey)
          : provider === "gemini"
            ? await listGeminiModels(apiKey)
            : await listOpenAiModels(apiKey, MAX_LISTED_MODELS);

      this.modelCache[provider] = { models, fetchedAt: Date.now() };

      return { ok: true, models };
    } catch (error) {
      const language = getStateManager().store.get("settings").language;
      const message = describeError(error, language);
      getLogger().warn(`Cloud: could not list ${provider} models`, message);

      return { ok: false, models: [], error: message };
    }
  }

  public abort(requestUUID: string) {
    this.requests.get(requestUUID)?.abort();
  }

  public async prompt(
    sender: WebContents,
    request: CloudPromptRequest,
  ): Promise<CloudPromptResult> {
    const stored = getStateManager().store.get("settings");
    const settings = {
      ...stored,
      hasClaudeKey: this.hasApiKey("claude"),
      hasGeminiKey: this.hasApiKey("gemini"),
      hasOpenaiKey: this.hasApiKey("openai"),
    };
    const hasKey = (provider: ChatProvider) => this.hasApiKey(provider);
    const messages = normalizeMessages(request.messages);
    const last = messages[messages.length - 1];

    if (!getActiveProvider(settings) || !last || last.role !== "user") {
      return {
        ok: false,
        error: translate(settings.language, "error.noKey"),
      };
    }

    // 1. A leading /claude, /gemini, /chatgpt or /code picks who answers this message
    const command = parseProviderCommand(last.content);

    if (command.route && !hasKey(getRouteProvider(command.route))) {
      return {
        ok: false,
        error: translate(settings.language, "error.noKeyFor", {
          provider: PROVIDER_LABELS[getRouteProvider(command.route)],
        }),
      };
    }

    if (command.route && command.text.trim()) {
      last.content = command.text;
    }

    // 2. Otherwise automatic mode decides, or the selected provider answers
    const isAuto = isAutoModeActive(settings);
    // Only Google's search is free, so nobody else searches
    const useWebSearch = settings.useWebSearch !== false && hasKey("gemini");
    const route: Route =
      command.route ||
      (isAuto
        ? pickRoute(
            last.content,
            settings.useClaudeCode !== false,
            useWebSearch,
          )
        : getActiveProvider(settings)!);
    // In automatic mode another one steps in if the first choice fails
    const routes: Route[] =
      isAuto && !command.route
        ? [route, ...getFallbackRoutes(route)].filter((candidate) =>
            hasKey(getRouteProvider(candidate)),
          )
        : [route];
    const needsSearch = useWebSearch && needsWebSearch(last.content);

    // Nobody else searches, and an answer without a search would be outdated
    const isSearchOnly = needsSearch && routes[0] === "gemini";

    if (isSearchOnly) {
      routes.splice(1);
    }

    const attempts = routes.flatMap((candidate): Attempt[] => {
      if (candidate === "openai") {
        return [
          {
            route: candidate,
            model: settings.openaiModel || DEFAULT_OPENAI_MODEL,
            webSearch: false,
          },
        ];
      }

      if (candidate !== "gemini") {
        return [
          {
            route: candidate,
            model:
              candidate === "code"
                ? settings.claudeCodeModel || DEFAULT_CLAUDE_CODE_MODEL
                : settings.claudeModel || DEFAULT_CLAUDE_MODEL,
            webSearch: false,
          },
        ];
      }

      const model = settings.geminiModel || DEFAULT_GEMINI_MODEL;

      // Several models are tried, because Google does not offer each one to
      // every account
      if (needsSearch) {
        return getSearchModels(model).map((searchModel) => ({
          route: candidate,
          model: searchModel,
          webSearch: true,
        }));
      }

      const plain = [model, REPLACEMENT_GEMINI_MODEL]
        .filter((name, index, all) => all.indexOf(name) === index)
        .filter(isModelAvailable)
        .map((name) => ({ route: candidate, model: name, webSearch: false }));

      return useWebSearch && canSearchAnytime(model)
        ? [{ route: candidate, model, webSearch: true }, ...plain]
        : plain;
    });

    const controller = new AbortController();
    this.requests.set(request.requestUUID, controller);

    let lastError = isSearchOnly
      ? describeSearchLimit(settings.language)
      : "";

    try {
      for (const attempt of attempts) {
        const candidate = getRouteProvider(attempt.route);
        let hasSentText = false;

        const params: StreamParams = {
          apiKey: this.getApiKey(candidate)!,
          model: attempt.model,
          maxTokens:
            attempt.route === "code"
              ? MAX_CODE_OUTPUT_TOKENS
              : attempt.webSearch
                ? MAX_SEARCH_OUTPUT_TOKENS
                : MAX_OUTPUT_TOKENS,
          systemPrompt: withAnswerLanguage(
            request.systemPrompt,
            settings.language,
          ),
          messages,
          signal: controller.signal,
          webSearch: attempt.webSearch,
          language: settings.language,
          onText: (text: string) => {
            if (text && !sender.isDestroyed()) {
              hasSentText = true;
              sender.send(IpcMessages.CLOUD_CHUNK, request.requestUUID, text);
            }
          },
        };

        try {
          let searchSuggestions: string | undefined;

          if (candidate === "gemini") {
            // Shows that Clippy is searching
            if (attempt.webSearch && needsSearch && !sender.isDestroyed()) {
              sender.send(IpcMessages.CLOUD_CHUNK, request.requestUUID, null);
            }

            searchSuggestions = await streamGemini(params);
          } else if (candidate === "openai") {
            await streamOpenAi(params);
          } else {
            await streamClaude(params);
          }

          return {
            ok: true,
            provider: candidate,
            model: this.getModelLabel(candidate, params.model),
            searchSuggestions,
          };
        } catch (error) {
          if (controller.signal.aborted) {
            return { ok: false, aborted: true, provider: candidate };
          }

          lastError = describeError(error, settings.language);
          getLogger().warn(
            `Cloud: ${PROVIDER_LABELS[candidate]} request failed`,
            lastError,
          );

          const { status } = (error || {}) as { status?: number };

          if (candidate === "gemini" && status === 404) {
            markModelUnavailable(attempt.model);
            this.replaceGeminiModel(attempt.model);
          }

          if (isSearchOnly && !hasSentText) {
            if (status === 429 || status === 403) {
              markNeedsBilling(attempt.model);
            }

            if (status === 429 || status === 403 || status === 404) {
              lastError = describeSearchLimit(settings.language);
            }
          }

          // Part of an answer is already on screen: do not start over
          if (hasSentText) {
            break;
          }
        }
      }

      return { ok: false, error: lastError };
    } finally {
      this.requests.delete(request.requestUUID);
    }
  }

  /**
   * The selected model is not offered to the account: select the one Google
   * recommends instead
   */
  private replaceGeminiModel(model: string) {
    const store = getStateManager().store;

    if (store.get("settings").geminiModel === model) {
      getLogger().info(`Cloud: ${model} is not available, changing the model`);
      store.set("settings.geminiModel", REPLACEMENT_GEMINI_MODEL);
    }
  }

  /**
   * The display name of a model if the provider's list has been loaded,
   * otherwise its id.
   */
  private getModelLabel(provider: ChatProvider, modelId: string): string {
    const known = this.modelCache[provider]?.models.find(
      (model) => model.id === modelId,
    );

    return known?.label || modelId;
  }

  private getApiKey(provider: ChatProvider): string | undefined {
    if (this.sessionKeys[provider]) {
      return this.sessionKeys[provider];
    }

    const encrypted = this.store.get(provider);

    if (!encrypted) {
      return undefined;
    }

    try {
      if (!safeStorage.isEncryptionAvailable()) {
        return undefined;
      }

      return safeStorage.decryptString(Buffer.from(encrypted, "base64"));
    } catch (error) {
      getLogger().warn(`Cloud: Could not decrypt the key for ${provider}`);
      return undefined;
    }
  }

  private syncKeyState() {
    const store = getStateManager().store;
    const settings = {
      ...store.get("settings"),
      hasClaudeKey: this.hasApiKey("claude"),
      hasGeminiKey: this.hasApiKey("gemini"),
      hasOpenaiKey: this.hasApiKey("openai"),
    };

    // Keep the selection on a provider that can actually answer
    settings.provider = getActiveProvider(settings) || settings.provider;

    store.set("settings", settings);
  }
}

async function streamClaude(params: StreamParams) {
  const client = new Anthropic({ apiKey: params.apiKey });
  const stream = client.messages.stream(
    {
      model: params.model,
      max_tokens: params.maxTokens,
      system: params.systemPrompt,
      messages: params.messages,
    },
    { signal: params.signal },
  );

  stream.on("text", (text) => params.onText(text));

  const message = await stream.finalMessage();

  // Declined by the provider's safety check. In automatic mode the next one
  // gets a chance to answer.
  if (message.stop_reason === "refusal") {
    throw new Error("Claude declined to answer this message.");
  }
}

/**
 * Why there is no free search at the moment
 */
function describeSearchLimit(language?: Language): string {
  const { period, needsBilling } = getSearchUsage();

  if (needsBilling) {
    return translate(language, "error.searchNeedsBilling");
  }

  return translate(
    language,
    period === "day" ? "error.searchLimit" : "error.searchLimitMonth",
  );
}

function withWebSearchRules(systemPrompt: string): string {
  // Local date as YYYY-MM-DD
  const today = new Date().toLocaleDateString("sv-SE");

  return `${systemPrompt}\n\nToday is ${today}. You can search the web. Do so when the answer depends on current information or when the user asks you to, and never claim that you have no access to the internet. Do not announce a search. Sources are listed below your answer automatically, so do not list them yourself.`;
}

/**
 * The cited pages as a line of Markdown links
 */
function formatSources(
  sources: Map<string, string>,
  language?: Language,
): string {
  const links = [...sources]
    .filter(([url]) => /^https?:\/\//i.test(url))
    .slice(0, MAX_SOURCES)
    .map(([url, title]) => {
      const label = title.replace(/[[\]\\\n]/g, " ").trim();
      const target = url.replace(/[()\s<>]/g, encodeURIComponent);

      return `[${label}](${target.replace(/\(/g, "%28").replace(/\)/g, "%29")})`;
    });

  return `\n\n${translate(language, "chat.sources")} ${links.join(" · ")}`;
}

/**
 * @returns The search suggestions that Google requires to be shown along with
 * an answer from its search
 */
async function streamGemini(params: StreamParams): Promise<string | undefined> {
  const client = new GoogleGenAI({ apiKey: params.apiKey });
  const stream = await client.models.generateContentStream({
    model: params.model,
    contents: params.messages.map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }],
    })),
    config: {
      systemInstruction: params.webSearch
        ? withWebSearchRules(params.systemPrompt)
        : params.systemPrompt,
      maxOutputTokens: params.maxTokens,
      abortSignal: params.signal,
      ...(params.webSearch ? { tools: [{ googleSearch: {} }] } : {}),
    },
  });
  const sources = new Map<string, string>();
  let searchSuggestions: string | undefined;

  let queries = 0;

  for await (const chunk of stream) {
    if (params.signal.aborted) {
      break;
    }

    params.onText(chunk.text || "");

    const grounding = chunk.candidates?.[0]?.groundingMetadata;

    queries = Math.max(
      queries,
      (grounding?.webSearchQueries || []).length,
      grounding?.searchEntryPoint ? 1 : 0,
    );

    searchSuggestions =
      grounding?.searchEntryPoint?.renderedContent || searchSuggestions;

    for (const { web } of grounding?.groundingChunks || []) {
      if (web?.uri) {
        sources.set(web.uri, web.title || web.domain || web.uri);
      }
    }
  }

  if (queries > 0) {
    countSearch(params.model, queries);
  }

  if (sources.size > 0 && !params.signal.aborted) {
    params.onText(formatSources(sources, params.language));
  }

  return searchSuggestions;
}

async function listClaudeModels(apiKey: string): Promise<CloudModel[]> {
  const client = new Anthropic({ apiKey });
  const found: Array<CloudModel & { createdAt: string }> = [];

  for await (const model of client.models.list({ limit: 100 })) {
    found.push({
      id: model.id,
      label: model.display_name || model.id,
      createdAt: model.created_at || "",
    });

    if (found.length >= MAX_LISTED_MODELS) {
      break;
    }
  }

  // Newest first
  found.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return found.map(({ id, label }) => ({ id, label }));
}

async function listGeminiModels(apiKey: string): Promise<CloudModel[]> {
  const client = new GoogleGenAI({ apiKey });
  const pager = await client.models.list({ config: { pageSize: 100 } });
  const found: CloudModel[] = [];

  for await (const model of pager) {
    const id = (model.name || "").replace(/^models\//, "");
    const canChat = (model.supportedActions || []).includes("generateContent");

    if (id.startsWith("gemini") && canChat && !GEMINI_NON_CHAT.test(id)) {
      found.push({ id, label: model.displayName || id });
    }

    if (found.length >= MAX_LISTED_MODELS) {
      break;
    }
  }

  // Higher version numbers first
  found.sort((a, b) => b.id.localeCompare(a.id, undefined, { numeric: true }));

  return found;
}

/**
 * Both APIs expect a conversation that starts with the user and has no empty
 * turns. Claude additionally wants strictly alternating roles, so consecutive
 * messages from the same side are merged.
 */
export function normalizeMessages(
  messages: CloudChatMessage[],
): CloudChatMessage[] {
  const result: CloudChatMessage[] = [];

  for (const message of messages) {
    const content = (message.content || "").trim();

    if (!content) {
      continue;
    }

    const previous = result[result.length - 1];

    if (!previous && message.role !== "user") {
      continue;
    }

    if (previous && previous.role === message.role) {
      previous.content = `${previous.content}\n\n${content}`;
    } else {
      result.push({ role: message.role, content });
    }
  }

  return result;
}

function describeError(error: unknown, language?: Language): string {
  const { status, code } = (error || {}) as {
    status?: number;
    code?: string;
  };
  const message = error instanceof Error ? error.message : String(error);

  if (status === 401 || status === 403) {
    return translate(language, "error.keyRejected");
  }

  if (status === 404) {
    return translate(language, "error.modelNotFound", { message });
  }

  // OpenAI reports an account without credit as a rate limit
  if (/credit_balance|insufficient_quota/.test(String(code))) {
    return translate(language, "error.noCredit");
  }

  if (status === 429) {
    return translate(language, "error.rateLimit");
  }

  return message;
}

let _cloudManager: CloudManager | null = null;

export function getCloudManager() {
  if (!_cloudManager) {
    _cloudManager = new CloudManager();
  }

  return _cloudManager;
}
