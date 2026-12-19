import { Service } from './models/Service.js';
import { FeatureFlow } from './models/FeatureFlow.js';
import { Incident } from './models/Incident.js';

/**
 * Populates an interconnected developer-platform demo ecosystem if collections are empty
 * (or resets everything when `force = true`).
 */
export async function seedDemoEcosystem({ force = false } = {}) {
  const existingCount = await Service.countDocuments();
  if (existingCount > 0 && !force) {
    return {
      seeded: false,
      message: 'Database already contains services; skipped seeding.',
    };
  }

  if (force) {
    await Promise.all([
      Incident.deleteMany({}),
      FeatureFlow.deleteMany({}),
      Service.deleteMany({}),
    ]);
  }

  // Create leaf services first so dependencies reference real ObjectIds
  const identityStore = await Service.create({
    name: 'identity-directory',
    domain: 'Security & Access',
    description: 'Central RBAC, SSO token signing, and JIT workspace access policy store.',
    techStack: ['Node.js', 'PostgreSQL', 'Redis'],
    ownerTeam: 'Platform Security',
    environment: 'production',
    status: 'healthy',
    avgLatencyMs: 18,
    repoUrl: 'https://github.com/example-org/identity-directory',
    endpoints: [
      { method: 'POST', path: '/internal/verify-token', description: 'Validate short-lived JWT & session scopes' },
      { method: 'GET', path: '/internal/policies/:userId', description: 'Fetch JIT workspace permissions' },
    ],
    dependencies: [],
  });

  const telemetryBus = await Service.create({
    name: 'telemetry-collector',
    domain: 'Observability',
    description: 'Unified ingest pipeline for structured logs, OpenTelemetry traces, and error budgets.',
    techStack: ['Go', 'ClickHouse', 'Kafka'],
    ownerTeam: 'Observability Core',
    environment: 'production',
    status: 'degraded',
    avgLatencyMs: 142,
    repoUrl: 'https://github.com/example-org/telemetry-collector',
    endpoints: [
      { method: 'POST', path: '/v1/traces', description: 'Ingest distributed span batches' },
      { method: 'GET', path: '/v1/slo/:service', description: 'Compute rolling 24h error budget burn rate' },
    ],
    dependencies: [],
  });

  const repoIndexer = await Service.create({
    name: 'repo-ast-indexer',
    domain: 'Developer Context',
    description: 'Parses multi-repo AST symbols, cross-file imports, and Git diff embeddings locally.',
    techStack: ['TypeScript', 'Tree-sitter', 'MongoDB'],
    ownerTeam: 'Code Intelligence',
    environment: 'production',
    status: 'healthy',
    avgLatencyMs: 64,
    repoUrl: 'https://github.com/example-org/repo-ast-indexer',
    endpoints: [
      { method: 'POST', path: '/api/index/sync', description: 'Incrementally re-index modified Git files' },
      { method: 'GET', path: '/api/symbols/search', description: 'Lookup cross-repo symbol definitions' },
    ],
    dependencies: [telemetryBus._id],
  });

  const codeGraphEngine = await Service.create({
    name: 'context-graph-engine',
    domain: 'Developer Context',
    description: 'Constructs unified code graphs and feature execution maps for AI coding agents.',
    techStack: ['Node.js', 'Express', 'MongoDB'],
    ownerTeam: 'AI Workspace',
    environment: 'production',
    status: 'healthy',
    avgLatencyMs: 52,
    repoUrl: 'https://github.com/example-org/context-graph-engine',
    endpoints: [
      { method: 'GET', path: '/api/graph/:repoId', description: 'Return module adjacency graph' },
      { method: 'POST', path: '/api/graph/feature-map', description: 'Trace feature flow across services' },
    ],
    dependencies: [repoIndexer._id, telemetryBus._id],
  });

  const incidentRouter = await Service.create({
    name: 'alert-incident-router',
    domain: 'Incident Response',
    description: 'Deduplicates alerts, maps failing spans to code owners, and dispatches on-call escalations.',
    techStack: ['Node.js', 'Express', 'Redis'],
    ownerTeam: 'SRE Reliability',
    environment: 'production',
    status: 'healthy',
    avgLatencyMs: 37,
    repoUrl: 'https://github.com/example-org/alert-incident-router',
    endpoints: [
      { method: 'POST', path: '/webhooks/alerts', description: 'Ingest & deduplicate monitoring alerts' },
      { method: 'GET', path: '/api/incidents/active', description: 'List open P0/P1 escalations' },
    ],
    dependencies: [telemetryBus._id, identityStore._id, codeGraphEngine._id],
  });

  const apiGateway = await Service.create({
    name: 'edge-api-gateway',
    domain: 'Edge & Routing',
    description: 'Public API gateway handling auth checks, rate limiting, and routing to workspace services.',
    techStack: ['Node.js', 'Express', 'NGINX'],
    ownerTeam: 'Core Infra',
    environment: 'production',
    status: 'healthy',
    avgLatencyMs: 24,
    repoUrl: 'https://github.com/example-org/edge-api-gateway',
    endpoints: [
      { method: 'POST', path: '/gateway/agent/query', description: 'Route authenticated AI context queries' },
      { method: 'GET', path: '/gateway/health', description: 'Aggregate upstream readiness' },
    ],
    dependencies: [identityStore._id, codeGraphEngine._id, incidentRouter._id],
  });

  await FeatureFlow.insertMany([
    {
      name: 'Cross-Repo Feature Mapping',
      description: 'Traces a user prompt from the API gateway through AST indexing to render a feature execution flow.',
      criticality: 'tier-0',
      owner: 'AI Workspace',
      steps: [
        { order: 1, service: apiGateway._id, action: 'Authenticate developer workspace session', endpoint: 'POST /gateway/agent/query', dataStore: 'Redis Session Cache' },
        { order: 2, service: identityStore._id, action: 'Verify repo read permissions via JIT policy', endpoint: 'POST /internal/verify-token', dataStore: 'PostgreSQL RBAC' },
        { order: 3, service: codeGraphEngine._id, action: 'Build dependency & feature map subgraph', endpoint: 'POST /api/graph/feature-map', dataStore: 'MongoDB Graph Store' },
        { order: 4, service: repoIndexer._id, action: 'Resolve cross-file AST symbol references', endpoint: 'GET /api/symbols/search', dataStore: 'MongoDB Symbol Index' },
      ],
    },
    {
      name: 'Automated Incident Triage & Owner Routing',
      description: 'Correlates elevated error budgets with recent service dependencies to page the owning team.',
      criticality: 'tier-0',
      owner: 'SRE Reliability',
      steps: [
        { order: 1, service: telemetryBus._id, action: 'Detect SLO burn-rate spike on trace spans', endpoint: 'GET /v1/slo/:service', dataStore: 'ClickHouse Traces' },
        { order: 2, service: incidentRouter._id, action: 'Deduplicate alert & query upstream impact', endpoint: 'POST /webhooks/alerts', dataStore: 'Redis Alert Dedup' },
        { order: 3, service: codeGraphEngine._id, action: 'Attach affected modules & recent code owners', endpoint: 'GET /api/graph/:repoId', dataStore: 'MongoDB Graph Store' },
      ],
    },
    {
      name: 'Incremental Git Push Re-Indexing',
      description: 'Re-parses modified files after a branch commit and emits indexing latency metrics.',
      criticality: 'tier-1',
      owner: 'Code Intelligence',
      steps: [
        { order: 1, service: repoIndexer._id, action: 'Parse changed files via Tree-sitter worker', endpoint: 'POST /api/index/sync', dataStore: 'MongoDB Symbol Index' },
        { order: 2, service: telemetryBus._id, action: 'Record AST parse duration & queue depth', endpoint: 'POST /v1/traces', dataStore: 'ClickHouse Traces' },
      ],
    },
  ]);

  await Incident.insertMany([
    {
      title: 'ClickHouse partition lag causing elevated trace ingestion latency',
      service: telemetryBus._id,
      severity: 'P1',
      status: 'investigating',
      summary: 'Span ingestion p95 climbed from 40ms to 142ms during peak CI/CD burst.',
      rootCause: 'Async batch flusher waiting on uncompacted hourly partitions.',
      mttrMinutes: null,
    },
    {
      title: 'Stale AST cache on mono-repo symlinked packages',
      service: repoIndexer._id,
      severity: 'P2',
      status: 'open',
      summary: 'Workspace packages using pnpm symlinks were skipped during incremental Git diff scans.',
      rootCause: 'File watcher ignored non-regular file entries without resolving realpath.',
      mttrMinutes: null,
    },
    {
      title: 'Burst alert storm during staging cluster rollout',
      service: incidentRouter._id,
      severity: 'P1',
      status: 'resolved',
      summary: '48 duplicate webhook alerts fired within 90 seconds before dedup window settled.',
      rootCause: 'Missing environment tag normalization in alert fingerprint key.',
      mttrMinutes: 22,
      resolvedAt: new Date(Date.now() - 1000 * 60 * 60 * 18),
    },
    {
      title: 'JWT clock-skew rejections on newly provisioned runners',
      service: identityStore._id,
      severity: 'P2',
      status: 'resolved',
      summary: 'Short-lived JIT tokens failed verification due to 15s NTP drift on worker nodes.',
      rootCause: 'Zero clockTolerance configured in JWT verifier options.',
      mttrMinutes: 14,
      resolvedAt: new Date(Date.now() - 1000 * 60 * 60 * 48),
    },
  ]);

  return {
    seeded: true,
    counts: {
      services: 6,
      featureFlows: 3,
      incidents: 4,
    },
  };
}
