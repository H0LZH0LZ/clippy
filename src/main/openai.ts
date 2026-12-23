import type { CloudChatMessage, CloudModel } from "../types/interfaces";

const API_URL = "https://api.openai.com/v1";
// Models that hold a text chat: "gpt-6-luna", "o3". Dated copies are left out.
const CHAT_MODEL = /^(gpt-|chatgpt-|o\d)/;
const NON_CHAT =
  /audio|realtime|image|tts|transcribe|search|instruct|codex|live|\d{4}-\d{2}-\d{2}$/;

export type OpenAiParams = {
  apiKey: string;
  model: string;
  maxTokens: number;
  systemPrompt: string;
  messages: CloudChatMessage[];
  signal: AbortSignal;
  onText: (text: string) => void;
};

// The parts of the events of the Responses API that are used here
type StreamEvent = {
  type?: string;
  delta?: string;
  message?: string;
  code?: string;
  response?: {
    error?: { message?: string; code?: string } | null;
  };
};

/**
 * Ask ChatGPT through the Responses API and stream the answer.
 */
export async function streamOpenAi(params: OpenAiParams): Promise<void> {
  const response = await fetch(`${API_URL}/responses`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: params.model,
      instructions: params.systemPrompt,
      input: params.messages.map(({ role, content }) => ({ role, content })),
      max_output_tokens: params.maxTokens,
      stream: true,
      // The conversation is kept on this computer only
      store: false,
    }),
    signal: params.signal,
  });

  if (!response.ok || !response.body) {
    throw await getError(response);
  }

  let isFinished = false;

  for await (const event of readEvents(response.body)) {
    switch (event.type) {
      case "response.output_text.delta":
      case "response.refusal.delta":
        params.onText(event.delta || "");
        break;

      case "response.completed":
      case "response.incomplete":
        isFinished = true;
        break;

      case "response.failed":
        throw createError(
          event.response?.error?.message,
          event.response?.error?.code,
        );

      case "error":
        throw createError(event.message, event.code);
    }
  }

  if (!isFinished) {
    throw createError(
      "The connection was closed before the answer was complete.",
    );
  }
}

/**
 * The chat models the key can use, newest version first
 */
export async function listOpenAiModels(
  apiKey: string,
  limit: number,
): Promise<CloudModel[]> {
  const response = await fetch(`${API_URL}/models`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });

  if (!response.ok) {
    throw await getError(response);
  }

  const { data } = (await response.json()) as { data?: Array<{ id: string }> };

  return (data || [])
    .filter(({ id }) => CHAT_MODEL.test(id) && !NON_CHAT.test(id))
    .map(({ id }) => ({ id, label: id }))
    .sort((a, b) => b.id.localeCompare(a.id, undefined, { numeric: true }))
    .slice(0, limit);
}

/**
 * Read server-sent events. An event ends with an empty line and may be split
 * over several chunks.
 */
async function* readEvents(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<StreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    for (;;) {
      const { done, value } = await reader.read();

      buffer += decoder.decode(value, { stream: !done });

      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = done ? "" : blocks.pop() || "";

      for (const block of blocks) {
        const data = block
          .split(/\r?\n/)
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).trim())
          .join("\n");

        if (data && data !== "[DONE]") {
          yield JSON.parse(data) as StreamEvent;
        }
      }

      if (done) {
        return;
      }
    }
  } finally {
    // Also stops the download when the reader gives up early
    await reader.cancel().catch((): void => undefined);
  }
}

async function getError(response: Response): Promise<Error> {
  const body = (await response.json().catch((): null => null)) as {
    error?: { message?: string; code?: string; type?: string };
  } | null;

  return createError(
    body?.error?.message || `HTTP ${response.status}`,
    body?.error?.code || body?.error?.type,
    response.status,
  );
}

function createError(
  message = "The request failed.",
  code?: string,
  status?: number,
): Error {
  return Object.assign(new Error(message), { code, status });
}
