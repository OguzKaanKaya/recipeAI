/** An error whose message is written for the app's users, in Turkish. */
export class RequestError extends Error {
  readonly status: 400 | 404 | 413 | 422 | 429 | 502 | 503 | 504;
  readonly code: string;
  /** Sent as `Retry-After` when set. */
  readonly retryAfterSeconds: number | undefined;

  constructor(
    status: RequestError['status'],
    code: string,
    message: string,
    retryAfterSeconds?: number
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export const invalid = (message: string) => new RequestError(400, 'invalid_request', message);
