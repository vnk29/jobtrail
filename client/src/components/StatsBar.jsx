import { STATUSES, STATUS_LABELS } from '../constants';

// Status counters that double as filter buttons, plus the response rate.
export default function StatsBar({ stats, active, onSelect, disabled = false }) {
  const count = (s) => stats?.byStatus?.[s] ?? 0;

  return (
    <section className="stats" aria-label="Application statistics">
      <button
        className={`stat ${active === '' ? 'active' : ''}`}
        onClick={() => onSelect('')}
        aria-pressed={active === ''}
        disabled={disabled}
      >
        <span className="stat-count">{stats?.total ?? 0}</span>
        <span className="stat-label">All</span>
      </button>
      {STATUSES.map((s) => (
        <button
          key={s}
          className={`stat stat-${s} ${active === s ? 'active' : ''}`}
          onClick={() => onSelect(active === s ? '' : s)}
          aria-pressed={active === s}
          disabled={disabled}
        >
          <span className="stat-count">{count(s)}</span>
          <span className="stat-label">{STATUS_LABELS[s]}</span>
        </button>
      ))}
      <div className="stat stat-rate" title="Applications that reached an interview or offer, out of those sent (wishlist excluded)">
        <span className="stat-count">{stats?.responseRate ?? 0}%</span>
        <span className="stat-label">Response rate</span>
      </div>
    </section>
  );
}
