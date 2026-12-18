import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ApplicationForm from './ApplicationForm';
import { toPayload, validateApplication } from '../utils/applicationForm';
import { ApiRequestError } from '../api/client';

const existing = {
  id: 'a1',
  company: 'Acme',
  role: 'Intern',
  status: 'interviewing',
  location: 'Remote',
  jobUrl: 'https://acme.com/jobs/1',
  salary: 20000,
  appliedDate: '2026-01-15T00:00:00.000Z',
  followUpDate: '2026-02-01T00:00:00.000Z',
  notes: 'Good team',
  statusHistory: [
    { status: 'applied', changedAt: '2026-01-15T00:00:00.000Z' },
    { status: 'interviewing', changedAt: '2026-01-20T00:00:00.000Z' },
  ],
};

const setup = (props = {}) => {
  const onSubmit = vi.fn().mockResolvedValue();
  const onCancel = vi.fn();
  render(<ApplicationForm initial={null} onSubmit={onSubmit} onCancel={onCancel} {...props} />);
  return { onSubmit, onCancel, user: userEvent.setup() };
};

describe('ApplicationForm', () => {
  it('shows required-field errors and does not submit an empty form', async () => {
    const { onSubmit, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(screen.getByText('Company is required')).toBeInTheDocument();
    expect(screen.getByText('Role is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('clears a field error as soon as the user types', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await user.type(screen.getByLabelText('Company *'), 'A');
    expect(screen.queryByText('Company is required')).not.toBeInTheDocument();
    expect(screen.getByText('Role is required')).toBeInTheDocument();
  });

  it('validates URL and salary formats', async () => {
    const { onSubmit, user } = setup();
    await user.type(screen.getByLabelText('Company *'), 'Acme');
    await user.type(screen.getByLabelText('Role *'), 'Dev');
    await user.type(screen.getByLabelText('Job posting URL'), 'acme.com');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(screen.getByText(/full URL starting with http/)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits a trimmed payload for a new application', async () => {
    const { onSubmit, user } = setup();
    await user.type(screen.getByLabelText('Company *'), '  Acme  ');
    await user.type(screen.getByLabelText('Role *'), 'Dev');
    await user.selectOptions(screen.getByLabelText('Status'), 'wishlist');
    await user.type(screen.getByLabelText('Salary / stipend'), '1500');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      company: 'Acme', role: 'Dev', status: 'wishlist', salary: 1500, followUpDate: null, jobUrl: '',
    });
  });

  it('pre-fills an existing application and shows its status history', () => {
    setup({ initial: existing });
    expect(screen.getByRole('heading', { name: 'Edit application' })).toBeInTheDocument();
    expect(screen.getByLabelText('Company *')).toHaveValue('Acme');
    expect(screen.getByLabelText('Status')).toHaveValue('interviewing');
    expect(screen.getByLabelText('Date applied')).toHaveValue('2026-01-15');
    expect(screen.getByLabelText('Follow-up on')).toHaveValue('2026-02-01');
    expect(screen.getByLabelText('Salary / stipend')).toHaveValue(20000);
    expect(screen.getByText('Status history')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('sends null / empty values when optional fields are cleared on edit', async () => {
    const { onSubmit, user } = setup({ initial: existing });
    await user.clear(screen.getByLabelText('Salary / stipend'));
    await user.clear(screen.getByLabelText('Job posting URL'));
    await user.clear(screen.getByLabelText('Follow-up on'));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit.mock.calls[0][0]).toMatchObject({ salary: null, jobUrl: '', followUpDate: null });
  });

  it('shows server field errors next to the matching inputs', async () => {
    const onSubmit = vi.fn().mockRejectedValue(
      new ApiRequestError('Validation failed', 400, [{ field: 'jobUrl', message: 'Job URL must be a valid http(s) URL' }])
    );
    const { user } = setup({ initial: existing, onSubmit });
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Job URL must be a valid http(s) URL')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Please fix the highlighted fields.');
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled(); // can retry
  });

  it('shows a general server error in the banner', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new ApiRequestError('Cannot reach the server.', 0));
    const { user } = setup({ initial: existing, onSubmit });
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
  });

  it('calls onCancel', async () => {
    const { onCancel, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalled();
  });
});

describe('form helpers', () => {
  const blank = { company: 'A', role: 'B', status: 'applied', location: '', jobUrl: '', salary: '', appliedDate: '', followUpDate: '', notes: '' };

  it('accepts minimal valid input', () => {
    expect(validateApplication(blank)).toEqual({});
  });

  it.each([['-1'], ['abc']])('rejects salary %s', (salary) => {
    expect(validateApplication({ ...blank, salary })).toHaveProperty('salary');
  });

  it('omits appliedDate when empty so the server default applies', () => {
    expect(toPayload(blank)).not.toHaveProperty('appliedDate');
    expect(toPayload({ ...blank, appliedDate: '2026-01-01' }).appliedDate).toBe('2026-01-01');
  });
});
