import { SORT_OPTIONS } from '../constants';

export default function Toolbar({ search, onSearch, sort, onSort, onAdd }) {
  return (
    <div className="toolbar">
      <input
        type="search"
        placeholder="Search company, role or location..."
        value={search}
        onChange={(e) => onSearch(e.target.value)}
        aria-label="Search applications"
      />
      <select value={sort} onChange={(e) => onSort(e.target.value)} aria-label="Sort">
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <button className="btn primary" onClick={onAdd}>+ Add application</button>
    </div>
  );
}
