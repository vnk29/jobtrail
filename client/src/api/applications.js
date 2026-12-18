import { apiRequest } from './client';

const toQuery = (params) => {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.set(k, v);
  });
  const s = qs.toString();
  return s ? `?${s}` : '';
};

export const listApplications = ({ status, search, sort, page, limit }) =>
  apiRequest(`/applications${toQuery({ status, search, sort, page, limit })}`);

export const getStats = () => apiRequest('/applications/stats').then((r) => r.data);

export const createApplication = (data) =>
  apiRequest('/applications', { method: 'POST', body: data }).then((r) => r.data);

export const updateApplication = (id, data) =>
  apiRequest(`/applications/${id}`, { method: 'PATCH', body: data }).then((r) => r.data);

export const deleteApplication = (id) => apiRequest(`/applications/${id}`, { method: 'DELETE' });

export const exportApplications = ({ status, search, sort }) =>
  apiRequest(`/applications/export${toQuery({ status, search, sort })}`, {}, 'blob');

export const getApplication = (id) => apiRequest(`/applications/${id}`).then((r) => r.data);
