/**
 * Graph utilities for service dependency cycle detection and blast-radius analysis.
 * All IDs are normalized to strings so functions work identically with Mongoose docs or plain objects.
 */

function toId(value) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (value._id) return String(value._id);
  return String(value);
}

/**
 * Checks whether assigning `candidateTargetIds` as outgoing dependencies of `sourceId`
 * would introduce a self-loop or directed cycle in the service dependency graph.
 *
 * @param {Array<{_id: unknown, dependencies?: unknown[]}>} services
 * @param {string} sourceId
 * @param {string[]} candidateTargetIds
 * @returns {{ hasCycle: boolean, reason: string | null }}
 */
export function detectCircularDependency(services, sourceId, candidateTargetIds) {
  const normalizedSource = toId(sourceId);
  const targets = [...new Set((candidateTargetIds || []).map(toId).filter(Boolean))];

  if (targets.includes(normalizedSource)) {
    return {
      hasCycle: true,
      reason: 'A service cannot depend on itself.',
    };
  }

  // Build adjacency list with proposed edges for sourceId
  const adjacency = new Map();
  for (const svc of services) {
    const id = toId(svc._id);
    const deps = (svc.dependencies || []).map(toId).filter(Boolean);
    adjacency.set(id, deps);
  }
  adjacency.set(normalizedSource, targets);

  // BFS from each proposed target to see if normalizedSource is reachable
  for (const targetId of targets) {
    const visited = new Set([targetId]);
    const queue = [targetId];

    while (queue.length > 0) {
      const current = queue.shift();
      if (current === normalizedSource) {
        return {
          hasCycle: true,
          reason: `Circular dependency detected: ${normalizedSource} -> ... -> ${normalizedSource}.`,
        };
      }
      const neighbors = adjacency.get(current) || [];
      for (const next of neighbors) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
  }

  return { hasCycle: false, reason: null };
}

/**
 * Computes full blast radius for a given service ID:
 * - Downstream services (transitively depended upon by target)
 * - Upstream callers (services that transitively depend on target)
 * - Affected FeatureFlows (any feature whose steps include target or an upstream caller)
 * - Related Incidents across the impacted service set
 *
 * @param {Array<object>} services
 * @param {Array<object>} featureFlows
 * @param {Array<object>} incidents
 * @param {string} targetServiceId
 */
export function computeBlastRadius(services, featureFlows, incidents, targetServiceId) {
  const targetId = toId(targetServiceId);
  const byId = new Map();
  const downstreamAdj = new Map();
  const upstreamAdj = new Map();

  for (const svc of services) {
    const id = toId(svc._id);
    byId.set(id, svc);
    if (!downstreamAdj.has(id)) downstreamAdj.set(id, []);
    if (!upstreamAdj.has(id)) upstreamAdj.set(id, []);
  }

  if (!byId.has(targetId)) {
    return null;
  }

  for (const svc of services) {
    const id = toId(svc._id);
    const deps = (svc.dependencies || []).map(toId).filter((d) => byId.has(d));
    downstreamAdj.set(id, deps);
    for (const depId of deps) {
      upstreamAdj.get(depId).push(id);
    }
  }

  const traverse = (adjMap) => {
    const visited = new Set([targetId]);
    const queue = [{ id: targetId, depth: 0 }];
    const results = [];

    while (queue.length > 0) {
      const { id, depth } = queue.shift();
      for (const neighborId of adjMap.get(id) || []) {
        if (!visited.has(neighborId)) {
          visited.add(neighborId);
          const svc = byId.get(neighborId);
          results.push({
            _id: neighborId,
            name: svc.name,
            status: svc.status,
            domain: svc.domain,
            environment: svc.environment,
            depth: depth + 1,
          });
          queue.push({ id: neighborId, depth: depth + 1 });
        }
      }
    }

    return results;
  };

  const downstream = traverse(downstreamAdj);
  const upstream = traverse(upstreamAdj);

  // A failure in targetService propagates upward to any service calling it,
  // so features touching target OR its upstream callers are directly at risk.
  const atRiskServiceIds = new Set([targetId, ...upstream.map((u) => u._id)]);

  const affectedFeatures = (featureFlows || [])
    .filter((flow) => (flow.steps || []).some((step) => atRiskServiceIds.has(toId(step.service))))
    .map((flow) => ({
      _id: toId(flow._id),
      name: flow.name,
      criticality: flow.criticality,
      owner: flow.owner,
      impactedSteps: (flow.steps || [])
        .filter((step) => atRiskServiceIds.has(toId(step.service)))
        .map((step) => ({
          order: step.order,
          action: step.action,
          serviceId: toId(step.service),
        })),
    }));

  const relatedIncidents = (incidents || [])
    .filter((inc) => atRiskServiceIds.has(toId(inc.service)))
    .map((inc) => ({
      _id: toId(inc._id),
      title: inc.title,
      severity: inc.severity,
      status: inc.status,
      serviceId: toId(inc.service),
      mttrMinutes: inc.mttrMinutes,
      createdAt: inc.createdAt,
    }));

  const targetService = byId.get(targetId);

  return {
    target: {
      _id: targetId,
      name: targetService.name,
      status: targetService.status,
      domain: targetService.domain,
      environment: targetService.environment,
    },
    upstream,
    downstream,
    affectedFeatures,
    relatedIncidents,
    summary: {
      upstreamCount: upstream.length,
      downstreamCount: downstream.length,
      affectedFeatureCount: affectedFeatures.length,
      openIncidentCount: relatedIncidents.filter((i) => i.status !== 'resolved').length,
      riskLevel: calculateRiskLevel(targetService.status, upstream.length, affectedFeatures),
    },
  };
}

function calculateRiskLevel(status, upstreamCount, affectedFeatures) {
  const hasTier0 = affectedFeatures.some((f) => f.criticality === 'tier-0');
  if (status === 'down' || (hasTier0 && upstreamCount >= 2)) {
    return 'critical';
  }
  if (status === 'degraded' || hasTier0 || upstreamCount >= 2) {
    return 'high';
  }
  if (upstreamCount >= 1 || affectedFeatures.length > 0) {
    return 'medium';
  }
  return 'low';
}
