// Thin wrapper around fetch for the /api/applications endpoints.
// Every function returns the `data` part of the response or throws an
// ApiRequestError carrying the server's message and field-level details.

const BASE = '/api/applications';

export class ApiRequestError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
  } catch {
    throw new ApiRequestError('Cannot reach the server. Is the API running?', 0);
  }

  if (res.status === 204) return null;

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiRequestError(body.error?.message || `Request failed (${res.status})`, res.status, body.error?.details);
  }
  return body;
}

export function listApplications({ status, search, sort, page, limit }) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (search) params.set('search', search);
  if (sort) params.set('sort', sort);
  if (page) params.set('page', page);
  if (limit) params.set('limit', limit);
  return request(`?${params}`);
}

export const getStats = () => request('/stats').then((b) => b.data);

export const createApplication = (data) =>
  request('', { method: 'POST', body: JSON.stringify(data) }).then((b) => b.data);

export const updateApplication = (id, data) =>
  request(`/${id}`, { method: 'PATCH', body: JSON.stringify(data) }).then((b) => b.data);

export const deleteApplication = (id) => request(`/${id}`, { method: 'DELETE' });
