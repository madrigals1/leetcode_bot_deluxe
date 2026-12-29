import { apiErrorsTotal, apiRequestsTotal } from "@/metrics";

export const REQUEST_TIMEOUT_MS = 15_000;

const CHANNEL_USER_ACTIONS = new Set([
  "simplified",
  "track",
  "rank",
  "statistics",
]);

export function normalizeMetricPath(rawPath: string): string {
  const pathname = rawPath.split("?")[0];
  return pathname
    .replace(/\/channels\/[^/]+/g, "/channels/:chatId")
    .replace(
      /\/channels\/:chatId\/users\/([^/]+)/g,
      (match, segment: string) =>
        CHANNEL_USER_ACTIONS.has(segment)
          ? match
          : "/channels/:chatId/users/:username",
    );
}

export interface HttpJsonOptions {
  service: string;
  path?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  onNetworkError?: () => Error;
  onHttpError?: (response: Response, body: unknown) => Error;
}

export async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function httpJson<T>(
  url: string,
  requestOptions: RequestInit = {},
  httpOptions: HttpJsonOptions,
): Promise<T> {
  const { service, path = url } = httpOptions;

  let response: Response;
  try {
    response = await fetchWithTimeout(
      url,
      {
        ...requestOptions,
        headers: {
          "Content-Type": "application/json",
          ...httpOptions.headers,
          ...requestOptions.headers,
        },
      },
      httpOptions.timeoutMs,
    );
  } catch {
    apiErrorsTotal.inc({ service, kind: "network" });
    throw httpOptions.onNetworkError?.() ?? new Error("Network error.");
  }

  apiRequestsTotal.inc({
    service,
    method: requestOptions.method ?? "GET",
    path: normalizeMetricPath(path),
    status: String(response.status),
  });

  if (!response.ok) {
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      // response body is not valid JSON
    }

    apiErrorsTotal.inc({ service, kind: "http" });

    throw (
      httpOptions.onHttpError?.(response, body) ??
      new Error(`HTTP error: ${response.status}`)
    );
  }

  return response.json() as Promise<T>;
}
