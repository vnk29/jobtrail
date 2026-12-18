import { useCallback, useEffect, useState } from 'react';
import {
  createApplication,
  deleteApplication,
  exportApplications,
  getApplication,
  updateApplication,
} from '../api/applications';
import { useAuth } from '../context/authContext';
import useApplications from '../hooks/useApplications';
import useDebounce from '../hooks/useDebounce';
import { BOARD_LIMIT, PAGE_SIZE, STATUS_LABELS } from '../constants';
import StatsBar from '../components/StatsBar';
import Toolbar from '../components/Toolbar';
import ApplicationList from '../components/ApplicationList';
import BoardView from '../components/BoardView';
import ApplicationForm from '../components/ApplicationForm';
import FollowUpPanel from '../components/FollowUpPanel';
import Pagination from '../components/Pagination';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import Toast from '../components/Toast';

const VIEW_KEY = 'jobtrail_view';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [view, setView] = useState(() => localStorage.getItem(VIEW_KEY) || 'list');
  const [status, setStatus] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [sort, setSort] = useState('-appliedDate');
  const [editing, setEditing] = useState(null); // null = closed, {} = new, application = edit
  const [deleting, setDeleting] = useState(null);
  const [toast, setToast] = useState(null);

  const search = useDebounce(searchInput.trim());
  const isBoard = view === 'board';

  // The page number belongs to one combination of filters: when any filter
  // changes, the stored page no longer matches and we are back on page 1.
  const filterKey = JSON.stringify([status, search, sort, view]);
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (p) => setPageState({ key: filterKey, page: p });

  // The board always shows every status in columns, so it ignores the status
  // filter and pagination.
  const { items, setItems, pagination, stats, hasLoaded, error, reload } = useApplications(
    isBoard
      ? { status: '', search, sort, page: 1, limit: BOARD_LIMIT }
      : { status, search, sort, page, limit: PAGE_SIZE }
  );

  useEffect(() => localStorage.setItem(VIEW_KEY, view), [view]);

  const notify = useCallback((message, tone = 'info') => setToast({ message, tone, key: Date.now() }), []);
  const clearToast = useCallback(() => setToast(null), []);

  // Follow-up chips only carry a summary, so load the full record to edit.
  async function openById(id) {
    try {
      setEditing(await getApplication(id));
    } catch (err) {
      notify(`Could not open application: ${err.message}`, 'error');
    }
  }

  async function handleSave(payload) {
    // Errors are thrown back to the form so it can show them next to fields.
    if (editing?.id) {
      await updateApplication(editing.id, payload);
      notify('Application updated', 'success');
    } else {
      await createApplication(payload);
      notify('Application added', 'success');
    }
    setEditing(null);
    reload();
  }

  async function handleStatusChange(app, newStatus) {
    if (app.status === newStatus) return;
    // Optimistic update: move the card immediately, undo if the API fails.
    const previous = items;
    setItems((list) => list.map((a) => (a.id === app.id ? { ...a, status: newStatus } : a)));
    try {
      await updateApplication(app.id, { status: newStatus });
      notify(`${app.company} moved to ${STATUS_LABELS[newStatus]}`, 'success');
      reload();
    } catch (err) {
      setItems(previous);
      notify(`Could not update status: ${err.message}`, 'error');
    }
  }

  async function confirmDelete() {
    const app = deleting;
    setDeleting(null);
    try {
      await deleteApplication(app.id);
      notify('Application deleted', 'success');
      // Deleting the only item on a later page: go back a page instead.
      if (!isBoard && items.length === 1 && page > 1) setPage(page - 1);
      else reload();
    } catch (err) {
      notify(`Could not delete: ${err.message}`, 'error');
    }
  }

  async function handleExport() {
    try {
      const blob = await exportApplications({ status: isBoard ? '' : status, search, sort });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'jobtrail-applications.csv';
      a.click();
      // Revoke later: revoking immediately can cancel the download in some browsers.
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      notify(`Export failed: ${err.message}`, 'error');
    }
  }

  const hasFilters = Boolean(search || (!isBoard && status));

  return (
    <div className="container">
      <header className="header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">JT</span>
          <span>JobTrail</span>
        </div>
        <div className="user-menu">
          <span className="muted">Hi, {user.name}</span>
          <button className="btn small" onClick={logout}>Log out</button>
        </div>
      </header>

      <StatsBar stats={stats} active={isBoard ? '' : status} onSelect={setStatus} disabled={isBoard} />
      <FollowUpPanel followUps={stats?.followUps} onOpen={(a) => openById(a.id)} />

      <Toolbar
        search={searchInput}
        onSearch={setSearchInput}
        sort={sort}
        onSort={setSort}
        view={view}
        onViewChange={setView}
        onAdd={() => setEditing({})}
        onExport={handleExport}
        canExport={pagination.total > 0}
      />

      {error && (
        <div className="alert" role="alert">
          {error} <button className="btn small" onClick={reload}>Retry</button>
        </div>
      )}

      {!error && !hasLoaded && <p className="empty">Loading...</p>}

      {!error && hasLoaded && (
        isBoard ? (
          <>
            <BoardView
              items={items}
              onEdit={setEditing}
              onDelete={setDeleting}
              onStatusChange={handleStatusChange}
            />
            {pagination.total > BOARD_LIMIT && (
              <p className="muted small-note">
                Showing the first {BOARD_LIMIT} of {pagination.total}. Use search or the list view to see the rest.
              </p>
            )}
          </>
        ) : (
          <>
            <ApplicationList
              items={items}
              hasFilters={hasFilters}
              onEdit={setEditing}
              onDelete={setDeleting}
              onStatusChange={handleStatusChange}
              onAdd={() => setEditing({})}
            />
            <Pagination page={pagination.page} totalPages={pagination.totalPages} onChange={setPage} />
          </>
        )
      )}

      {editing && (
        <Modal onClose={() => setEditing(null)} labelledBy="form-title">
          <ApplicationForm
            initial={editing.id ? editing : null}
            onSubmit={handleSave}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete application?"
          message={`${deleting.role} at ${deleting.company} will be permanently deleted.`}
          confirmLabel="Delete"
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}

      {toast && <Toast key={toast.key} message={toast.message} tone={toast.tone} onDone={clearToast} />}
    </div>
  );
}
