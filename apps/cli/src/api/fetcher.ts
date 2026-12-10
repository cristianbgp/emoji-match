import { ApiError } from "./schemas.js";

export const DEFAULT_API_URL = "https://emoji-match-api.cristianbgp.com";

export class CliError extends Error {}

export type ApiOptions = RequestInit & { baseUrl?: string; fetch?: typeof globalThis.fetch };

export function apiOrigin(value: string): string {
  let url: URL;
  try { url = new URL(value); } catch { throw new CliError("EMOJI_MATCH_API_URL must be an absolute HTTP(S) origin."); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== "/") {
    throw new CliError("EMOJI_MATCH_API_URL must be an HTTP(S) origin without credentials, path, query or fragment.");
  }
  return url.origin;
}

/** Generated calls use this transport; OpenAI credentials never enter HTTP headers. */
export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { baseUrl = DEFAULT_API_URL, fetch: request = globalThis.fetch, ...init } = options;
  const url = new URL(path, apiOrigin(baseUrl));
  let response: Response;
  try {
    response = await request(url, { ...init, redirect: "error", signal: init.signal ?? AbortSignal.timeout(120_000) });
  } catch {
    throw new CliError("Couldn't reach the Emoji Match API, or the request timed out. Check EMOJI_MATCH_API_URL and your connection.");
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = ApiError.safeParse(body);
    const message = error.success ? `API: ${error.data.error}`
      : `The Emoji Match API returned HTTP ${response.status}. Check EMOJI_MATCH_API_URL and try again.`;
    throw new CliError(message);
  }
  return body as T;
}
