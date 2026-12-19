import { Service } from '../models/Service.js';
import { FeatureFlow } from '../models/FeatureFlow.js';
import { Incident } from '../models/Incident.js';
import { seedDemoEcosystem } from '../seedData.js';

export async function getDashboardSummary(_req, res, next) {
  try {
    const [services, featureFlows, incidents] = await Promise.all([
      Service.find().populate('dependencies', 'name status').lean(),
      FeatureFlow.find().lean(),
      Incident.find().lean(),
    ]);

    const totalServices = services.length;
    const healthyCount = services.filter((s) => s.status === 'healthy').length;
    const degradedCount = services.filter((s) => s.status === 'degraded').length;
    const downCount = services.filter((s) => s.status === 'down').length;

    const openIncidents = incidents.filter((i) => i.status !== 'resolved');
    const criticalOpen = openIncidents.filter((i) => i.severity === 'P0' || i.severity === 'P1').length;

    const resolvedWithMttr = incidents.filter(
      (i) => i.status === 'resolved' && typeof i.mttrMinutes === 'number'
    );
    const avgMttrMinutes =
      resolvedWithMttr.length > 0
        ? Math.round(
            resolvedWithMttr.reduce((acc, inc) => acc + inc.mttrMinutes, 0) / resolvedWithMttr.length
          )
        : 0;

    res.json({
      success: true,
      data: {
        metrics: {
          totalServices,
          healthyCount,
          degradedCount,
          downCount,
          healthPercentage: totalServices > 0 ? Math.round((healthyCount / totalServices) * 100) : 100,
          totalFeatureFlows: featureFlows.length,
          openIncidentCount: openIncidents.length,
          criticalOpenCount: criticalOpen,
          avgMttrMinutes,
        },
        graph: {
          nodes: services.map((s) => ({
            _id: s._id,
            name: s.name,
            domain: s.domain,
            status: s.status,
            environment: s.environment,
            avgLatencyMs: s.avgLatencyMs,
          })),
          edges: services.flatMap((s) =>
            (s.dependencies || []).map((dep) => ({
              from: String(s._id),
              to: String(dep._id || dep),
            }))
          ),
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function triggerDemoSeed(req, res, next) {
  try {
    const force = Boolean(req.body?.force);
    const result = await seedDemoEcosystem({ force });
    res.status(result.seeded ? 201 : 200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}
