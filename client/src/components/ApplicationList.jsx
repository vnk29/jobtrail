import { STATUSES, STATUS_LABELS } from '../constants';

const formatDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '-');

export default function ApplicationList({ items, onEdit, onDelete, onStatusChange }) {
  if (items.length === 0) {
    return <p className="empty">No applications found. Add one to get started.</p>;
  }

  return (
    <ul className="list">
      {items.map((app) => (
        <li key={app.id} className="card">
          <div className="card-main">
            <div className="card-title">
              <strong>{app.role}</strong>
              <span className="muted"> at {app.company}</span>
            </div>
            <div className="card-meta muted">
              {app.location && <span>{app.location}</span>}
              <span>Applied {formatDate(app.appliedDate)}</span>
              {app.salary != null && <span>{app.salary.toLocaleString()}</span>}
              {app.jobUrl && <a href={app.jobUrl} target="_blank" rel="noreferrer">Posting</a>}
            </div>
            {app.notes && <p className="card-notes">{app.notes}</p>}
          </div>
          <div className="card-actions">
            <select
              className={`badge badge-${app.status}`}
              value={app.status}
              onChange={(e) => onStatusChange(app, e.target.value)}
              aria-label={`Status for ${app.company}`}
            >
              {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
            </select>
            <button className="btn small" onClick={() => onEdit(app)}>Edit</button>
            <button className="btn small danger" onClick={() => onDelete(app)}>Delete</button>
          </div>
        </li>
      ))}
    </ul>
  );
}
