import React, { useState } from 'react';
import { CheckCircle2, Plus, Trash2, X } from 'lucide-react';

export function IncidentPanel({
  incidents,
  services,
  severityFilter,
  statusFilter,
  onFilterChange,
  onCreateIncident,
  onUpdateIncident,
  onDeleteIncident,
}) {
  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState('');
  const [serviceId, setServiceId] = useState(services[0]?._id || '');
  const [severity, setSeverity] = useState('P1');
  const [summary, setSummary] = useState('');
  const [rootCause, setRootCause] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const openModal = () => {
    setError('');
    setTitle('');
    setServiceId(services[0]?._id || '');
    setSeverity('P1');
    setSummary('');
    setRootCause('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onCreateIncident({
        title: title.trim(),
        service: serviceId,
        severity,
        status: 'open',
        summary: summary.trim(),
        rootCause: rootCause.trim(),
      });
      setShowModal(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Incident & MTTR Log</h2>
          <p className="panel-subtitle">
            Track active disruptions, link them to services, and record resolution MTTR.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={services.length === 0}
          onClick={openModal}
        >
          <Plus size={16} /> Log Incident
        </button>
      </div>

      <div className="toolbar">
        <select
          className="select"
          value={severityFilter}
          onChange={(e) => onFilterChange({ severity: e.target.value, status: statusFilter })}
        >
          <option value="">All Severities</option>
          <option value="P0">P0 (Critical)</option>
          <option value="P1">P1 (High)</option>
          <option value="P2">P2 (Medium)</option>
          <option value="P3">P3 (Low)</option>
        </select>

        <select
          className="select"
          value={statusFilter}
          onChange={(e) => onFilterChange({ severity: severityFilter, status: e.target.value })}
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="investigating">Investigating</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>

      {incidents.length === 0 ? (
        <div className="empty-state">No incidents match the selected filters.</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Incident</th>
                <th>Service</th>
                <th>Severity</th>
                <th>Status</th>
                <th>MTTR</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {incidents.map((inc) => (
                <tr key={inc._id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{inc.title}</div>
                    {inc.summary && (
                      <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '0.15rem' }}>
                        {inc.summary}
                      </div>
                    )}
                    {inc.rootCause && (
                      <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '0.15rem' }}>
                        Root Cause: {inc.rootCause}
                      </div>
                    )}
                  </td>
                  <td className="mono">{inc.service?.name || '—'}</td>
                  <td>
                    <span className={`badge badge-${inc.severity}`}>{inc.severity}</span>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        inc.status === 'resolved'
                          ? 'badge-healthy'
                          : inc.status === 'investigating'
                            ? 'badge-degraded'
                            : 'badge-down'
                      }`}
                    >
                      {inc.status}
                    </span>
                  </td>
                  <td className="mono">
                    {typeof inc.mttrMinutes === 'number' ? `${inc.mttrMinutes}m` : '—'}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {inc.status === 'open' && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => onUpdateIncident(inc._id, { status: 'investigating' })}
                        >
                          Investigate
                        </button>
                      )}
                      {inc.status !== 'resolved' && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => onUpdateIncident(inc._id, { status: 'resolved' })}
                        >
                          <CheckCircle2 size={13} /> Resolve
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => onDeleteIncident(inc._id)}
                        aria-label={`Delete ${inc.title}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="panel-header">
              <h3 className="panel-title">Log Service Incident</h3>
              <button type="button" className="btn btn-sm" onClick={() => setShowModal(false)}>
                <X size={15} />
              </button>
            </div>

            {error && <div className="alert-banner alert-error">{error}</div>}

            <form onSubmit={handleSubmit} className="form-grid">
              <div className="form-field full">
                <label className="form-label">Incident Title *</label>
                <input
                  className="input"
                  required
                  placeholder="e.g. Elevated 502 errors on repo-ast-indexer"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label className="form-label">Impacted Service *</label>
                <select className="select" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                  {services.map((svc) => (
                    <option key={svc._id} value={svc._id}>{svc.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label className="form-label">Severity</label>
                <select className="select" value={severity} onChange={(e) => setSeverity(e.target.value)}>
                  <option value="P0">P0 — Critical Outage</option>
                  <option value="P1">P1 — Major Degradation</option>
                  <option value="P2">P2 — Minor Impact</option>
                  <option value="P3">P3 — Low / Cosmetic</option>
                </select>
              </div>

              <div className="form-field full">
                <label className="form-label">Summary</label>
                <textarea
                  className="textarea"
                  rows={2}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                />
              </div>

              <div className="form-field full">
                <label className="form-label">Initial Root Cause / Hypothesis</label>
                <input
                  className="input"
                  value={rootCause}
                  onChange={(e) => setRootCause(e.target.value)}
                />
              </div>

              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button type="button" className="btn" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Logging...' : 'Create Incident'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
