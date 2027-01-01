const API_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '');
const TIMEOUT_MS = 8_000;

/**
 * - `offline`: the server could not be reached, which usually means there is no internet
 * - `server`: the server answered with an error, an unreadable answer, or not in time
 */
export type ConnectionProblem = 'offline' | 'server';

export class ApiError extends Error {
  readonly problem: ConnectionProblem;

  constructor(problem: ConnectionProblem, message: string) {
    super(message);
    this.name = 'ApiError';
    this.problem = problem;
  }
}

/** Turns a path from the API, such as an image path, into a full address. */
export function apiUrl(path: string): string {
  return `${API_URL ?? ''}${path}`;
}

/** Loads JSON from our server. Rejects with an `ApiError`. */
export async function apiGet<T>(path: string): Promise<T> {
  if (!API_URL) throw new ApiError('server', 'EXPO_PUBLIC_API_URL is not set.');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(apiUrl(path), { signal: controller.signal });
    if (!response.ok) throw new ApiError('server', `HTTP ${response.status}`);
    try {
      return (await response.json()) as T;
    } catch {
      throw new ApiError('server', 'The answer could not be read.');
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (controller.signal.aborted) throw new ApiError('server', 'The server did not answer in time.');
    throw new ApiError('offline', 'The server could not be reached.');
  } finally {
    clearTimeout(timer);
  }
}
