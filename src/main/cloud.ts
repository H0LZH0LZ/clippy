import { safeStorage, shell, WebContents } from "electron";
import Store from "electron-store";

import { IpcMessages } from "../ipc-messages";
import {
  ChatProvider,
  PROVIDER_LABELS,
  SettingsState,
  getActiveProvider,
  isAutoModeActive,
} from "../sharedState";
import {
  Route,
  getFallbackRoutes,
  getRouteProvider,
  parseProviderCommand,
  pickRoute,
} from "../router";
import { getWebSearchQuery, getWebSearchUrl } from "../web-search";
import { AUTO_MODEL, getRecommendedModels, getSelectedModel } from "../models";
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
  isModelAvailable,
  markModelUnavailable,
  resetModelAvailability,
} from "./gemini-models";
import { getStateManager } from "./state";
import { Language, translate, withAnswerLanguage } from "../i18n";

const MAX_OUTPUT_TOKENS = 4096;
// Code is longer, and the thinking of the stronger model counts as well
const MAX_CODE_OUTPUT_TOKENS = 32000;
// Short tasks like naming a chat
const BACKGROUND_OUTPUT_TOKENS = 2000;
const BACKGROUND_TIMEOUT = 30 * 1000;
const MODEL_CACHE_MS = 10 * 60 * 1000;
const MAX_LISTED_MODELS = 200;
// Gemini lists many models that cannot hold a text chat
const GEMINI_NON_CHAT =
  /embedding|imagen|image|tts|audio|live|veo|aqa|robotics|computer-use/i;

type CredentialStore = Partial<Record<ChatProvider, string>>;

type Attempt = { route: Route; model: string };

