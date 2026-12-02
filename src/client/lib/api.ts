const TOKEN_KEY = 'bms_access_token';

export const UNAUTHORIZED_EVENT = 'bms:unauthorized';

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (Array.isArray(errBody?.message)) {
        message = errBody.message.join(', ');
      } else if (typeof errBody?.message === 'string') {
        message = errBody.message;
      }
    } catch {
      // ignore non-JSON error body
    }

    // A 401 anywhere means the session is no longer valid: clear the stored
    // token and broadcast so the app can redirect to the sign-in screen.
    // The login request itself is excluded so bad credentials stay local.
    if (res.status === 401 && path !== '/auth/login') {
      setAuthToken(null);
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }

    throw new ApiError(res.status, message);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

/**
 * Fetches a binary file (e.g. an Excel export) with the auth token attached
 * and returns it as a Blob for the caller to save.
 */
export async function apiDownload(path: string): Promise<Blob> {
  const token = getAuthToken();
  const headers = new Headers();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`/api${path}`, { headers });

  if (!res.ok) {
    if (res.status === 401) {
      setAuthToken(null);
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    throw new ApiError(res.status, `Download failed (${res.status})`);
  }

  return res.blob();
}
