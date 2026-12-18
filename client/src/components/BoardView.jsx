import { useState } from 'react';
import { STATUSES, STATUS_LABELS } from '../constants';
import ApplicationCard from './ApplicationCard';

/**
 * Kanban board: one column per status. Cards can be dragged between columns
 * (mouse) or moved with the status dropdown on each card (keyboard).
 */
export default function BoardView({ items, onEdit, onDelete, onStatusChange }) {
  const [dropTarget, setDropTarget] = useState(null);

  function handleDrop(e, status) {
    e.preventDefault();
    setDropTarget(null);
    const id = e.dataTransfer.getData('text/plain');
    const app = items.find((a) => a.id === id);
    if (app && app.status !== status) onStatusChange(app, status);
  }

  return (
    <div className="board">
      {STATUSES.map((status) => {
        const column = items.filter((a) => a.status === status);
        return (
          <section
            key={status}
            className={`column column-${status} ${dropTarget === status ? 'drop-target' : ''}`}
            aria-label={`${STATUS_LABELS[status]} column`}
            data-testid={`column-${status}`}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (dropTarget !== status) setDropTarget(status);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setDropTarget(null);
            }}
            onDrop={(e) => handleDrop(e, status)}
          >
            <header className="column-header">
              <span>{STATUS_LABELS[status]}</span>
              <span className="column-count">{column.length}</span>
            </header>
            <div className="column-body">
              {column.length === 0 && <p className="column-empty">Drop here</p>}
              {column.map((app) => (
                <ApplicationCard
                  key={app.id}
                  app={app}
                  compact
                  draggable
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onStatusChange={onStatusChange}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
