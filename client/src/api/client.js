const API_BASE = import.meta.env.VITE_API_URL || '';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload?.success) {
    const errMsg = payload?.error?.message || `Request failed with status ${response.status}`;
    const err = new Error(errMsg);
    err.details = payload?.error?.details || null;
    throw err;
  }

  return payload.data;
}

export const api = {
  getDashboard: () => request('/api/dashboard'),
  seedDemo: (force = false) =>
    request('/api/dashboard/seed', {
      method: 'POST',
      body: JSON.stringify({ force }),
    }),

  listServices: (params = {}) => {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    if (params.environment) query.set('environment', params.environment);
    if (params.search) query.set('search', params.search);
    const qs = query.toString();
    return request(`/api/services${qs ? `?${qs}` : ''}`);
  },
  createService: (body) =>
    request('/api/services', { method: 'POST', body: JSON.stringify(body) }),
  updateService: (id, body) =>
    request(`/api/services/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteService: (id) => request(`/api/services/${id}`, { method: 'DELETE' }),
  getServiceImpact: (id) => request(`/api/services/${id}/impact`),

  listFeatures: () => request('/api/features'),
  createFeature: (body) =>
    request('/api/features', { method: 'POST', body: JSON.stringify(body) }),
  deleteFeature: (id) => request(`/api/features/${id}`, { method: 'DELETE' }),

  listIncidents: (params = {}) => {
    const query = new URLSearchParams();
    if (params.severity) query.set('severity', params.severity);
    if (params.status) query.set('status', params.status);
    const qs = query.toString();
    return request(`/api/incidents${qs ? `?${qs}` : ''}`);
  },
  createIncident: (body) =>
    request('/api/incidents', { method: 'POST', body: JSON.stringify(body) }),
  updateIncident: (id, body) =>
    request(`/api/incidents/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteIncident: (id) => request(`/api/incidents/${id}`, { method: 'DELETE' }),
};
