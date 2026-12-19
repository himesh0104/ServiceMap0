import React from 'react';
import { AlertTriangle, ArrowDownRight, ArrowUpLeft, Layers, ShieldAlert } from 'lucide-react';

export function BlastRadiusPanel({ impact, loading }) {
  if (loading) {
    return (
      <div className="panel">
        <p className="panel-subtitle">Computing transitive blast radius...</p>
      </div>
    );
  }

  if (!impact) {
    return (
      <div className="panel">
        <div className="panel-header">
          <div>
            <h3 className="panel-title">Blast Radius Inspector</h3>
            <p className="panel-subtitle">Click any node in the graph to trace upstream impact, downstream dependencies, and affected features.</p>
          </div>
        </div>
        <div className="empty-state">Select a service node to inspect its dependency blast radius.</div>
      </div>
    );
  }

  const { target, upstream, downstream, affectedFeatures, relatedIncidents, summary } = impact;

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h3 className="panel-title mono">{target.name}</h3>
          <p className="panel-subtitle">
            {target.domain} · {target.environment}
          </p>
        </div>
        <span className={`badge badge-${summary.riskLevel}`}>
          <ShieldAlert size={12} /> {summary.riskLevel} risk
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', marginBottom: '1rem' }}>
        <div style={{ background: '#090d16', padding: '0.6rem', borderRadius: '8px', border: '1px solid #243147' }}>
          <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Upstream Callers</div>
          <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#fbbf24' }}>{summary.upstreamCount}</div>
        </div>
        <div style={{ background: '#090d16', padding: '0.6rem', borderRadius: '8px', border: '1px solid #243147' }}>
          <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Features at Risk</div>
          <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#38bdf8' }}>{summary.affectedFeatureCount}</div>
        </div>
        <div style={{ background: '#090d16', padding: '0.6rem', borderRadius: '8px', border: '1px solid #243147' }}>
          <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Open Incidents</div>
          <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#f87171' }}>{summary.openIncidentCount}</div>
        </div>
      </div>

      <div style={{ marginBottom: '0.9rem' }}>
        <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.35rem' }}>
          <ArrowUpLeft size={14} /> Upstream Services Impacted if {target.name} Fails
        </div>
        {upstream.length === 0 ? (
          <div style={{ fontSize: '0.82rem', color: '#64748b' }}>No upstream callers depend on this service.</div>
        ) : (
          upstream.map((u) => (
            <span key={u._id} className="chip mono">
              {u.name} (hop {u.depth})
            </span>
          ))
        )}
      </div>

      <div style={{ marginBottom: '0.9rem' }}>
        <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#22d3ee', display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.35rem' }}>
          <ArrowDownRight size={14} /> Downstream Dependencies
        </div>
        {downstream.length === 0 ? (
          <div style={{ fontSize: '0.82rem', color: '#64748b' }}>Leaf service — zero downstream dependencies.</div>
        ) : (
          downstream.map((d) => (
            <span key={d._id} className="chip mono">
              {d.name} (hop {d.depth})
            </span>
          ))
        )}
      </div>

      <div style={{ marginBottom: '0.9rem' }}>
        <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#a5b4fc', display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.35rem' }}>
          <Layers size={14} /> Affected Feature Flows ({affectedFeatures.length})
        </div>
        {affectedFeatures.length === 0 ? (
          <div style={{ fontSize: '0.82rem', color: '#64748b' }}>No mapped features traverse this subgraph.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            {affectedFeatures.map((feat) => (
              <div
                key={feat._id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: '#090d16',
                  padding: '0.45rem 0.65rem',
                  borderRadius: '7px',
                  border: '1px solid #243147',
                  fontSize: '0.82rem',
                }}
              >
                <span>{feat.name}</span>
                <span className={`badge badge-${feat.criticality}`}>{feat.criticality}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#f87171', display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.35rem' }}>
          <AlertTriangle size={14} /> Related Incidents ({relatedIncidents.length})
        </div>
        {relatedIncidents.length === 0 ? (
          <div style={{ fontSize: '0.82rem', color: '#64748b' }}>No incidents recorded in this blast radius.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            {relatedIncidents.slice(0, 4).map((inc) => (
              <div
                key={inc._id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.5rem',
                  background: '#090d16',
                  padding: '0.45rem 0.65rem',
                  borderRadius: '7px',
                  border: '1px solid #243147',
                  fontSize: '0.8rem',
                }}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inc.title}</span>
                <span className={`badge badge-${inc.severity}`}>{inc.severity} · {inc.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
