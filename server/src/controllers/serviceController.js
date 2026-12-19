import { Service } from '../models/Service.js';
import { FeatureFlow } from '../models/FeatureFlow.js';
import { Incident } from '../models/Incident.js';
import { AppError } from '../utils/AppError.js';
import { computeBlastRadius, detectCircularDependency } from '../utils/impactGraph.js';
import { assertValidObjectId, validateServicePayload } from '../utils/validators.js';

export async function listServices(req, res, next) {
  try {
    const { status, environment, search } = req.query;
    const filter = {};

    if (status && ['healthy', 'degraded', 'down'].includes(status)) {
      filter.status = status;
    }
    if (environment && ['production', 'staging', 'development'].includes(environment)) {
      filter.environment = environment;
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { domain: regex }, { ownerTeam: regex }];
    }

    const services = await Service.find(filter)
      .populate('dependencies', 'name status domain environment')
      .sort({ name: 1 })
      .lean();

    res.json({ success: true, data: services });
  } catch (err) {
    next(err);
  }
}

export async function getServiceById(req, res, next) {
  try {
    assertValidObjectId(req.params.id, 'service ID');
    const service = await Service.findById(req.params.id)
      .populate('dependencies', 'name status domain environment')
      .lean();

    if (!service) {
      throw new AppError('Service not found.', 404);
    }

    res.json({ success: true, data: service });
  } catch (err) {
    next(err);
  }
}

export async function createService(req, res, next) {
  try {
    validateServicePayload(req.body);
    const deps = [...new Set(req.body.dependencies || [])];

    if (deps.length > 0) {
      const count = await Service.countDocuments({ _id: { $in: deps } });
      if (count !== deps.length) {
        throw new AppError('One or more referenced dependency services do not exist.', 400);
      }
    }

    const created = await Service.create({
      name: req.body.name.trim(),
      domain: req.body.domain?.trim() || 'Core Platform',
      description: req.body.description?.trim() || '',
      techStack: Array.isArray(req.body.techStack)
        ? req.body.techStack.map((t) => String(t).trim()).filter(Boolean)
        : [],
      ownerTeam: req.body.ownerTeam.trim(),
      environment: req.body.environment || 'production',
      status: req.body.status || 'healthy',
      avgLatencyMs: req.body.avgLatencyMs !== undefined ? Number(req.body.avgLatencyMs) : 45,
      repoUrl: req.body.repoUrl?.trim() || '',
      endpoints: Array.isArray(req.body.endpoints) ? req.body.endpoints : [],
      dependencies: deps,
    });

    const populated = await Service.findById(created._id)
      .populate('dependencies', 'name status domain environment')
      .lean();

    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
}

export async function updateService(req, res, next) {
  try {
    assertValidObjectId(req.params.id, 'service ID');
    validateServicePayload(req.body, { partial: true });

    const existing = await Service.findById(req.params.id);
    if (!existing) {
      throw new AppError('Service not found.', 404);
    }

    if (req.body.dependencies !== undefined) {
      const deps = [...new Set(req.body.dependencies)];
      if (deps.length > 0) {
        const count = await Service.countDocuments({ _id: { $in: deps } });
        if (count !== deps.length) {
          throw new AppError('One or more referenced dependency services do not exist.', 400);
        }
      }

      const allServices = await Service.find({}, '_id dependencies').lean();
      const cycleCheck = detectCircularDependency(allServices, req.params.id, deps);
      if (cycleCheck.hasCycle) {
        throw new AppError(cycleCheck.reason, 400, { dependencies: cycleCheck.reason });
      }
      existing.dependencies = deps;
    }

    const updatableFields = ['name', 'domain', 'description', 'ownerTeam', 'environment', 'status', 'repoUrl'];
    for (const field of updatableFields) {
      if (req.body[field] !== undefined) {
        existing[field] = typeof req.body[field] === 'string' ? req.body[field].trim() : req.body[field];
      }
    }

    if (req.body.avgLatencyMs !== undefined) {
      existing.avgLatencyMs = Number(req.body.avgLatencyMs);
    }
    if (req.body.techStack !== undefined && Array.isArray(req.body.techStack)) {
      existing.techStack = req.body.techStack.map((t) => String(t).trim()).filter(Boolean);
    }
    if (req.body.endpoints !== undefined && Array.isArray(req.body.endpoints)) {
      existing.endpoints = req.body.endpoints;
    }

    await existing.save();

    const populated = await Service.findById(existing._id)
      .populate('dependencies', 'name status domain environment')
      .lean();

    res.json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
}

export async function deleteService(req, res, next) {
  try {
    assertValidObjectId(req.params.id, 'service ID');

    const deleted = await Service.findByIdAndDelete(req.params.id);
    if (!deleted) {
      throw new AppError('Service not found.', 404);
    }

    // Cleanly detach references in other services and incidents so no orphan pointers remain
    await Promise.all([
      Service.updateMany(
        { dependencies: deleted._id },
        { $pull: { dependencies: deleted._id } }
      ),
      Incident.deleteMany({ service: deleted._id }),
      FeatureFlow.updateMany(
        { 'steps.service': deleted._id },
        { $pull: { steps: { service: deleted._id } } }
      ),
    ]);

    // Remove any feature flows left with zero steps
    await FeatureFlow.deleteMany({ steps: { $size: 0 } });

    res.json({ success: true, data: { deletedId: req.params.id } });
  } catch (err) {
    next(err);
  }
}

export async function getServiceBlastRadius(req, res, next) {
  try {
    assertValidObjectId(req.params.id, 'service ID');

    const [services, featureFlows, incidents] = await Promise.all([
      Service.find().lean(),
      FeatureFlow.find().lean(),
      Incident.find().sort({ createdAt: -1 }).lean(),
    ]);

    const blastRadius = computeBlastRadius(services, featureFlows, incidents, req.params.id);
    if (!blastRadius) {
      throw new AppError('Service not found.', 404);
    }

    res.json({ success: true, data: blastRadius });
  } catch (err) {
    next(err);
  }
}
