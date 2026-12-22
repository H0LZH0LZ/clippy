import { safeStorage, WebContents } from "electron";
import Store from "electron-store";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";

import { IpcMessages } from "../ipc-messages";
import {
  ChatProvider,
  DEFAULT_CLAUDE_MODEL,
  DEFAULT_GEMINI_MODEL,
  PROVIDER_LABELS,
  getActiveProvider,
} from "../sharedState";
import {
  CloudChatMessage,
  CloudKeyResult,
  CloudPromptRequest,
  CloudPromptResult,
} from "../types/interfaces";
import { getLogger } from "./logger";
import { getStateManager } from "./state";
import { Language, translate } from "../i18n";

const MAX_OUTPUT_TOKENS = 4096;

type CredentialStore = Partial<Record<ChatProvider, string>>;

type StreamParams = {
  apiKey: string;
  model: string;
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

    this.syncKeyState();
    getLogger().info(`Cloud: API key set for ${provider}`, { persisted });

    return { ok: true, persisted };
  }

  public clearApiKey(provider: ChatProvider) {
    this.store.delete(provider);
    delete this.sessionKeys[provider];
    this.syncKeyState();
    getLogger().info(`Cloud: API key removed for ${provider}`);
  }

  public abort(requestUUID: string) {
    this.requests.get(requestUUID)?.abort();
  }

  public async prompt(
    sender: WebContents,
    request: CloudPromptRequest,
  ): Promise<CloudPromptResult> {
    const settings = getStateManager().store.get("settings");
    const provider = getActiveProvider({
      ...settings,
      hasClaudeKey: this.hasApiKey("claude"),
      hasGeminiKey: this.hasApiKey("gemini"),
    });
    const apiKey = provider ? this.getApiKey(provider) : undefined;

    if (!provider || !apiKey) {
      return {
        ok: false,
        error: translate(settings.language, "error.noKey"),
      };
    }

    const controller = new AbortController();
    this.requests.set(request.requestUUID, controller);

    const params: StreamParams = {
      apiKey,
      model:
        provider === "claude"
          ? settings.claudeModel || DEFAULT_CLAUDE_MODEL
          : settings.geminiModel || DEFAULT_GEMINI_MODEL,
      systemPrompt: request.systemPrompt,
      messages: normalizeMessages(request.messages),
      signal: controller.signal,
      onText: (text: string) => {
        if (text && !sender.isDestroyed()) {
          sender.send(IpcMessages.CLOUD_CHUNK, request.requestUUID, text);
        }
      },
    };

    try {
      if (provider === "claude") {
        await streamClaude(params);
      } else {
        await streamGemini(params);
      }

      return { ok: true };
    } catch (error) {
      if (controller.signal.aborted) {
        return { ok: false, aborted: true };
      }

      const message = describeError(error, settings.language);
      getLogger().warn(
        `Cloud: ${PROVIDER_LABELS[provider]} request failed`,
        message,
      );

      return { ok: false, error: message };
    } finally {
      this.requests.delete(request.requestUUID);
    }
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
      max_tokens: MAX_OUTPUT_TOKENS,
      system: params.systemPrompt,
      messages: params.messages,
    },
    { signal: params.signal },
  );

  stream.on("text", (text) => params.onText(text));

  await stream.done();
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
