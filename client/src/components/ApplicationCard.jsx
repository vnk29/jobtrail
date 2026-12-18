import { CLOSED_STATUSES, STATUSES, STATUS_LABELS } from '../constants';
import { followUpInfo, formatDate } from '../utils/dates';

/** One application, used by both the list and the board. */
export default function ApplicationCard({ app, onEdit, onDelete, onStatusChange, compact = false, draggable = false }) {
  const followUp = CLOSED_STATUSES.includes(app.status) ? null : followUpInfo(app.followUpDate);

  return (
    <article
      className={`card ${compact ? 'card-compact' : ''}`}
      draggable={draggable}
      onDragStart={draggable ? (e) => {
        e.dataTransfer.setData('text/plain', app.id);
        e.dataTransfer.effectAllowed = 'move';
      } : undefined}
      aria-label={`${app.role} at ${app.company}`}
    >
      <div className="card-main">
        <div className="card-title">
          <strong>{app.role}</strong>
          <span className="muted"> at {app.company}</span>
        </div>
        <div className="card-meta muted">
          {app.location && <span>{app.location}</span>}
          {app.appliedDate && app.status !== 'wishlist' && <span>Applied {formatDate(app.appliedDate)}</span>}
          {app.salary != null && <span>{app.salary.toLocaleString()}</span>}
          {app.jobUrl && (
            <a href={app.jobUrl} target="_blank" rel="noopener noreferrer">Job posting</a>
          )}
        </div>
        {followUp && <span className={`chip chip-${followUp.tone}`}>{followUp.label}</span>}
        {!compact && app.notes && <p className="card-notes">{app.notes}</p>}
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
        <button className="btn small" onClick={() => onEdit(app)} aria-label={`Edit ${app.company}`}>Edit</button>
        <button className="btn small danger" onClick={() => onDelete(app)} aria-label={`Delete ${app.company}`}>Delete</button>
      </div>
    </article>
  );
}
