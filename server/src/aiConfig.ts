import { createGemini, type Generate } from './gemini.ts';
import type { Limits } from './limits.ts';

export interface AiOptions {
  generate: Generate;
  limits: Limits;
  maxRequestBytes: number;
}

/** Reads a whole number; a typo must not stop the server, so it falls back to the default. */
function wholeNumber(env: NodeJS.ProcessEnv, name: string, fallback: number, max: number): number {
  const value = env[name]?.trim();
  if (!value) return fallback;
  if (/^\d{1,9}$/.test(value) && Number(value) <= max) return Number(value);
  console.error(`[ai] ${name} must be a whole number up to ${max}; using ${fallback}`);
  return fallback;
}

/** Returns null, which turns only the AI endpoints off, when a required variable is missing. */
export function readAiOptions(env: NodeJS.ProcessEnv = process.env): AiOptions | null {
  const apiKey = env.GEMINI_API_KEY?.trim();
  const hashSecret = env.IP_HASH_SECRET?.trim();
  if (!apiKey || !hashSecret) {
    console.warn('[ai] Off: GEMINI_API_KEY and IP_HASH_SECRET are both required');
    return null;
  }
  return {
    generate: createGemini({ apiKey, model: env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite' }),
    limits: {
      perIpPerHour: wholeNumber(env, 'AI_HOURLY_LIMIT_PER_IP', 20, 1_000_000),
      perDay: wholeNumber(env, 'AI_DAILY_LIMIT', 200, 1_000_000),
      hashSecret,
    },
    // Gemini accepts at most 20 MB per request, including its own text.
    maxRequestBytes: (wholeNumber(env, 'AI_MAX_REQUEST_MB', 10, 19) || 10) * 1024 * 1024,
  };
}
