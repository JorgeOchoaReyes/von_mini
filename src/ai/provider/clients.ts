/**
 * Talks to a provider the person brought a key for: lists its models and streams answers.
 *
 * Two APIs cover nearly everyone: OpenAI's /chat/completions (OpenAI, Google AI Studio's
 * compatible endpoint, OpenRouter, Groq, Ollama, LM Studio…) and Anthropic's /messages.
 *
 * Errors read like the Gemini ones the rest of the app already understands: an answer cut off by
 * the output limit throws a MAX_TOKENS error after what was written, and a rate limit keeps its
 * 429, so the code writer and the retry logic treat them the same way.
 */
import { fetch } from 'expo/fetch';

import type { GenerateChunk, GenerateOptions } from '../types';
import type { ActiveProvider, ProviderInfo } from './store';

const ANTHROPIC_VERSION = '2023-06-01';

/** Writing a whole HTML app (matches the code writer's system prompt). */
export const isHtmlWriter = (system?: string) => !!system?.startsWith('You write one self-contained mobile-first HTML file');

/** Output room per request: a whole app needs far more than a chat answer. */
function maxTokens(o: GenerateOptions): number {
  if (isHtmlWriter(o.system)) return 32_000;
  if (o.mode === 'only_in_cloud' || o.json) return 8_192;
  return 4_096;
}

function headers(info: ProviderInfo, key: string): Record<string, string> {
  if (info.kind === 'anthropic') {
    return {
      'x-api-key': key,
      'anthropic-version': ANTHROPIC_VERSION,
      // Needed for requests from a browser (the web build); harmless on a phone.
      'anthropic-dangerous-direct-browser-access': 'true',
      'content-type': 'application/json',
    };
  }
  return {
    ...(key ? { authorization: `Bearer ${key}` } : {}),
    'content-type': 'application/json',
    // OpenRouter shows the app's name on its activity page.
    ...(info.id === 'openrouter' ? { 'x-title': 'von mini' } : {}),
  };
}

/** A failed request as an error people can act on. */
async function failure(info: ProviderInfo, status: number, body: string): Promise<Error> {
  let detail = body.slice(0, 300);
  try {
    const j = JSON.parse(body) as { error?: { message?: string } | string; message?: string };
    detail = (typeof j.error === 'string' ? j.error : j.error?.message) ?? j.message ?? detail;
  } catch {
    // Not JSON: keep the text.
  }
  if (status === 401 || status === 403) return new Error(`${info.label} refused the API key (${status}). Check it in Settings → AI provider. ${detail}`);
  if (status === 429) return new Error(`${info.label} rate limit (429): ${detail}`);
  if (status === 404) return new Error(`${info.label} doesn't know that model or address (404). ${detail}`);
  return new Error(`${info.label} error ${status}: ${detail}`);
}

