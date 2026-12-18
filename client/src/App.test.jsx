import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { installMockApi } from './test/mockApi';

const apps = [
  { id: 'a1', company: 'Acme', role: 'Dev', status: 'applied', appliedDate: '2026-01-10T00:00:00.000Z' },
  { id: 'a2', company: 'Globex', role: 'QA', status: 'interviewing', appliedDate: '2026-01-05T00:00:00.000Z' },
];

const loggedIn = () => localStorage.setItem('jobtrail_token', 'tok');

describe('authentication flow', () => {
  it('shows the login page when there is no saved session', () => {
    installMockApi();
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('validates the login form on the client', async () => {
    const { calls } = installMockApi();
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('Email'), 'not-an-email');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('shows the server error for wrong credentials', async () => {
    installMockApi();
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrongpass1');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('logs in, stores the token and shows the dashboard', async () => {
    installMockApi({ applications: apps });
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'password1');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Hi, Asha')).toBeInTheDocument();
    expect(localStorage.getItem('jobtrail_token')).toBe('tok');
    expect(await screen.findByRole('article', { name: 'Dev at Acme' })).toBeInTheDocument();
  });

  it('switches to the register form and checks password strength', async () => {
    installMockApi();
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Create an account' }));
    await user.type(screen.getByLabelText('Name'), 'Asha');
    await user.type(screen.getByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'onlyletters');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getByText('Use at least one letter and one number')).toBeInTheDocument();
  });

  it('restores a saved session and logs out', async () => {
    loggedIn();
    installMockApi({ applications: apps });
    const user = userEvent.setup();
    render(<App />);
    expect(await screen.findByText('Hi, Asha')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Log out' }));
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(localStorage.getItem('jobtrail_token')).toBeNull();
  });
});

describe('dashboard', () => {
  beforeEach(loggedIn);

  it('lists applications with status counts', async () => {
    installMockApi({ applications: apps });
    render(<App />);
    expect(await screen.findByRole('article', { name: 'Dev at Acme' })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'QA at Globex' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /2\s*All/ })).toBeInTheDocument();
  });

  it('shows an empty state for a new user', async () => {
    installMockApi();
    render(<App />);
    expect(await screen.findByRole('button', { name: 'Add your first application' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export CSV' })).toBeDisabled();
  });

  it('filters by status when a stat is clicked', async () => {
    const { calls } = installMockApi({ applications: apps });
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole('article', { name: 'Dev at Acme' });

    await user.click(screen.getByRole('button', { name: /Interviewing/ }));
    await waitFor(() => expect(screen.queryByRole('article', { name: 'Dev at Acme' })).not.toBeInTheDocument());
    expect(screen.getByRole('article', { name: 'QA at Globex' })).toBeInTheDocument();
    expect(calls.some((c) => c.search.includes('status=interviewing'))).toBe(true);
  });

  it('adds an application through the form', async () => {
    const { db } = installMockApi({ applications: apps });
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole('article', { name: 'Dev at Acme' });

    await user.click(screen.getByRole('button', { name: '+ Add application' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Company *'), 'Initech');
    await user.type(within(dialog).getByLabelText('Role *'), 'PM');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('article', { name: 'PM at Initech' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Application added');
    expect(db.apps).toHaveLength(3);
  });

  it('asks for confirmation before deleting, and cancel keeps the item', async () => {
    const { db } = installMockApi({ applications: apps });
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole('article', { name: 'Dev at Acme' });

    await user.click(screen.getByRole('button', { name: 'Delete Acme' }));
    const confirm = screen.getByRole('alertdialog');
    expect(confirm).toHaveTextContent('Dev at Acme will be permanently deleted.');
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }));
    expect(db.apps).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Delete Acme' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('article', { name: 'Dev at Acme' })).not.toBeInTheDocument());
    expect(db.apps.map((a) => a.id)).toEqual(['a2']);
  });

  it('closes the form with Escape', async () => {
    installMockApi({ applications: apps });
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole('article', { name: 'Dev at Acme' });
    await user.click(screen.getByRole('button', { name: 'Edit Acme' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('rolls back an optimistic status change if the server fails', async () => {
    installMockApi({ applications: apps, failPatch: true });
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole('article', { name: 'Dev at Acme' });

    const select = screen.getByLabelText('Status for Acme');
    await user.selectOptions(select, 'offer');

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not update status');
    expect(screen.getByLabelText('Status for Acme')).toHaveValue('applied');
  });

  it('shows the board view with columns', async () => {
    installMockApi({ applications: apps });
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole('article', { name: 'Dev at Acme' });
    await user.click(screen.getByRole('button', { name: 'Board' }));

    expect(await screen.findByTestId('column-applied')).toBeInTheDocument();
    expect(within(screen.getByTestId('column-interviewing')).getByRole('article', { name: 'QA at Globex' })).toBeInTheDocument();
    expect(localStorage.getItem('jobtrail_view')).toBe('board');
  });

  it('logs out automatically when the session expires', async () => {
    const { fetchMock } = installMockApi({ applications: apps });
    fetchMock.mockImplementation(async (url) =>
      url.includes('/auth/me')
        ? new Response(JSON.stringify({ data: { user: { id: 'u1', name: 'Asha' } } }), { status: 200 })
        : new Response(JSON.stringify({ error: { message: 'Session expired' } }), { status: 401 })
    );
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(localStorage.getItem('jobtrail_token')).toBeNull();
  });
});
