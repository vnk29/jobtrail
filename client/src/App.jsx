import { useEffect, useState } from 'react';
import { createApplication, deleteApplication, updateApplication } from './api/applications';
import useApplications from './hooks/useApplications';
import useDebounce from './hooks/useDebounce';
import { PAGE_SIZE } from './constants';
import StatsBar from './components/StatsBar';
import Toolbar from './components/Toolbar';
import ApplicationList from './components/ApplicationList';
import ApplicationForm from './components/ApplicationForm';
import Pagination from './components/Pagination';
import Modal from './components/Modal';

export default function App() {
  const [status, setStatus] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [sort, setSort] = useState('-appliedDate');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // null = closed, {} = new, app = edit
  const [toast, setToast] = useState('');

  const search = useDebounce(searchInput.trim());
  const { items, pagination, stats, loading, error, reload } = useApplications({
    status, search, sort, page, limit: PAGE_SIZE,
  });

  // Any filter change should start from the first page.
  useEffect(() => setPage(1), [status, search, sort]);

  // If the last item on a page was deleted, step back a page.
  useEffect(() => {
    if (!loading && page > pagination.totalPages) setPage(pagination.totalPages);
  }, [loading, page, pagination.totalPages]);

  function notify(message) {
    setToast(message);
    setTimeout(() => setToast(''), 3000);
  }

  async function handleSave(payload) {
    if (editing?.id) {
      await updateApplication(editing.id, payload);
      notify('Application updated');
    } else {
      await createApplication(payload);
      notify('Application added');
    }
    setEditing(null);
    reload();
  }

  async function handleStatusChange(app, newStatus) {
    try {
      await updateApplication(app.id, { status: newStatus });
      reload();
    } catch (err) {
      notify(`Could not update status: ${err.message}`);
    }
  }

  async function handleDelete(app) {
    if (!window.confirm(`Delete ${app.role} at ${app.company}?`)) return;
    try {
      await deleteApplication(app.id);
      notify('Application deleted');
      reload();
    } catch (err) {
      notify(`Could not delete: ${err.message}`);
    }
  }

  return (
    <div className="container">
      <header className="header">
        <h1>JobTrail</h1>
        <p className="muted">Track every job application from wishlist to offer.</p>
      </header>

      <StatsBar stats={stats} active={status} onSelect={setStatus} />
      <Toolbar search={searchInput} onSearch={setSearchInput} sort={sort} onSort={setSort} onAdd={() => setEditing({})} />

      {error && (
        <div className="alert">
          {error} <button className="btn small" onClick={reload}>Retry</button>
        </div>
      )}

      {loading && items.length === 0 ? (
        <p className="empty">Loading...</p>
      ) : (
        !error && (
          <ApplicationList
            items={items}
            onEdit={setEditing}
            onDelete={handleDelete}
            onStatusChange={handleStatusChange}
          />
        )
      )}

      <Pagination page={pagination.page} totalPages={pagination.totalPages} onChange={setPage} />

      {editing && (
        <Modal onClose={() => setEditing(null)}>
          <ApplicationForm
            initial={editing.id ? editing : null}
            onSubmit={handleSave}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
