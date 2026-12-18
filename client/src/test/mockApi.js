// A tiny in-memory fake of the JobTrail API, installed as global fetch.
// Lets UI tests exercise real components and the real api/ modules.

const json = (status, body) =>
  Promise.resolve(new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  }));

const STATUSES = ['wishlist', 'applied', 'interviewing', 'offer', 'rejected'];

export function installMockApi({ applications = [], user = { id: 'u1', name: 'Asha', email: 'asha@example.com' }, failPatch = false } = {}) {
  const db = { apps: applications.map((a) => ({ statusHistory: [], ...a })) };
  const calls = [];

  const stats = () => {
    const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
    db.apps.forEach((a) => { byStatus[a.status] += 1; });
    return { total: db.apps.length, byStatus, responseRate: 0, followUps: { overdue: 0, upcoming: [] } };
  };

  const fetchMock = vi.fn(async (url, options = {}) => {
    const method = options.method || 'GET';
    const body = options.body ? JSON.parse(options.body) : undefined;
    const { pathname, searchParams } = new URL(url, 'http://localhost');
    calls.push({ method, pathname, search: searchParams.toString(), body, headers: options.headers });

    if (pathname === '/api/auth/me') return json(200, { data: { user } });
    if (pathname === '/api/auth/login') {
      return body.password === 'password1'
        ? json(200, { data: { user, token: 'tok' } })
        : json(401, { error: { message: 'Invalid email or password' } });
    }
    if (pathname === '/api/applications/stats') return json(200, { data: stats() });
    if (pathname === '/api/applications' && method === 'GET') {
      const status = searchParams.get('status');
      const data = db.apps.filter((a) => !status || a.status === status);
      return json(200, { data, pagination: { page: 1, limit: 10, total: data.length, totalPages: 1 } });
    }
    if (pathname === '/api/applications' && method === 'POST') {
      const app = { id: `a${db.apps.length + 1}`, statusHistory: [], ...body };
      db.apps.push(app);
      return json(201, { data: app });
    }
    const match = pathname.match(/^\/api\/applications\/(\w+)$/);
    if (match) {
      const app = db.apps.find((a) => a.id === match[1]);
      if (!app) return json(404, { error: { message: 'Application not found' } });
      if (method === 'GET') return json(200, { data: app });
      if (method === 'PATCH') {
        if (failPatch) return json(500, { error: { message: 'Internal server error' } });
        Object.assign(app, body);
        return json(200, { data: app });
      }
      if (method === 'DELETE') {
        db.apps = db.apps.filter((a) => a !== app);
        return json(204);
      }
    }
    return json(404, { error: { message: `Route not found: ${method} ${pathname}` } });
  });

  vi.stubGlobal('fetch', fetchMock);
  return { db, calls, fetchMock };
}
