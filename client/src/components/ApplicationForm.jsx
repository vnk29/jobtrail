import { useState } from 'react';
import { STATUSES, STATUS_LABELS } from '../constants';
import { formatDate } from '../utils/dates';
import { toForm, toPayload, validateApplication } from '../utils/applicationForm';
import FormField from './FormField';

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
    const clientErrors = validateApplication(values);
    setErrors(clientErrors);
    setFormError('');
    if (Object.keys(clientErrors).length) return;

    setSaving(true);
    try {
      await onSubmit(toPayload(values));
    } catch (err) {
      // Show server field errors next to the matching inputs.
      setErrors(Object.fromEntries((err.details || []).map((d) => [d.field, d.message])));
      // Field problems are shown on the inputs; the banner says what to do.
      setFormError(err.details?.length ? 'Please fix the highlighted fields.' : err.message);
      setSaving(false);
    }
  }

  const field = (name, label, input) => (
    <FormField label={label} error={errors[name]}>{input}</FormField>
  );

  const history = initial?.statusHistory || [];

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <h2 id="form-title">{initial ? 'Edit application' : 'New application'}</h2>
      {formError && <div className="alert" role="alert">{formError}</div>}

      <div className="grid">
        {field('company', 'Company *', <input name="company" value={values.company} onChange={set('company')} maxLength={100} autoFocus />)}
        {field('role', 'Role *', <input name="role" value={values.role} onChange={set('role')} maxLength={100} />)}
        {field('status', 'Status', (
          <select name="status" value={values.status} onChange={set('status')}>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
        ))}
        {field('location', 'Location', <input name="location" value={values.location} onChange={set('location')} maxLength={100} />)}
        {field('appliedDate', 'Date applied', <input name="appliedDate" type="date" value={values.appliedDate} onChange={set('appliedDate')} />)}
        {field('followUpDate', 'Follow-up on', <input name="followUpDate" type="date" value={values.followUpDate} onChange={set('followUpDate')} />)}
        {field('salary', 'Salary / stipend', <input name="salary" type="number" min="0" step="any" inputMode="decimal" value={values.salary} onChange={set('salary')} />)}
        {field('jobUrl', 'Job posting URL', <input name="jobUrl" type="url" value={values.jobUrl} onChange={set('jobUrl')} placeholder="https://..." />)}
      </div>
      {field('notes', 'Notes', <textarea name="notes" rows={3} value={values.notes} onChange={set('notes')} maxLength={2000} />)}

      {history.length > 0 && (
        <div className="timeline">
          <span className="timeline-title">Status history</span>
          <ol>
            {history.map((h, i) => (
              <li key={`${h.status}-${h.changedAt}-${i}`}>
                <span className={`dot dot-${h.status}`} aria-hidden="true" />
                {STATUS_LABELS[h.status]}
                <span className="muted"> · {formatDate(h.changedAt)}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
      </div>
    </form>
  );
}