type StreamParams = {
  apiKey: string;
  model: string;
  maxTokens: number;
  systemPrompt: string;
  messages: CloudChatMessage[];
  signal: AbortSignal;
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
  // Decrypted once at the start, the keychain only answers asynchronously
  private apiKeys: CredentialStore = {};
  private requests = new Map<string, AbortController>();
  private modelCache: Partial<
    Record<ChatProvider, { models: CloudModel[]; fetchedAt: number }>
  > = {};

  public hasApiKey(provider: ChatProvider): boolean {
    return !!this.getApiKey(provider);
  }

  /**
   * Reads the saved keys. Has to be done before anything asks for them.
   */
  public async loadApiKeys() {
    for (const provider of ["claude", "gemini", "openai"] as const) {
      const encrypted = this.store.get(provider);

      if (!encrypted) {
        continue;
      }

      try {
        const { result, shouldReEncrypt } =
          await safeStorage.decryptStringAsync(
            Buffer.from(encrypted, "base64"),
          );

        this.apiKeys[provider] = result;

        if (shouldReEncrypt) {
          await this.saveApiKey(provider, result);
        }
      } catch (error) {
        getLogger().warn(`Cloud: Could not decrypt the key for ${provider}`);
      }
    }
  }

  private async saveApiKey(provider: ChatProvider, apiKey: string) {
    const encrypted = await safeStorage.encryptStringAsync(apiKey);

    this.store.set(provider, encrypted.toString("base64"));
  }

  public async setApiKey(
    provider: ChatProvider,
    apiKey: string,
  ): Promise<CloudKeyResult> {
    const trimmed = (apiKey || "").trim();

    if (!trimmed) {
      this.clearApiKey(provider);
      return { ok: false, persisted: false };
    }

    let persisted = false;

    if (await safeStorage.isAsyncEncryptionAvailable()) {
      await this.saveApiKey(provider, trimmed);
      persisted = true;
    } else {
      // Without a keychain we refuse to write the key to disk in plain text
      // and only keep it until the app quits.
      this.store.delete(provider);
    }

    this.apiKeys[provider] = trimmed;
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
    delete this.apiKeys[provider];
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

    // 1. Something current: the models do not know it, but the web does
    if (settings.useWebSearch !== false) {
      const query = getWebSearchQuery(
        messages
          .filter((message) => message.role === "user")
          .map((message) => message.content)
          .reverse(),
      );

      if (query) {
        return this.searchWeb(query);
      }
    }

    // 2. A leading /claude, /gemini, /chatgpt or /code picks who answers this message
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

    // 3. Otherwise automatic mode decides, or the selected provider answers
    const isAuto = isAutoModeActive(settings);
    const route: Route =
      command.route ||
      (isAuto
        ? pickRoute(last.content, settings.useClaudeCode !== false)
        : getActiveProvider(settings)!);
    // In automatic mode another one steps in if the first choice fails
    const routes: Route[] =
      isAuto && !command.route
        ? [route, ...getFallbackRoutes(route)].filter((candidate) =>
            hasKey(getRouteProvider(candidate)),
          )
        : [route];
    const attempts = routes.flatMap((candidate): Attempt[] =>
      this.getModels(settings, candidate).map((model) => ({
        route: candidate,
        model,
      })),
    );

    const controller = new AbortController();
    this.requests.set(request.requestUUID, controller);

    let lastError = "";
    // Its other models would fail for the same reason
    let failedRoute: Route | undefined;

    try {
      for (const attempt of attempts) {
        if (attempt.route === failedRoute) {
          continue;
        }

        const candidate = getRouteProvider(attempt.route);
        let text = "";

        const params: StreamParams = {
          apiKey: this.getApiKey(candidate)!,
          model: attempt.model,
          maxTokens:
            attempt.route === "code"
              ? MAX_CODE_OUTPUT_TOKENS
              : MAX_OUTPUT_TOKENS,
          systemPrompt: withAnswerLanguage(
            request.systemPrompt,
            settings.language,
          ),
          messages,
          signal: controller.signal,
          onText: (chunk: string) => {
            if (chunk && !sender.isDestroyed()) {
              text += chunk;
              sender.send(IpcMessages.CLOUD_CHUNK, request.requestUUID, chunk);
            }
          },
        };

        try {
          if (candidate === "gemini") {
            await streamGemini(params);
          } else if (candidate === "openai") {
            await streamOpenAi(params);
          } else {
            await streamClaude(params);
          }

          return {
            ok: true,
            text,
            provider: candidate,
            model: this.getModelLabel(candidate, params.model),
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

          // Google has a limit per model, the others one per account
          if (candidate !== "gemini" && status !== 404) {
            failedRoute = attempt.route;
          }

          // Part of an answer is already on screen: do not start over
          if (text) {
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
   * Open the search in the browser and say so in the chat
   */
  private async searchWeb(query: string): Promise<CloudPromptResult> {
    const { language } = getStateManager().store.get("settings");
    const url = getWebSearchUrl(query);

    try {
      await shell.openExternal(url);
    } catch (error) {
      getLogger().warn("Web search: could not open the browser", error);

      return { ok: false, error: translate(language, "error.noBrowser") };
    }

    return {
      ok: true,
      text: translate(language, "chat.webSearch", {
        // Brackets and backslashes would end the Markdown link
        link: `[${query.replace(/[[\]\\]/g, " ")}](${url.replace(/[()]/g, (c) => (c === "(" ? "%28" : "%29"))})`,
      }),
    };
  }

  /**
   * Ask the recommended, cheap model of a provider something in the background
   */
  public async complete(
    provider: ChatProvider,
    systemPrompt: string,
    content: string,
  ): Promise<string> {
    const recommended = getRecommendedModels(
      provider,
      this.modelCache[provider]?.models.map((model) => model.id),
    );
    const models =
      provider === "gemini"
        ? recommended.filter(isModelAvailable)
        : recommended;
    const stream = {
      claude: streamClaude,
      gemini: streamGemini,
      openai: streamOpenAi,
    }[provider];
    let lastError: unknown = new Error("No model available");

    for (const model of models) {
      let text = "";

      try {
        await stream({
          apiKey: this.getApiKey(provider)!,
          model,
          // Includes what the model thinks before it answers
          maxTokens: BACKGROUND_OUTPUT_TOKENS,
          systemPrompt,
          messages: [{ role: "user", content }],
          signal: AbortSignal.timeout(BACKGROUND_TIMEOUT),
          onText: (chunk) => (text += chunk),
        });

        return text;
      } catch (error) {
        lastError = error;

        // Only another model can help if this one does not exist
        if ((error as { status?: number })?.status !== 404) {
          break;
        }
      }
    }

    throw new Error(describeError(lastError));
  }

  /**
   * The models to try for a route, in this order
   */
  private getModels(settings: SettingsState, route: Route): string[] {
    const selected = getSelectedModel(settings, route);
    const listed = this.modelCache[getRouteProvider(route)]?.models;
    const recommended = getRecommendedModels(
      route,
      listed?.map((model) => model.id),
    );

    if (route !== "gemini") {
      return selected === AUTO_MODEL ? recommended : [selected];
    }

    // Google lists models that it refuses to some accounts, so the recommended
    // ones step in for a selected model as well
    const models =
      selected === AUTO_MODEL
        ? recommended
        : [selected, ...recommended.filter((model) => model !== selected)];
    const available = models.filter(isModelAvailable);

    return available.length > 0 ? available : models;
  }

  /**
   * The selected model is not offered to the account: choose automatically
   */
  private replaceGeminiModel(model: string) {
    const store = getStateManager().store;

    if (store.get("settings").geminiModel === model) {
      getLogger().info(`Cloud: ${model} is not available, choosing another`);
      store.set("settings.geminiModel", AUTO_MODEL);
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
    return this.apiKeys[provider];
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

// The libraries of the providers are large, so they are only loaded when they
// are needed
async function streamClaude(params: StreamParams) {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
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

async function streamGemini(params: StreamParams) {
  const { GoogleGenAI } = await import("@google/genai");
  const client = new GoogleGenAI({ apiKey: params.apiKey });
  const stream = await client.models.generateContentStream({
    model: params.model,
    contents: params.messages.map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }],
    })),
    config: {
      systemInstruction: params.systemPrompt,
      maxOutputTokens: params.maxTokens,
      abortSignal: params.signal,
    },
  });

  for await (const chunk of stream) {
    if (params.signal.aborted) {
      break;
    }

    params.onText(chunk.text || "");
  }
}

async function listClaudeModels(apiKey: string): Promise<CloudModel[]> {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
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
  const { GoogleGenAI } = await import("@google/genai");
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
