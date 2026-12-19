import React, { useState } from 'react';
import { GitBranch, Plus, Trash2, X } from 'lucide-react';

export function FeatureFlowPanel({ features, services, onCreateFeature, onDeleteFeature }) {
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [owner, setOwner] = useState('');
  const [criticality, setCriticality] = useState('tier-1');
  const [description, setDescription] = useState('');
  const [steps, setSteps] = useState([{ service: services[0]?._id || '', action: '', endpoint: '', dataStore: '' }]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const openModal = () => {
    setError('');
    setName('');
    setOwner('');
    setDescription('');
    setCriticality('tier-1');
    setSteps([{ service: services[0]?._id || '', action: '', endpoint: '', dataStore: '' }]);
    setShowModal(true);
  };

  const addStep = () => {
    setSteps((prev) => [
      ...prev,
      { service: services[0]?._id || '', action: '', endpoint: '', dataStore: '' },
    ]);
  };

  const updateStep = (idx, field, value) => {
    setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, [field]: value } : s)));
  };

  const removeStep = (idx) => {
    setSteps((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onCreateFeature({
        name: name.trim(),
        owner: owner.trim(),
        criticality,
        description: description.trim(),
        steps: steps.map((s, idx) => ({
          order: idx + 1,
          service: s.service,
          action: s.action.trim(),
          endpoint: s.endpoint.trim(),
          dataStore: s.dataStore.trim(),
        })),
      });
      setShowModal(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Feature Execution Maps</h2>
          <p className="panel-subtitle">
            Trace end-to-end product workflows from entry endpoint down to data stores across services.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={services.length === 0}
          onClick={openModal}
        >
          <Plus size={16} /> Map Feature Flow
        </button>
      </div>

      {features.length === 0 ? (
        <div className="empty-state">
          No feature flows mapped yet. Register services first, then map how a user feature traverses them.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1rem' }}>
          {features.map((feat) => {
            const hasDegraded = (feat.steps || []).some(
              (s) => s.service?.status === 'degraded' || s.service?.status === 'down'
            );

            return (
              <div key={feat._id} className="panel">
                <div className="panel-header" style={{ marginBottom: '0.5rem' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <GitBranch size={16} color="#818cf8" />
                      <h3 className="panel-title">{feat.name}</h3>
                      <span className={`badge badge-${feat.criticality}`}>{feat.criticality}</span>
                      {hasDegraded && <span className="badge badge-degraded">Degraded Path</span>}
                    </div>
                    <p className="panel-subtitle">Owner: {feat.owner}</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => onDeleteFeature(feat._id)}
                    aria-label={`Delete ${feat.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {feat.description && (
                  <p style={{ fontSize: '0.84rem', color: '#94a3b8', margin: '0.35rem 0 0.75rem' }}>
                    {feat.description}
                  </p>
                )}

                <div className="flow-step-list">
                  {[...(feat.steps || [])]
                    .sort((a, b) => a.order - b.order)
                    .map((step, i) => (
                      <div key={i} className="flow-step-item">
                        <span className="step-num">{step.order}</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <strong className="mono" style={{ fontSize: '0.83rem' }}>
                              {step.service?.name || 'Unknown Service'}
                            </strong>
                            {step.service?.status && (
                              <span className={`badge badge-${step.service.status}`}>{step.service.status}</span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.82rem', color: '#cbd5e1', marginTop: '0.15rem' }}>
                            {step.action}
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.25rem' }}>
                            {step.endpoint && <span className="chip mono">{step.endpoint}</span>}
                            {step.dataStore && <span className="chip">{step.dataStore}</span>}
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="panel-header">
              <h3 className="panel-title">Create Feature Flow Map</h3>
              <button type="button" className="btn btn-sm" onClick={() => setShowModal(false)}>
                <X size={15} />
              </button>
            </div>

            {error && <div className="alert-banner alert-error">{error}</div>}

            <form onSubmit={handleSubmit} className="form-grid">
              <div className="form-field">
                <label className="form-label">Feature Name *</label>
                <input
                  className="input"
                  required
                  placeholder="e.g. PR Blast Radius Check"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label className="form-label">Owner Team *</label>
                <input
                  className="input"
                  required
                  placeholder="e.g. AI Workspace"
                  value={owner}
                  onChange={(e) => setOwner(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label className="form-label">Criticality</label>
                <select className="select" value={criticality} onChange={(e) => setCriticality(e.target.value)}>
                  <option value="tier-0">Tier-0 (Business Critical)</option>
                  <option value="tier-1">Tier-1 (Core)</option>
                  <option value="tier-2">Tier-2 (Supporting)</option>
                </select>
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
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="form-label">Execution Steps *</label>
                  <button type="button" className="btn btn-sm" onClick={addStep}>
                    <Plus size={13} /> Add Step
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginTop: '0.4rem' }}>
                  {steps.map((step, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: '#090d16',
                        border: '1px solid #243147',
                        borderRadius: '8px',
                        padding: '0.65rem',
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '0.5rem',
                      }}
                    >
                      <select
                        className="select"
                        value={step.service}
                        onChange={(e) => updateStep(idx, 'service', e.target.value)}
                      >
                        {services.map((svc) => (
                          <option key={svc._id} value={svc._id}>{svc.name}</option>
                        ))}
                      </select>
                      <input
                        className="input"
                        required
                        placeholder="Action (e.g. Validate token)"
                        value={step.action}
                        onChange={(e) => updateStep(idx, 'action', e.target.value)}
                      />
                      <input
                        className="input mono"
                        placeholder="Endpoint (optional)"
                        value={step.endpoint}
                        onChange={(e) => updateStep(idx, 'endpoint', e.target.value)}
                      />
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <input
                          className="input"
                          style={{ flex: 1 }}
                          placeholder="Data store (optional)"
                          value={step.dataStore}
                          onChange={(e) => updateStep(idx, 'dataStore', e.target.value)}
                        />
                        {steps.length > 1 && (
                          <button type="button" className="btn btn-danger btn-sm" onClick={() => removeStep(idx)}>
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button type="button" className="btn" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Feature Map'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
