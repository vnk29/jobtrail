import { SORT_OPTIONS } from '../constants';

export default function Toolbar({
  search, onSearch, sort, onSort, view, onViewChange, onAdd, onExport, canExport,
}) {
  return (
    <div className="toolbar">
      <input
        type="search"
        placeholder="Search company, role or location..."
        value={search}
        onChange={(e) => onSearch(e.target.value)}
        aria-label="Search applications"
        maxLength={100}
      />
      <select value={sort} onChange={(e) => onSort(e.target.value)} aria-label="Sort by">
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <div className="segmented" role="group" aria-label="View">
        <button className={view === 'list' ? 'active' : ''} aria-pressed={view === 'list'} onClick={() => onViewChange('list')}>
          List
        </button>
        <button className={view === 'board' ? 'active' : ''} aria-pressed={view === 'board'} onClick={() => onViewChange('board')}>
          Board
        </button>
      </div>
      <button className="btn" onClick={onExport} disabled={!canExport} title="Download as CSV">
        Export CSV
      </button>
      <button className="btn primary" onClick={onAdd}>+ Add application</button>
    </div>
  );
}
