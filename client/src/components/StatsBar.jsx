import { STATUSES, STATUS_LABELS } from '../constants';

// Status counters that double as filter buttons.
export default function StatsBar({ stats, active, onSelect }) {
  const total = stats?.total ?? 0;
  return (
    <div className="stats" role="group" aria-label="Filter by status">
      <button className={`stat ${active === '' ? 'active' : ''}`} onClick={() => onSelect('')}>
        <span className="stat-count">{total}</span>
        <span className="stat-label">All</span>
      </button>
      {STATUSES.map((s) => (
        <button
          key={s}
          className={`stat stat-${s} ${active === s ? 'active' : ''}`}
          onClick={() => onSelect(active === s ? '' : s)}
          aria-pressed={active === s}
        >
          <span className="stat-count">{stats?.byStatus?.[s] ?? 0}</span>
          <span className="stat-label">{STATUS_LABELS[s]}</span>
        </button>
      ))}
    </div>
  );
}
