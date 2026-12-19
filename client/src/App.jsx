import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  Database,
  GitBranch,
  Layers,
  Network,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Server,
  Trash2,
} from 'lucide-react';
import { api } from './api/client.js';
import { ServiceGraph } from './components/ServiceGraph.jsx';
import { BlastRadiusPanel } from './components/BlastRadiusPanel.jsx';
import { ServiceFormModal } from './components/ServiceFormModal.jsx';
import { FeatureFlowPanel } from './components/FeatureFlowPanel.jsx';
import { IncidentPanel } from './components/IncidentPanel.jsx';

const TABS = [
  { id: 'overview', label: 'Topology & Blast Radius', icon: Network },
  { id: 'services', label: 'Services', icon: Server },
  { id: 'features', label: 'Feature Flows', icon: GitBranch },
  { id: 'incidents', label: 'Incidents', icon: AlertOctagon },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [dashboard, setDashboard] = useState(null);
  const [services, setServices] = useState([]);
  const [features, setFeatures] = useState([]);
  const [incidents, setIncidents] = useState([]);

  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [impact, setImpact] = useState(null);
  const [impactLoading, setImpactLoading] = useState(false);

  const [serviceSearch, setServiceSearch] = useState('');
  const [serviceStatusFilter, setServiceStatusFilter] = useState('');
  const [incidentFilters, setIncidentFilters] = useState({ severity: '', status: '' });

  const [serviceModal, setServiceModal] = useState({ open: false, service: null });
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);

  const showSuccess = (message) => setBanner({ type: 'success', message });
  const showError = (message) => setBanner({ type: 'error', message });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dashData, svcData, featData, incData] = await Promise.all([
        api.getDashboard(),
        api.listServices({ search: serviceSearch, status: serviceStatusFilter }),
        api.listFeatures(),
        api.listIncidents(incidentFilters),
      ]);

      setDashboard(dashData);
      setServices(svcData);
      setFeatures(featData);
      setIncidents(incData);

      setSelectedServiceId((prev) => {
        if (prev && dashData.graph.nodes.some((n) => String(n._id) === prev)) {
          return prev;
        }
        return dashData.graph.nodes[0]?._id ? String(dashData.graph.nodes[0]._id) : '';
      });
    } catch (err) {
      showError(err.message || 'Unable to connect to ServiceMap0 API.');
    } finally {
      setLoading(false);
    }
  }, [serviceSearch, serviceStatusFilter, incidentFilters]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!selectedServiceId) {
      setImpact(null);
      return;
    }

    let cancelled = false;
    setImpactLoading(true);
    api
      .getServiceImpact(selectedServiceId)
      .then((data) => {
        if (!cancelled) setImpact(data);
      })
      .catch((err) => {
        if (!cancelled) showError(err.message);
      })
      .finally(() => {
        if (!cancelled) setImpactLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedServiceId, services, features, incidents]);

  const handleSeedDemo = async () => {
    try {
      const res = await api.seedDemo(true);
      showSuccess(`Demo engineering ecosystem loaded (${res.counts?.services || 6} services).`);
      await loadAll();
    } catch (err) {
      showError(err.message);
    }
  };

  const handleSaveService = async (payload) => {
    if (serviceModal.service) {
      await api.updateService(serviceModal.service._id, payload);
      showSuccess(`Updated service "${payload.name}".`);
    } else {
      await api.createService(payload);
      showSuccess(`Registered service "${payload.name}".`);
    }
    await loadAll();
  };

  const handleDeleteService = async (svc) => {
    try {
      await api.deleteService(svc._id);
      showSuccess(`Deleted service "${svc.name}" and cleaned references.`);
      if (selectedServiceId === svc._id) setSelectedServiceId('');
      await loadAll();
    } catch (err) {
      showError(err.message);
    }
  };

  const handleCreateFeature = async (payload) => {
    await api.createFeature(payload);
    showSuccess(`Mapped feature flow "${payload.name}".`);
    await loadAll();
  };

  const handleDeleteFeature = async (id) => {
    try {
      await api.deleteFeature(id);
      showSuccess('Feature flow removed.');
      await loadAll();
    } catch (err) {
      showError(err.message);
    }
  };

  const handleCreateIncident = async (payload) => {
    await api.createIncident(payload);
    showSuccess(`Logged incident "${payload.title}".`);
    await loadAll();
  };

  const handleUpdateIncident = async (id, patch) => {
    try {
      await api.updateIncident(id, patch);
      showSuccess('Incident status updated.');
      await loadAll();
    } catch (err) {
      showError(err.message);
    }
  };

  const handleDeleteIncident = async (id) => {
    try {
      await api.deleteIncident(id);
      showSuccess('Incident deleted.');
      await loadAll();
    } catch (err) {
      showError(err.message);
    }
  };

  const allServiceOptions = dashboard?.graph?.nodes ?? services;

  const metrics = dashboard?.metrics || {
    totalServices: 0,
    healthPercentage: 100,
    totalFeatureFlows: 0,
    openIncidentCount: 0,
    criticalOpenCount: 0,
    avgMttrMinutes: 0,
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">S0</div>
          <div>
            <div className="brand-title">ServiceMap0</div>
            <div className="brand-sub">Engineering Context &amp; Blast-Radius Explorer</div>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Primary Navigation">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                className={`nav-tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={15} />
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div className="topbar-actions">
          <button type="button" className="btn" onClick={handleSeedDemo} title="Reset & load sample DevOps ecosystem">
            <Database size={15} /> Load Demo Ecosystem
          </button>
          <button type="button" className="btn" onClick={loadAll} aria-label="Refresh">
            <RefreshCw size={15} />
          </button>
        </div>
      </header>

      <main className="main-content">
        {banner && (
          <div className={`alert-banner ${banner.type === 'error' ? 'alert-error' : 'alert-success'}`}>
            <span>{banner.message}</span>
            <button type="button" className="btn btn-sm" onClick={() => setBanner(null)}>
              Dismiss
            </button>
          </div>
        )}

        <section className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">
              Registered Services <Server size={15} color="#818cf8" />
            </div>
            <div className="kpi-value">{metrics.totalServices}</div>
            <div className="kpi-foot">{metrics.healthPercentage}% healthy across environments</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">
              Mapped Feature Flows <Layers size={15} color="#22d3ee" />
            </div>
            <div className="kpi-value">{metrics.totalFeatureFlows}</div>
            <div className="kpi-foot">End-to-end execution chains tracked</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">
              Open Incidents <AlertOctagon size={15} color="#f87171" />
            </div>
            <div className="kpi-value">{metrics.openIncidentCount}</div>
            <div className="kpi-foot">{metrics.criticalOpenCount} P0/P1 critical active</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">
              Mean Time to Resolve <Activity size={15} color="#34d399" />
            </div>
            <div className="kpi-value">{metrics.avgMttrMinutes}m</div>
            <div className="kpi-foot">Average across resolved incidents</div>
          </div>
        </section>

        {loading && !dashboard ? (
          <div className="panel">Loading engineering topology...</div>
        ) : (
          <>
            {activeTab === 'overview' && (
              <div className="overview-grid">
                <div className="panel">
                  <div className="panel-header">
                    <div>
                      <h2 className="panel-title">System Dependency Graph</h2>
                      <p className="panel-subtitle">
                        Click any service node to compute its transitive upstream &amp; downstream blast radius.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => setServiceModal({ open: true, service: null })}
                    >
                      <Plus size={14} /> Add Service
                    </button>
                  </div>

                  <ServiceGraph
                    nodes={dashboard?.graph?.nodes || []}
                    edges={dashboard?.graph?.edges || []}
                    selectedId={selectedServiceId}
                    impact={impact}
                    onSelectNode={(id) => setSelectedServiceId(id)}
                  />
                </div>

                <BlastRadiusPanel impact={impact} loading={impactLoading} />
              </div>
            )}

            {activeTab === 'services' && (
              <div className="panel">
                <div className="panel-header">
                  <div>
                    <h2 className="panel-title">Service &amp; Module Registry</h2>
                    <p className="panel-subtitle">
                      Manage service metadata, exposed REST endpoints, and acyclic dependency links.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setServiceModal({ open: true, service: null })}
                  >
                    <Plus size={16} /> Register Service
                  </button>
                </div>

                <div className="toolbar">
                  <div style={{ position: 'relative', flex: '1 1 260px' }}>
                    <Search
                      size={15}
                      style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}
                    />
                    <input
                      className="input"
                      style={{ width: '100%', paddingLeft: '2rem' }}
                      placeholder="Filter by service name, domain, or team..."
                      value={serviceSearch}
                      onChange={(e) => setServiceSearch(e.target.value)}
                    />
                  </div>

                  <select
                    className="select"
                    value={serviceStatusFilter}
                    onChange={(e) => setServiceStatusFilter(e.target.value)}
                  >
                    <option value="">All Health Statuses</option>
                    <option value="healthy">Healthy</option>
                    <option value="degraded">Degraded</option>
                    <option value="down">Down</option>
                  </select>
                </div>

                {services.length === 0 ? (
                  <div className="empty-state">No services match your search criteria.</div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Service</th>
                          <th>Owner &amp; Stack</th>
                          <th>Status</th>
                          <th>Dependencies</th>
                          <th>Endpoints</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {services.map((svc) => (
                          <tr key={svc._id}>
                            <td>
                              <div className="mono" style={{ fontWeight: 600 }}>{svc.name}</div>
                              <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                                {svc.domain} · {svc.environment} · {svc.avgLatencyMs}ms
                              </div>
                            </td>
                            <td>
                              <div>{svc.ownerTeam}</div>
                              <div>
                                {(svc.techStack || []).map((t) => (
                                  <span key={t} className="chip">{t}</span>
                                ))}
                              </div>
                            </td>
                            <td>
                              <span className={`badge badge-${svc.status}`}>{svc.status}</span>
                            </td>
                            <td>
                              {(svc.dependencies || []).length === 0 ? (
                                <span style={{ color: '#64748b', fontSize: '0.8rem' }}>None</span>
                              ) : (
                                svc.dependencies.map((d) => (
                                  <span key={d._id || d} className="chip mono">{d.name || d}</span>
                                ))
                              )}
                            </td>
                            <td className="mono" style={{ fontSize: '0.78rem' }}>
                              {(svc.endpoints || []).length === 0
                                ? '—'
                                : svc.endpoints.map((ep, i) => (
                                    <div key={i}>{ep.method} {ep.path}</div>
                                  ))}
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: '0.4rem' }}>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => {
                                    setSelectedServiceId(svc._id);
                                    setActiveTab('overview');
                                  }}
                                >
                                  Impact
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => setServiceModal({ open: true, service: svc })}
                                  aria-label={`Edit ${svc.name}`}
                                >
                                  <Pencil size={13} />
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => handleDeleteService(svc)}
                                  aria-label={`Delete ${svc.name}`}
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
              </div>
            )}

            {activeTab === 'features' && (
              <FeatureFlowPanel
                features={features}
                services={allServiceOptions}
                onCreateFeature={handleCreateFeature}
                onDeleteFeature={handleDeleteFeature}
              />
            )}

            {activeTab === 'incidents' && (
              <IncidentPanel
                incidents={incidents}
                services={allServiceOptions}
                severityFilter={incidentFilters.severity}
                statusFilter={incidentFilters.status}
                onFilterChange={setIncidentFilters}
                onCreateIncident={handleCreateIncident}
                onUpdateIncident={handleUpdateIncident}
                onDeleteIncident={handleDeleteIncident}
              />
            )}
          </>
        )}
      </main>

      {serviceModal.open && (
        <ServiceFormModal
          initialService={serviceModal.service}
          allServices={allServiceOptions}
          onClose={() => setServiceModal({ open: false, service: null })}
          onSave={handleSaveService}
        />
      )}
    </div>
  );
}
