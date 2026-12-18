import { useState } from 'react';
import { STATUSES, STATUS_LABELS } from '../constants';

const EMPTY = { company: '', role: '', status: 'applied', location: '', jobUrl: '', salary: '', appliedDate: '', notes: '' };

// Convert an API record into form field values (all strings).
function toForm(app) {
  if (!app) return { ...EMPTY, appliedDate: new Date().toISOString().slice(0, 10) };
  return {
    ...EMPTY,
    ...app,
    salary: app.salary ?? '',
    appliedDate: app.appliedDate ? app.appliedDate.slice(0, 10) : '',
  };
}

// Client-side checks mirror the server rules so users get instant feedback.
// The server still validates everything; its errors are shown the same way.
function validate(v) {
  const errors = {};
  if (!v.company.trim()) errors.company = 'Company is required';
  if (!v.role.trim()) errors.role = 'Role is required';
  if (v.jobUrl && !/^https?:\/\/\S+\.\S+/.test(v.jobUrl)) errors.jobUrl = 'Enter a full URL starting with http:// or https://';
  if (v.salary !== '' && (Number.isNaN(Number(v.salary)) || Number(v.salary) < 0)) errors.salary = 'Salary must be a positive number';
  return errors;
}

export default function ApplicationForm({ initial, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => toForm(initial));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setErrors((errs) => ({ ...errs, [field]: undefined }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validate(values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    const payload = {
      company: values.company.trim(),
      role: values.role.trim(),
      status: values.status,
      location: values.location.trim(),
      jobUrl: values.jobUrl.trim(),
      salary: values.salary === '' ? null : Number(values.salary),
      notes: values.notes.trim(),
      ...(values.appliedDate && { appliedDate: values.appliedDate }),
    };

    setSaving(true);
    setFormError('');
    try {
      await onSubmit(payload);
    } catch (err) {
      // Map server field errors back onto the inputs.
      const fieldErrors = Object.fromEntries((err.details || []).map((d) => [d.field, d.message]));
      setErrors(fieldErrors);
      setFormError(err.message);
      setSaving(false);
    }
  }

  const field = (name, label, input) => (
    <label className={`field ${errors[name] ? 'has-error' : ''}`}>
      <span>{label}</span>
      {input}
      {errors[name] && <small className="error-text">{errors[name]}</small>}
    </label>
  );

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <h2>{initial ? 'Edit application' : 'New application'}</h2>
      {formError && <div className="alert">{formError}</div>}

      <div className="grid">
        {field('company', 'Company *', <input value={values.company} onChange={set('company')} maxLength={100} autoFocus />)}
        {field('role', 'Role *', <input value={values.role} onChange={set('role')} maxLength={100} />)}
        {field('status', 'Status', (
          <select value={values.status} onChange={set('status')}>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
        ))}
        {field('appliedDate', 'Date applied', <input type="date" value={values.appliedDate} onChange={set('appliedDate')} />)}
        {field('location', 'Location', <input value={values.location} onChange={set('location')} maxLength={100} />)}
        {field('salary', 'Salary / stipend', <input type="number" min="0" value={values.salary} onChange={set('salary')} />)}
      </div>
      {field('jobUrl', 'Job posting URL', <input type="url" value={values.jobUrl} onChange={set('jobUrl')} placeholder="https://..." />)}
      {field('notes', 'Notes', <textarea rows={3} value={values.notes} onChange={set('notes')} maxLength={2000} />)}

      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
      </div>
    </form>
  );
}
