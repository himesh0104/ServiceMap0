import React, { useState } from 'react';
import { X } from 'lucide-react';

export function ServiceFormModal({ initialService, allServices, onClose, onSave }) {
  const isEditing = Boolean(initialService);
  const [name, setName] = useState(initialService?.name || '');
  const [domain, setDomain] = useState(initialService?.domain || 'Core Platform');
  const [ownerTeam, setOwnerTeam] = useState(initialService?.ownerTeam || '');
  const [environment, setEnvironment] = useState(initialService?.environment || 'production');
  const [status, setStatus] = useState(initialService?.status || 'healthy');
  const [avgLatencyMs, setAvgLatencyMs] = useState(initialService?.avgLatencyMs ?? 45);
  const [repoUrl, setRepoUrl] = useState(initialService?.repoUrl || '');
  const [techStackText, setTechStackText] = useState((initialService?.techStack || []).join(', '));
  const [description, setDescription] = useState(initialService?.description || '');
  const [dependencies, setDependencies] = useState(
    (initialService?.dependencies || []).map((d) => String(d._id || d))
  );
  const [endpointsText, setEndpointsText] = useState(
    (initialService?.endpoints || [])
      .map((ep) => `${ep.method} ${ep.path}${ep.description ? ` | ${ep.description}` : ''}`)
      .join('\n')
  );
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const toggleDep = (depId) => {
    setDependencies((prev) =>
      prev.includes(depId) ? prev.filter((id) => id !== depId) : [...prev, depId]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const parsedEndpoints = endpointsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [left, desc] = line.split('|').map((p) => p.trim());
          const parts = left.split(/\s+/);
          const method = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(parts[0]?.toUpperCase())
            ? parts[0].toUpperCase()
            : 'GET';
          const path = parts.length > 1 ? parts.slice(1).join(' ') : parts[0];
          return { method, path, description: desc || '' };
        });

      await onSave({
        name: name.trim(),
        domain: domain.trim(),
        ownerTeam: ownerTeam.trim(),
        environment,
        status,
        avgLatencyMs: Number(avgLatencyMs),
        repoUrl: repoUrl.trim(),
        description: description.trim(),
        techStack: techStackText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        dependencies,
        endpoints: parsedEndpoints,
      });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const availableDeps = allServices.filter((s) => String(s._id) !== String(initialService?._id || ''));

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="panel-header">
          <h3 className="panel-title">{isEditing ? `Edit ${initialService.name}` : 'Register New Service'}</h3>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </div>

        {error && <div className="alert-banner alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="form-grid">
          <div className="form-field">
            <label className="form-label">Service Name *</label>
            <input
              className="input"
              required
              placeholder="e.g. context-graph-engine"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label">Owner Team *</label>
            <input
              className="input"
              required
              placeholder="e.g. Platform Core"
              value={ownerTeam}
              onChange={(e) => setOwnerTeam(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label">Domain</label>
            <input
              className="input"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label">Environment</label>
            <select className="select" value={environment} onChange={(e) => setEnvironment(e.target.value)}>
              <option value="production">Production</option>
              <option value="staging">Staging</option>
              <option value="development">Development</option>
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">Health Status</label>
            <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="healthy">Healthy</option>
              <option value="degraded">Degraded</option>
              <option value="down">Down</option>
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">Avg Latency (ms)</label>
            <input
              className="input"
              type="number"
              min="0"
              value={avgLatencyMs}
              onChange={(e) => setAvgLatencyMs(e.target.value)}
            />
          </div>

          <div className="form-field full">
            <label className="form-label">Tech Stack (comma-separated)</label>
            <input
              className="input"
              placeholder="Node.js, Express, MongoDB"
              value={techStackText}
              onChange={(e) => setTechStackText(e.target.value)}
            />
          </div>

          <div className="form-field full">
            <label className="form-label">GitHub / Repository URL</label>
            <input
              className="input"
              placeholder="https://github.com/org/repo"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
            />
          </div>

          <div className="form-field full">
            <label className="form-label">Description</label>
            <textarea
              className="textarea"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="form-field full">
            <label className="form-label">Endpoints (one per line: METHOD /path | optional description)</label>
            <textarea
              className="textarea mono"
              rows={3}
              placeholder="GET /api/health | Health check&#10;POST /api/index | Trigger repo scan"
              value={endpointsText}
              onChange={(e) => setEndpointsText(e.target.value)}
            />
          </div>

          <div className="form-field full">
            <label className="form-label">Downstream Dependencies (cycles prevented automatically)</label>
            {availableDeps.length === 0 ? (
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>No other services available to link.</span>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                {availableDeps.map((svc) => {
                  const svcId = String(svc._id);
                  const checked = dependencies.includes(svcId);
                  return (
                    <label
                      key={svcId}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.3rem 0.6rem',
                        borderRadius: '7px',
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                        background: checked ? 'rgba(99, 102, 241, 0.2)' : '#090d16',
                        border: `1px solid ${checked ? '#6366f1' : '#243147'}`,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDep(svcId)}
                      />
                      <span className="mono">{svc.name}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.4rem' }}>
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Service'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
