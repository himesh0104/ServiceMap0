import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeBlastRadius, detectCircularDependency } from '../src/utils/impactGraph.js';

describe('impactGraph utilities', () => {
  const sampleServices = [
    { _id: 'svc-db', name: 'identity-db', status: 'healthy', domain: 'Security', environment: 'production', dependencies: [] },
    { _id: 'svc-auth', name: 'auth-service', status: 'degraded', domain: 'Security', environment: 'production', dependencies: ['svc-db'] },
    { _id: 'svc-gw', name: 'api-gateway', status: 'healthy', domain: 'Edge', environment: 'production', dependencies: ['svc-auth'] },
    { _id: 'svc-billing', name: 'billing-worker', status: 'healthy', domain: 'Finance', environment: 'production', dependencies: ['svc-auth'] },
  ];

  const sampleFeatures = [
    {
      _id: 'feat-login',
      name: 'Developer Login',
      criticality: 'tier-0',
      owner: 'Platform Security',
      steps: [
        { order: 1, service: 'svc-gw', action: 'Accept SSO callback' },
        { order: 2, service: 'svc-auth', action: 'Mint session token' },
      ],
    },
    {
      _id: 'feat-invoice',
      name: 'Monthly Invoice Run',
      criticality: 'tier-1',
      owner: 'FinOps',
      steps: [{ order: 1, service: 'svc-billing', action: 'Generate PDF invoice' }],
    },
  ];

  const sampleIncidents = [
    { _id: 'inc-1', title: 'High p99 latency on auth-service', severity: 'P1', status: 'open', service: 'svc-auth', mttrMinutes: null },
    { _id: 'inc-2', title: 'Past DB failover', severity: 'P2', status: 'resolved', service: 'svc-db', mttrMinutes: 12 },
  ];

  it('rejects self-dependencies and multi-hop circular dependencies', () => {
    const selfLoop = detectCircularDependency(sampleServices, 'svc-auth', ['svc-auth']);
    assert.equal(selfLoop.hasCycle, true);

    // Proposing svc-db -> svc-gw creates svc-db -> svc-gw -> svc-auth -> svc-db
    const cycle = detectCircularDependency(sampleServices, 'svc-db', ['svc-gw']);
    assert.equal(cycle.hasCycle, true);

    const acyclic = detectCircularDependency(sampleServices, 'svc-gw', ['svc-auth', 'svc-db']);
    assert.equal(acyclic.hasCycle, false);
  });

  it('computes upstream callers, downstream dependencies, affected features, and incidents', () => {
    const result = computeBlastRadius(sampleServices, sampleFeatures, sampleIncidents, 'svc-auth');
    assert.ok(result);
    assert.equal(result.target.name, 'auth-service');
    assert.deepEqual(
      result.upstream.map((u) => u._id).sort(),
      ['svc-billing', 'svc-gw']
    );
    assert.deepEqual(
      result.downstream.map((d) => d._id),
      ['svc-db']
    );
    // Both features touch svc-auth or upstream callers (svc-gw, svc-billing)
    assert.equal(result.affectedFeatures.length, 2);
    assert.equal(result.summary.openIncidentCount, 1);
    // Degraded service with >=2 upstream callers AND a tier-0 feature is critical risk
    assert.equal(result.summary.riskLevel, 'critical');

    // A healthy leaf service with a tier-0 feature (via upstream) still carries high risk
    const leafResult = computeBlastRadius(sampleServices, sampleFeatures, sampleIncidents, 'svc-db');
    assert.equal(leafResult.summary.riskLevel, 'critical');

    // A healthy service with a single tier-1 feature and 0 upstream callers is medium risk
    const billingResult = computeBlastRadius(sampleServices, sampleFeatures, sampleIncidents, 'svc-billing');
    assert.equal(billingResult.summary.riskLevel, 'medium');
  });

  it('returns null when the target service does not exist', () => {
    const missing = computeBlastRadius(sampleServices, sampleFeatures, sampleIncidents, 'nonexistent');
    assert.equal(missing, null);
  });

  it('deduplicates diamond dependency paths and handles populated object IDs', () => {
    const diamondServices = [
      { _id: 'db', name: 'core-db', status: 'healthy', domain: 'Data', environment: 'production', dependencies: [] },
      { _id: 'auth', name: 'auth-svc', status: 'healthy', domain: 'Auth', environment: 'production', dependencies: [{ _id: 'db' }] },
      { _id: 'billing', name: 'billing-svc', status: 'healthy', domain: 'Finance', environment: 'production', dependencies: ['db'] },
      { _id: 'gw', name: 'edge-gw', status: 'healthy', domain: 'Edge', environment: 'production', dependencies: ['auth', 'billing'] },
    ];

    const blast = computeBlastRadius(diamondServices, [], [], 'db');
    assert.ok(blast);
    assert.deepEqual(
      blast.upstream.map((u) => u._id).sort(),
      ['auth', 'billing', 'gw']
    );
    const gwNode = blast.upstream.find((u) => u._id === 'gw');
    assert.equal(gwNode.depth, 2);

    const populatedCycle = detectCircularDependency(diamondServices, 'db', [{ _id: 'gw' }]);
    assert.equal(populatedCycle.hasCycle, true);
  });
});
