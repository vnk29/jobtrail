import { toInputDate, todayInput } from './dates';

const EMPTY = {
  company: '', role: '', status: 'applied', location: '', jobUrl: '',
  salary: '', appliedDate: '', followUpDate: '', notes: '',
};

// Convert an API record into form values (inputs work with strings).
export function toForm(app) {
  if (!app) return { ...EMPTY, appliedDate: todayInput() };
  return {
    company: app.company ?? '',
    role: app.role ?? '',
    status: app.status ?? 'applied',
    location: app.location ?? '',
    jobUrl: app.jobUrl ?? '',
    salary: app.salary ?? '',
    appliedDate: toInputDate(app.appliedDate),
    followUpDate: toInputDate(app.followUpDate),
    notes: app.notes ?? '',
  };
}

const URL_RE = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

// Client-side checks mirror the server rules so users get instant feedback.
// The server still validates everything; its errors are shown the same way.
export function validateApplication(v) {
  const errors = {};
  if (!v.company.trim()) errors.company = 'Company is required';
  if (!v.role.trim()) errors.role = 'Role is required';
  if (v.jobUrl.trim() && !URL_RE.test(v.jobUrl.trim())) errors.jobUrl = 'Enter a full URL starting with http:// or https://';
  if (v.salary !== '' && (!Number.isFinite(Number(v.salary)) || Number(v.salary) < 0)) {
    errors.salary = 'Salary must be a positive number';
  }
  return errors;
}

// Form values -> API payload. Empty optional fields are sent as null / ""
// so that clearing a field on edit actually clears it on the server.
export function toPayload(v) {
  return {
    company: v.company.trim(),
    role: v.role.trim(),
    status: v.status,
    location: v.location.trim(),
    jobUrl: v.jobUrl.trim(),
    salary: v.salary === '' ? null : Number(v.salary),
    followUpDate: v.followUpDate || null,
    notes: v.notes.trim(),
    ...(v.appliedDate && { appliedDate: v.appliedDate }),
  };
}
