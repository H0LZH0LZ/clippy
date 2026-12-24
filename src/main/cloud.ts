import { safeStorage, shell, WebContents } from "electron";
import Store from "electron-store";

import { CloudEngine } from "../cloud-engine";
import { IpcMessages } from "../ipc-messages";
import { ChatProvider, getActiveProvider } from "../sharedState";
import {
  CloudKeyResult,
  CloudModelsResult,
  CloudPromptRequest,
  CloudPromptResult,
} from "../types/interfaces";
import { getLogger } from "./logger";
import {
  isModelAvailable,
  markModelUnavailable,
  resetModelAvailability,
} from "./gemini-models";
import { getStateManager } from "./state";

type CredentialStore = Partial<Record<ChatProvider, string>>;

const PROVIDERS = ["claude", "gemini", "openai"] as const;

/**
 * Talks to hosted models (Claude, Gemini, ChatGPT) on behalf of the renderer.
 * What to ask whom is decided by the engine, which the Android app uses as
 * well. This class adds what belongs to the desktop: where the keys are kept
 * and how the answer reaches the window.
 *
 * API keys stay in the main process. They are encrypted with the operating
 * system's keychain through Electron's safeStorage and are never sent to the
 * renderer, which only learns whether a key is present.
 */
export class CloudManager {
  private store = new Store<CredentialStore>({ name: "credentials" });
  private engine = new CloudEngine({
    getSettings: () => getStateManager().store.get("settings"),
    setGeminiModel: (model) =>
      getStateManager().store.set("settings.geminiModel", model),
    openExternal: (url) => shell.openExternal(url),
    isModelAvailable,
    markModelUnavailable,
    info: (message, detail) =>
      detail === undefined
        ? getLogger().info(message)
        : getLogger().info(message, detail),
    warn: (message, detail) =>
      detail === undefined
        ? getLogger().warn(message)
        : getLogger().warn(message, detail),
  });

  public hasApiKey(provider: ChatProvider): boolean {
    return this.engine.hasApiKey(provider);
  }

  /**
   * Reads the saved keys. Has to be done before anything asks for them.
   */
  public async loadApiKeys() {
    for (const provider of PROVIDERS) {
      const encrypted = this.store.get(provider);

      if (!encrypted) {
        continue;
      }

      try {
        const { result, shouldReEncrypt } =
          await safeStorage.decryptStringAsync(
            Buffer.from(encrypted, "base64"),
          );

        this.engine.setApiKey(provider, result);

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

    this.engine.setApiKey(provider, trimmed);

    if (provider === "gemini") {
      resetModelAvailability();
    }

    this.syncKeyState();
    getLogger().info(`Cloud: API key set for ${provider}`, { persisted });

    return { ok: true, persisted };
  }

  public clearApiKey(provider: ChatProvider) {
    this.store.delete(provider);
    this.engine.setApiKey(provider, undefined);
    this.syncKeyState();
    getLogger().info(`Cloud: API key removed for ${provider}`);
  }

  public listModels(provider: ChatProvider): Promise<CloudModelsResult> {
    return this.engine.listModels(provider);
  }

  public abort(requestUUID: string) {
    this.engine.abort(requestUUID);
  }

  public prompt(
    sender: WebContents,
    request: CloudPromptRequest,
  ): Promise<CloudPromptResult> {
    return this.engine.prompt(request, (chunk) => {
      if (!sender.isDestroyed()) {
        sender.send(IpcMessages.CLOUD_CHUNK, request.requestUUID, chunk);
      }
    });
  }

  /**
   * Ask the recommended, cheap model of a provider something in the background
   */
  public complete(
    provider: ChatProvider,
    systemPrompt: string,
    content: string,
  ): Promise<string> {
    return this.engine.complete(provider, systemPrompt, content);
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

export { normalizeMessages } from "../cloud-engine";

let _cloudManager: CloudManager | null = null;

export function getCloudManager() {
  if (!_cloudManager) {
    _cloudManager = new CloudManager();
  }

  return _cloudManager;
}
