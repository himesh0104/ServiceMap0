import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDatabase } from '../src/config/db.js';
import { Service } from '../src/models/Service.js';
import { FeatureFlow } from '../src/models/FeatureFlow.js';
import { Incident } from '../src/models/Incident.js';

const TEST_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/servicemap0_test';

let server;
let baseUrl;

async function api(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const body = await res.json();
  return { status: res.status, body };
}

describe('ServiceMap0 REST API (integration with MongoDB)', () => {
  before(async () => {
    process.env.NODE_ENV = 'test';
    await connectDatabase(TEST_URI);
    await Promise.all([
      Incident.deleteMany({}),
      FeatureFlow.deleteMany({}),
      Service.deleteMany({}),
    ]);

    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await Promise.all([
      Incident.deleteMany({}),
      FeatureFlow.deleteMany({}),
      Service.deleteMany({}),
    ]);
    await mongoose.disconnect();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('reports /api/health as connected', async () => {
    const { status, body } = await api('/api/health');
    assert.equal(status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.dbState, 'connected');
  });

  it('creates services, blocks circular dependencies, creates features/incidents, and computes blast radius', async () => {
    // 1. Create leaf service
    const svcA = await api('/api/services', {
      method: 'POST',
      body: JSON.stringify({
        name: 'core-db',
        domain: 'Storage',
        ownerTeam: 'Data Infra',
        status: 'healthy',
        avgLatencyMs: 12,
      }),
    });
    assert.equal(svcA.status, 201);
    const idA = svcA.body.data._id;

    // 2. Create upstream service depending on core-db
    const svcB = await api('/api/services', {
      method: 'POST',
      body: JSON.stringify({
        name: 'orders-api',
        domain: 'Commerce',
        ownerTeam: 'Orders Team',
        status: 'degraded',
        dependencies: [idA],
      }),
    });
    assert.equal(svcB.status, 201);
    const idB = svcB.body.data._id;

    // 3. Attempting to make core-db depend on orders-api must fail with 400 cycle error
    const cycleRes = await api(`/api/services/${idA}`, {
      method: 'PATCH',
      body: JSON.stringify({ dependencies: [idB] }),
    });
    assert.equal(cycleRes.status, 400);
    assert.equal(cycleRes.body.success, false);

    // 4. Create a feature flow across orders-api -> core-db
    const featRes = await api('/api/features', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Place Order',
        criticality: 'tier-0',
        owner: 'Orders Team',
        steps: [
          { order: 1, service: idB, action: 'Validate cart', endpoint: 'POST /orders' },
          { order: 2, service: idA, action: 'Persist order row', dataStore: 'MongoDB' },
        ],
      }),
    });
    assert.equal(featRes.status, 201);

    // 5. Log an incident and resolve it
    const incCreate = await api('/api/incidents', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Slow connection pool acquisition',
        service: idA,
        severity: 'P1',
        status: 'open',
      }),
    });
    assert.equal(incCreate.status, 201);
    const incId = incCreate.body.data._id;

    const incResolve = await api(`/api/incidents/${incId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'resolved', mttrMinutes: 19, rootCause: 'Pool size cap' }),
    });
    assert.equal(incResolve.status, 200);
    assert.equal(incResolve.body.data.mttrMinutes, 19);

    // 6. Query blast radius for core-db
    const impactRes = await api(`/api/services/${idA}/impact`);
    assert.equal(impactRes.status, 200);
    assert.equal(impactRes.body.data.upstream.length, 1);
    assert.equal(impactRes.body.data.upstream[0].name, 'orders-api');
    assert.equal(impactRes.body.data.affectedFeatures.length, 1);

    // 7. Invalid payload returns 400 with field errors
    const badService = await api('/api/services', {
      method: 'POST',
      body: JSON.stringify({ name: 'x', ownerTeam: '' }),
    });
    assert.equal(badService.status, 400);
    assert.ok(badService.body.error.details.name);
  });

  it('seeds demo ecosystem, returns dashboard topology graph, filters services, and cascades deletes', async () => {
    // 1. Force seed demo ecosystem
    const seedRes = await api('/api/dashboard/seed', {
      method: 'POST',
      body: JSON.stringify({ force: true }),
    });
    assert.equal(seedRes.status, 201);
    assert.equal(seedRes.body.data.seeded, true);
    assert.deepEqual(seedRes.body.data.counts, {
      services: 6,
      featureFlows: 3,
      incidents: 4,
    });

    // 2. Verify dashboard KPI metrics and topology graph nodes/edges
    const dashRes = await api('/api/dashboard');
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.body.data.metrics.totalServices, 6);
    assert.equal(dashRes.body.data.metrics.totalFeatureFlows, 3);
    assert.equal(dashRes.body.data.metrics.openIncidentCount, 2);
    assert.equal(dashRes.body.data.metrics.avgMttrMinutes, 18);
    assert.equal(dashRes.body.data.graph.nodes.length, 6);
    assert.ok(dashRes.body.data.graph.edges.length >= 6);

    // 3. Filter services by status and search query
    const filtered = await api('/api/services?status=degraded&search=telemetry');
    assert.equal(filtered.status, 200);
    assert.equal(filtered.body.data.length, 1);
    const telemetryId = filtered.body.data[0]._id;

    // 4. Invalid ObjectId returns 400; valid missing ObjectId returns 404
    const badId = await api('/api/services/not-a-valid-id');
    assert.equal(badId.status, 400);
    const missingId = await api('/api/services/507f1f77bcf86cd799439011/impact');
    assert.equal(missingId.status, 404);

    // 5. Deleting a service cascades cleanup to dependent services, feature steps, and incidents
    const delRes = await api(`/api/services/${telemetryId}`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);
    assert.equal(delRes.body.data.deletedId, telemetryId);

    const postDeleteServices = await api('/api/services');
    assert.equal(postDeleteServices.body.data.length, 5);
    for (const svc of postDeleteServices.body.data) {
      assert.equal(
        svc.dependencies.some((d) => String(d._id || d) === telemetryId),
        false
      );
    }

    const postDeleteIncidents = await api(`/api/incidents?serviceId=${telemetryId}`);
    assert.equal(postDeleteIncidents.status, 200);
    assert.equal(postDeleteIncidents.body.data.length, 0);
  });

  it('rejects null/non-object feature steps and malformed payloads with HTTP 400 instead of 500', async () => {
    const cases = [
      {
        label: 'feature flow with null step',
        path: '/api/features',
        payload: { name: 'Bad', owner: 'Me', steps: [null] },
      },
      {
        label: 'feature flow with primitive step',
        path: '/api/features',
        payload: { name: 'Bad', owner: 'Me', steps: ['not-an-object'] },
      },
      {
        label: 'array payload on /api/services',
        path: '/api/services',
        payload: [],
      },
      {
        label: 'array payload on /api/features',
        path: '/api/features',
        payload: [],
      },
      {
        label: 'array payload on /api/incidents',
        path: '/api/incidents',
        payload: [],
      },
    ];

    for (const tc of cases) {
      const res = await api(tc.path, {
        method: 'POST',
        body: JSON.stringify(tc.payload),
      });
      assert.equal(res.status, 400, `${tc.label}: expected 400, got ${res.status}`);
      assert.equal(res.body.success, false, `${tc.label}: expected success=false`);
      assert.equal(typeof res.body.error?.message, 'string', `${tc.label}: expected error message`);
      assert.ok(res.body.error.message.length > 0, `${tc.label}: error message must be non-empty`);
    }
  });
});
