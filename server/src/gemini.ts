import { setTimeout as sleep } from 'node:timers/promises';
import { RequestError } from './errors.ts';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const API_REVISION = '2026-05-20';
const TIMEOUT_MS = 45_000;
const RETRY_DELAY_MS = 1_000;

const BLOCKED_CODES = new Set([
  'safety', 'recitation', 'language', 'prohibited_content', 'spii', 'blocklist', 'content_blocked',
]);

export interface GenerateRequest {
  instruction: string;
  text: string;
  image?: { data: string; mimeType: string };
  /** JSON Schema of the answer. */
  schema: object;
}

/** Returns the parsed JSON answer, which the caller must still validate. */
export type Generate = (request: GenerateRequest) => Promise<unknown>;

interface GeminiOptions {
  apiKey: string;
  model: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
  retryDelayMs?: number;
}

interface Interaction {
  status?: string;
  steps?: { type?: string; content?: { type?: string; text?: string }[] }[];
  error?: GeminiError;
}

/** Errors found before the request reaches the Interactions API use Google's older format. */
interface GeminiError {
  code?: string | number;
  status?: string;
  details?: { reason?: string }[];
}

/** Finds the short code, such as `quota_exceeded` or `API_KEY_INVALID`. Skips the message text. */
function errorCode(error: GeminiError | undefined): string | undefined {
  if (typeof error?.code === 'string') return error.code;
  return error?.details?.find((d) => d.reason)?.reason ?? error?.status;
}

const busy = () =>
  new RequestError(503, 'ai_busy', 'Yapay zekâ şu anda çok yoğun. Lütfen biraz sonra tekrar deneyin.');
const failed = () =>
  new RequestError(502, 'ai_failed', 'Yapay zekâdan yanıt alınamadı. Lütfen tekrar deneyin.');

/**
 * Calls the Gemini Interactions API. Logs only status and error codes: Google's messages, the
 * user's text and the photo must not end up in the logs or in the answer.
 */
export function createGemini(options: GeminiOptions): Generate {
  const { apiKey, model, timeoutMs = TIMEOUT_MS, retryDelayMs = RETRY_DELAY_MS } = options;
  const send = options.fetch ?? fetch;

  return async ({ instruction, text, image, schema }) => {
    const body = JSON.stringify({
      model,
      store: false,
      system_instruction: instruction,
      input: [
        { type: 'text', text },
        ...(image ? [{ type: 'image', data: image.data, mime_type: image.mimeType }] : []),
      ],
      response_format: { type: 'text', mime_type: 'application/json', schema },
    });
    const signal = AbortSignal.timeout(timeoutMs);
    const attempt = async () => {
      const res = await send(ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
          'Api-Revision': API_REVISION,
        },
        body,
        signal,
      });
      const json = (await res.json().catch((err: unknown) => {
        if (signal.aborted) throw err;
        return null;
      })) as Interaction | Interaction[] | null;
      const answer = Array.isArray(json) ? json[0] : json;
      return { status: res.status, ok: res.ok, answer };
    };

    let result: Awaited<ReturnType<typeof attempt>>;
    try {
      result = await attempt();
      if (result.status === 503) {
        await sleep(retryDelayMs, undefined, { signal });
        result = await attempt();
      }
    } catch (err) {
      if (signal.aborted) {
        console.error('[ai] Gemini timed out');
        throw new RequestError(504, 'ai_timeout', 'Yapay zekâ zamanında yanıt vermedi. Lütfen tekrar deneyin.');
      }
      console.error('[ai] Gemini could not be reached:', err instanceof Error ? err.name : 'unknown');
      throw failed();
    }

    const { status, ok, answer } = result;
    const code = errorCode(answer?.error);
    if (code && BLOCKED_CODES.has(code)) {
      console.warn(`[ai] Gemini blocked a request: ${code}`);
      throw new RequestError(422, 'ai_blocked', 'Bu istek işlenemedi. Lütfen farklı bir şey deneyin.');
    }
    if (!ok || answer?.status !== 'completed') {
      console.error(`[ai] Gemini failed: HTTP ${status}, ${code ?? answer?.status ?? 'no details'}`);
      throw status === 429 || status === 503 ? busy() : failed();
    }

    const output = (answer.steps ?? [])
      .filter((step) => step.type === 'model_output')
      .flatMap((step) => step.content ?? [])
      .map((part) => (part.type === 'text' ? (part.text ?? '') : ''))
      .join('');
    try {
      return JSON.parse(output) as unknown;
    } catch {
      console.error('[ai] Gemini returned invalid JSON');
      throw failed();
    }
  };
}
