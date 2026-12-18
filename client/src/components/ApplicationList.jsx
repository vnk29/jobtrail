import ApplicationCard from './ApplicationCard';

export default function ApplicationList({ items, hasFilters, onEdit, onDelete, onStatusChange, onAdd }) {
  if (items.length === 0) {
    return hasFilters ? (
      <p className="empty">No applications match your filters.</p>
    ) : (
      <div className="empty">
        <p>No applications yet.</p>
        <button className="btn primary" onClick={onAdd}>Add your first application</button>
      </div>
    );
  }

  return (
    <ul className="list">
      {items.map((app) => (
        <li key={app.id}>
          <ApplicationCard app={app} onEdit={onEdit} onDelete={onDelete} onStatusChange={onStatusChange} />
        </li>
      ))}
    </ul>
  );
}
