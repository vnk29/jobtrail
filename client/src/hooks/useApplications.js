import { useCallback, useEffect, useState } from 'react';
import { getStats, listApplications } from '../api/applications';

/**
 * Loads the application list (for the given filters) and the status stats.
 * Returns the data plus a `reload` function to call after any change.
 */
export default function useApplications(filters) {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const { status, search, sort, page, limit } = filters;

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [list, s] = await Promise.all([
        listApplications({ status, search, sort, page, limit }),
        getStats(),
      ]);
      setItems(list.data);
      setPagination(list.pagination);
      setStats(s);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [status, search, sort, page, limit]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { items, pagination, stats, loading, error, reload };
}
