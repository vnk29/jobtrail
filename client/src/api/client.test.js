import { apiRequest, ApiRequestError, tokenStore, UNAUTHORIZED_EVENT } from './client';

const respond = (status, body) =>
  vi.fn().mockResolvedValue(new Response(body === undefined ? null : JSON.stringify(body), { status }));

describe('apiRequest', () => {
  it('sends JSON with the auth token and returns the parsed body', async () => {
    tokenStore.set('abc');
    const fetchMock = respond(200, { data: { ok: true } });
    vi.stubGlobal('fetch', fetchMock);

    const result = await apiRequest('/things', { method: 'POST', body: { a: 1 } });

    expect(result).toEqual({ data: { ok: true } });
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/things');
    expect(options.body).toBe('{"a":1}');
    expect(options.headers).toMatchObject({ 'Content-Type': 'application/json', Authorization: 'Bearer abc' });
  });

  it('omits the Authorization header when logged out', async () => {
    const fetchMock = respond(200, {});
    vi.stubGlobal('fetch', fetchMock);
    await apiRequest('/things');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it('throws ApiRequestError with status, message and field details', async () => {
    vi.stubGlobal('fetch', respond(400, {
      error: { message: 'Validation failed', details: [{ field: 'company', message: 'Company is required' }] },
    }));

    const err = await apiRequest('/things').catch((e) => e);
    expect(err).toBeInstanceOf(ApiRequestError);
    expect(err).toMatchObject({ status: 400, message: 'Validation failed' });
    expect(err.details).toEqual([{ field: 'company', message: 'Company is required' }]);
  });

  it('returns null for 204 No Content', async () => {
    vi.stubGlobal('fetch', respond(204));
    expect(await apiRequest('/things/1', { method: 'DELETE' })).toBeNull();
  });

  it('gives a friendly message when the server is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(apiRequest('/things')).rejects.toMatchObject({ status: 0, message: expect.stringMatching(/Cannot reach the server/) });
  });

  it('handles non-JSON error bodies', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>Bad gateway</html>', { status: 502 })));
    await expect(apiRequest('/things')).rejects.toMatchObject({ status: 502, message: 'Request failed (502)' });
  });

  it('announces a 401 so the app can log out, but only when a token was sent', async () => {
    const listener = vi.fn();
    window.addEventListener(UNAUTHORIZED_EVENT, listener);

    vi.stubGlobal('fetch', respond(401, { error: { message: 'Invalid email or password' } }));
    await apiRequest('/auth/login').catch(() => {});
    expect(listener).not.toHaveBeenCalled(); // failed login is not a session expiry

    tokenStore.set('expired');
    await apiRequest('/applications').catch(() => {});
    expect(listener).toHaveBeenCalledTimes(1);

    window.removeEventListener(UNAUTHORIZED_EVENT, listener);
  });
});
