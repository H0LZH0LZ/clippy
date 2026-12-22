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
  PROVIDER_LABELS,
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
import {
  CloudChatMessage,
  CloudKeyResult,
  CloudModel,
  CloudModelsResult,
  CloudPromptRequest,
  CloudPromptResult,
} from "../types/interfaces";
import { getLogger } from "./logger";
import { getStateManager } from "./state";
import { Language, translate, withAnswerLanguage } from "../i18n";

const MAX_OUTPUT_TOKENS = 4096;
// Code is longer, and the thinking of the stronger model counts as well
const MAX_CODE_OUTPUT_TOKENS = 32000;
const MODEL_CACHE_MS = 10 * 60 * 1000;
const MAX_LISTED_MODELS = 200;
// Gemini lists many models that cannot hold a text chat
const GEMINI_NON_CHAT =
  /embedding|imagen|image|tts|audio|live|veo|aqa|robotics|computer-use/i;

type CredentialStore = Partial<Record<ChatProvider, string>>;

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
 * Talks to hosted models (Claude, Gemini) on behalf of the renderer.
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
          : await listGeminiModels(apiKey);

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

    // 1. A leading /claude, /gemini or /code picks who answers this message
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
    const route: Route =
      command.route ||
      (isAuto
        ? pickRoute(last.content, settings.useClaudeCode !== false)
        : getActiveProvider(settings)!);
    // In automatic mode another one steps in if the first choice fails
    const routes: Route[] =
      isAuto && !command.route ? [route, ...getFallbackRoutes(route)] : [route];
    const models: Record<Route, string> = {
      claude: settings.claudeModel || DEFAULT_CLAUDE_MODEL,
      code: settings.claudeCodeModel || DEFAULT_CLAUDE_CODE_MODEL,
      gemini: settings.geminiModel || DEFAULT_GEMINI_MODEL,
    };

    const controller = new AbortController();
    this.requests.set(request.requestUUID, controller);

    let lastError = "";

    try {
      for (const candidateRoute of routes) {
        const candidate = getRouteProvider(candidateRoute);
        let hasSentText = false;

        const params: StreamParams = {
          apiKey: this.getApiKey(candidate)!,
          model: models[candidateRoute],
          maxTokens:
            candidateRoute === "code"
              ? MAX_CODE_OUTPUT_TOKENS
              : MAX_OUTPUT_TOKENS,
          systemPrompt: withAnswerLanguage(
            request.systemPrompt,
            settings.language,
          ),
          messages,
          signal: controller.signal,
          onText: (text: string) => {
            if (text && !sender.isDestroyed()) {
              hasSentText = true;
              sender.send(IpcMessages.CLOUD_CHUNK, request.requestUUID, text);
            }
          },
        };

        try {
          if (candidate === "claude") {
            await streamClaude(params);
          } else {
            await streamGemini(params);
          }

          return {
            ok: true,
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

async function streamGemini(params: StreamParams) {
  const client = new GoogleGenAI({ apiKey: params.apiKey });
  const stream = await client.models.generateContentStream({
    model: params.model,
    contents: params.messages.map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }],
    })),
    config: {
      systemInstruction: params.systemPrompt,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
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
  const status = (error as { status?: number })?.status;
  const message = error instanceof Error ? error.message : String(error);

  if (status === 401 || status === 403) {
    return translate(language, "error.keyRejected");
  }

  if (status === 404) {
    return translate(language, "error.modelNotFound", { message });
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
