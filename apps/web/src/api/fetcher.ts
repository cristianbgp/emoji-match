/** Shared transport: generated hooks use the same origin through the Vite proxy. */
export async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = body && typeof body === "object" && "error" in body && typeof body.error === "string"
      ? body.error : "Couldn't reach the matching service. Please try again.";
    throw new Error(message);
  }
  return body as T;
}

export type ErrorType<T> = Error & { details?: T };
