export class ApiRequestError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(message: string, code: string, status: number) {
    super(message);
    this.name = "ApiRequestError";
    this.code = code;
    this.status = status;
  }
}

export async function apiUpload(file: File): Promise<{ id: string; contentType: string; byteSize: number }> {
  const form = new FormData();
  form.append("file", file);
  const response = await fetch("/api/v1/media", {
    method: "POST",
    body: form,
    credentials: "same-origin",
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiRequestError("The server returned an unexpected response.", "internal", response.status);
  }
  if (!response.ok) {
    const error = (payload as { error?: { code?: string; message?: string } }).error;
    throw new ApiRequestError(
      error?.message ?? "The request failed.",
      error?.code ?? "internal",
      response.status,
    );
  }
  return (payload as { data: { id: string; contentType: string; byteSize: number } }).data;
}

export async function apiRequest<T>(
  url: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const response = await fetch(url, {
    method: options.method ?? "GET",
    headers: options.body === undefined ? undefined : { "Content-Type": "application/json" },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    credentials: "same-origin",
  });

  if (response.status === 204) return undefined as T;

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiRequestError("The server returned an unexpected response.", "internal", response.status);
  }

  if (!response.ok) {
    const error = (payload as { error?: { code?: string; message?: string } }).error;
    throw new ApiRequestError(
      error?.message ?? "The request failed.",
      error?.code ?? "internal",
      response.status,
    );
  }

  return (payload as { data: T }).data;
}
