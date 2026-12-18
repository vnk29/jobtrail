import { useCallback, useEffect, useState } from 'react';
import { getStats, listApplications } from '../api/applications';

const EMPTY = { key: null, items: [], pagination: { page: 1, totalPages: 1, total: 0 }, stats: null, error: '' };

/**
 * Loads the application list (for the given query) and the dashboard stats.
 *
 * - `loading` is derived: true until the result for the current query has
 *   arrived. Previous results stay on screen meanwhile, so the page doesn't
 *   flash empty while filtering.
 * - A response for an outdated query (e.g. an older search) is ignored.
 * - `reload()` refetches; `setItems()` allows optimistic updates.
 */
export default function useApplications({ status, search, sort, page, limit }) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState(EMPTY);

  const requestKey = JSON.stringify([status, search, sort, page, limit, version]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listApplications({ status, search, sort, page, limit }), getStats()])
      .then(([list, stats]) => {
        if (!cancelled) {
          setResult({ key: requestKey, items: list.data, pagination: list.pagination, stats, error: '' });
        }
      })
      .catch((err) => {
        if (!cancelled) setResult((r) => ({ ...r, key: requestKey, error: err.message }));
      });
    return () => {
      cancelled = true;
    };
  }, [requestKey, status, search, sort, page, limit]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setItems = useCallback(
    (update) => setResult((r) => ({ ...r, items: typeof update === 'function' ? update(r.items) : update })),
    []
  );

  return {
    items: result.items,
    pagination: result.pagination,
    stats: result.stats,
    error: result.error,
    loading: result.key !== requestKey,
    hasLoaded: result.key !== null,
    reload,
    setItems,
  };
}