/** The models this key can use, newest names first where the API says nothing about order. */
export async function listModels(info: ProviderInfo, baseUrl: string, key: string): Promise<string[]> {
  const url = `${baseUrl.replace(/\/+$/, '')}/models${info.kind === 'anthropic' ? '?limit=1000' : ''}`;
  const res = await fetch(url, { headers: headers(info, key) });
  const body = await res.text();
  if (!res.ok) throw await failure(info, res.status, body);
  const json = JSON.parse(body) as { data?: { id?: string; name?: string }[]; models?: { id?: string; name?: string }[] };
  const ids = (json.data ?? json.models ?? [])
    .map((m) => m.id || m.name || '')
    .map((id) => id.replace(/^models\//, ''))
    .filter(Boolean);
  // Hide models that can't chat (embeddings, speech, images, moderation).
  const chatty = ids.filter((id) => !/embed|whisper|tts|transcribe|dall-e|image|moderation|audio|realtime|search-preview|aqa/i.test(id));
  return [...new Set(chatty)].sort((a, b) => a.localeCompare(b));
}

type Part = { type: 'text'; text: string } | { type: 'image'; mimeType: string; data: string };
const userParts = (prompt: string, o: GenerateOptions): Part[] => [
  ...(o.images ?? []).map((i): Part => ({ type: 'image', mimeType: i.mimeType, data: i.data })),
  { type: 'text', text: prompt },
];

function requestBody(p: ActiveProvider, model: string, prompt: string, o: GenerateOptions) {
  const parts = userParts(prompt, o);
  if (p.info.kind === 'anthropic') {
    return {
      model,
      max_tokens: maxTokens(o),
      stream: true,
      ...(o.system ? { system: o.system } : {}),
      messages: [
        {
          role: 'user',
          content: parts.map((x) => (x.type === 'text' ? x : { type: 'image', source: { type: 'base64', media_type: x.mimeType, data: x.data } })),
        },
      ],
    };
  }
  const content = o.images?.length
    ? parts.map((x) => (x.type === 'text' ? x : { type: 'image_url', image_url: { url: `data:${x.mimeType};base64,${x.data}` } }))
    : prompt;
  return {
    model,
    stream: true,
    // OpenAI's newer models only accept the new name; compatible servers still expect max_tokens.
    ...(p.info.id === 'openai' ? { max_completion_tokens: maxTokens(o) } : { max_tokens: maxTokens(o) }),
    ...(o.json && p.info.jsonMode ? { response_format: { type: 'json_object' } } : {}),
    messages: [...(o.system ? [{ role: 'system', content: o.system }] : []), { role: 'user', content }],
  };
}

/** The `data:` payloads of a server-sent event stream, one at a time. */
async function* sseData(body: ReadableStream<Uint8Array>): AsyncIterable<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl).replace(/\r$/, '');
        buffer = buffer.slice(nl + 1);
        if (line.startsWith('data:')) yield line.slice(5).trim();
      }
    }
    if (buffer.startsWith('data:')) yield buffer.slice(5).trim();
  } finally {
    // The caller stopped reading (a stall, a stop): don't keep the connection open.
    reader.cancel().catch(() => undefined);
  }
}

/** Streams an answer from the provider; each chunk has the whole text so far. */
export async function* streamFrom(p: ActiveProvider, model: string, prompt: string, o: GenerateOptions): AsyncIterable<GenerateChunk> {
  const url = `${p.baseUrl}/${p.info.kind === 'anthropic' ? 'messages' : 'chat/completions'}`;
  const res = await fetch(url, { method: 'POST', headers: headers(p.info, p.key), body: JSON.stringify(requestBody(p, model, prompt, o)) });
  if (!res.ok || !res.body) throw await failure(p.info, res.status, await res.text().catch(() => ''));
  let text = '';
  let cutOff = false;
  for await (const data of sseData(res.body)) {
    if (!data || data === '[DONE]') continue;
    let ev: Record<string, unknown>;
    try {
      ev = JSON.parse(data) as Record<string, unknown>;
    } catch {
      continue;
    }
    if (ev.error) throw new Error(`${p.info.label}: ${JSON.stringify(ev.error).slice(0, 300)}`);
    let piece = '';
    if (p.info.kind === 'anthropic') {
      const delta = ev.delta as { type?: string; text?: string; stop_reason?: string } | undefined;
      if (ev.type === 'content_block_delta' && delta?.type === 'text_delta') piece = delta.text ?? '';
      if (ev.type === 'message_delta' && delta?.stop_reason === 'max_tokens') cutOff = true;
    } else {
      const choice = (ev.choices as { delta?: { content?: string | null }; finish_reason?: string | null }[] | undefined)?.[0];
      piece = choice?.delta?.content ?? '';
      if (choice?.finish_reason === 'length') cutOff = true;
    }
    if (piece) {
      text += piece;
      yield { text, source: 'in_cloud' };
    }
  }
  if (cutOff) throw new Error(`Content generation stopped. Reason: MAX_TOKENS (${p.info.label} output limit)`);
  if (!text.trim()) throw new Error(`${p.info.label} returned an empty answer from ${model}.`);
}
