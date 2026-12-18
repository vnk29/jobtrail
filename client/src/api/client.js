// Shared fetch wrapper: adds the JSON headers and auth token, and turns
// error responses into ApiRequestError with the server's field details.

const TOKEN_KEY = 'jobtrail_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

// Fired when the server says the session is no longer valid, so the auth
// context can log the user out from anywhere in the app.
export const UNAUTHORIZED_EVENT = 'jobtrail:unauthorized';

export class ApiRequestError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.details = details;
  }
}

/**
 * @param {string} path  e.g. "/applications?page=2"
 * @param {object} options  fetch options; `body` objects are JSON-encoded
 * @param {'json'|'blob'} responseType
 */
export async function apiRequest(path, { body, headers, ...options } = {}, responseType = 'json') {
  const token = tokenStore.get();
  let res;
  try {
    res = await fetch(`/api${path}`, {
      ...options,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...headers,
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiRequestError('Cannot reach the server. Check that the API is running.', 0);
  }

  if (res.status === 401 && token) {
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiRequestError(
      data.error?.message || `Request failed (${res.status})`,
      res.status,
      data.error?.details || []
    );
  }

  if (res.status === 204) return null;
  return responseType === 'blob' ? res.blob() : res.json();
}
