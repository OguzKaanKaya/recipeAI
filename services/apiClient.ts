const API_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '');

/**
 * - `offline`: the server could not be reached, which usually means there is no internet
 * - `server`: the server answered with an error, an unreadable answer, or not in time
 */
export type ConnectionProblem = 'offline' | 'server';

export class ApiError extends Error {
  readonly problem: ConnectionProblem;
  /** The server's own message, written in Turkish for the user. */
  readonly userMessage: string | undefined;

  constructor(problem: ConnectionProblem, message: string, userMessage?: string) {
    super(message);
    this.name = 'ApiError';
    this.problem = problem;
    this.userMessage = userMessage;
  }
}

interface ErrorAnswer {
  error?: { message?: unknown };
}

/** Turns a path from the API, such as an image path, into a full address. */
export function apiUrl(path: string): string {
  return `${API_URL ?? ''}${path}`;
}

async function request<T>(path: string, timeoutMs: number, init?: RequestInit): Promise<T> {
  if (!API_URL) throw new ApiError('server', 'EXPO_PUBLIC_API_URL is not set.');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(apiUrl(path), { ...init, signal: controller.signal });
    const text = await response.text();
    let answer: unknown;
    try {
      answer = JSON.parse(text);
    } catch {
      throw new ApiError('server', `HTTP ${response.status}, the answer could not be read.`);
    }
    if (!response.ok) {
      const message = (answer as ErrorAnswer | null)?.error?.message;
      throw new ApiError(
        'server',
        `HTTP ${response.status}`,
        typeof message === 'string' ? message : undefined
      );
    }
    return answer as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (controller.signal.aborted) throw new ApiError('server', 'The server did not answer in time.');
    throw new ApiError('offline', 'The server could not be reached.');
  } finally {
    clearTimeout(timer);
  }
}

/** Loads JSON from our server. Rejects with an `ApiError`. */
export function apiGet<T>(path: string): Promise<T> {
  return request<T>(path, 8_000);
}

/** Sends JSON to our server. AI answers take long, so it waits for up to a minute. */
export function apiPost<T>(path: string, body: object): Promise<T> {
  return request<T>(path, 60_000, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}
