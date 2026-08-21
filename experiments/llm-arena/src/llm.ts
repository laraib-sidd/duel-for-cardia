/**
 * Minimal OpenAI-compatible chat client. Works against any provider that exposes
 * a /chat/completions endpoint with the OpenAI shape — Google Gemini (OpenAI-compat),
 * OpenRouter, Groq, DeepSeek, OpenAI, etc. Config via env:
 *
 *   LLM_ARENA_PROVIDER_A/B, *_KEY, *_MODEL, *_BASE_URL
 */

export interface ProviderConfig {
  name: string;
  apiKey: string;
  model: string;
  baseUrl: string;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatResult {
  content: string;
  usage?: { inputTokens?: number; outputTokens?: number };
}

function envFor(prefix: string): ProviderConfig {
  const name = process.env[`${prefix}_NAME`] ?? prefix;
  const apiKey = process.env[`${prefix}_KEY`] ?? '';
  const model = process.env[`${prefix}_MODEL`] ?? '';
  const baseUrl = process.env[`${prefix}_BASE_URL`];
  if (!apiKey) throw new Error(`Missing ${prefix}_KEY — set your LLM provider key in the environment.`);
  if (!model) throw new Error(`Missing ${prefix}_MODEL — set ${prefix}_MODEL.`);
  return {
    name,
    apiKey,
    model,
    baseUrl: baseUrl ?? 'https://generativelanguage.googleapis.com/v1beta/openai',
  };
}

export function loadProvider(prefix: 'A' | 'B'): ProviderConfig {
  return envFor(`LLM_ARENA_PROVIDER_${prefix}`);
}

/** One chat completion call. Returns the assistant text. Throws on HTTP/network error. */
export async function complete(
  cfg: ProviderConfig,
  messages: ChatMessage[],
  opts: { temperature?: number; maxTokens?: number; timeoutMs?: number } = {},
): Promise<ChatResult> {
  const { temperature = 0.7, maxTokens = 2048, timeoutMs = 60_000 } = opts;
  const url = `${cfg.baseUrl.replace(/\/$/, '')}/chat/completions`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model,
        messages,
        temperature,
        max_tokens: maxTokens,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`LLM ${cfg.name} HTTP ${res.status}: ${text.slice(0, 300)}`);
    }
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const content = json.choices?.[0]?.message?.content?.trim() ?? '';
    if (!content) throw new Error(`LLM ${cfg.name} returned empty content.`);
    return {
      content,
      usage: {
        inputTokens: json.usage?.prompt_tokens,
        outputTokens: json.usage?.completion_tokens,
      },
    };
  } finally {
    clearTimeout(timer);
  }
}
