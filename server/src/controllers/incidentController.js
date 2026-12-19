import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { AppError } from '../utils/AppError.js';
import { assertValidObjectId, validateIncidentPayload } from '../utils/validators.js';

export async function listIncidents(req, res, next) {
  try {
    const { severity, status, serviceId } = req.query;
    const filter = {};

    if (severity && ['P0', 'P1', 'P2', 'P3'].includes(severity)) {
      filter.severity = severity;
    }
    if (status && ['open', 'investigating', 'resolved'].includes(status)) {
      filter.status = status;
    }
    if (serviceId) {
      assertValidObjectId(serviceId, 'service ID');
      filter.service = serviceId;
    }

    const incidents = await Incident.find(filter)
      .populate('service', 'name status domain ownerTeam')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: incidents });
  } catch (err) {
    next(err);
  }
}

export async function createIncident(req, res, next) {
  try {
    validateIncidentPayload(req.body);

    const svc = await Service.findById(req.body.service);
    if (!svc) {
      throw new AppError('Referenced service not found.', 404);
    }

    const status = req.body.status || 'open';
    const isResolved = status === 'resolved';

    const created = await Incident.create({
      title: req.body.title.trim(),
      service: req.body.service,
      severity: req.body.severity || 'P2',
      status,
      summary: req.body.summary?.trim() || '',
      rootCause: req.body.rootCause?.trim() || '',
      mttrMinutes:
        req.body.mttrMinutes !== undefined && req.body.mttrMinutes !== '' && req.body.mttrMinutes !== null
          ? Number(req.body.mttrMinutes)
          : isResolved
            ? 15
            : null,
      resolvedAt: isResolved ? new Date() : null,
    });

    const populated = await Incident.findById(created._id)
      .populate('service', 'name status domain ownerTeam')
      .lean();

    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
}

export async function updateIncident(req, res, next) {
  try {
    assertValidObjectId(req.params.id, 'incident ID');
    validateIncidentPayload(req.body, { partial: true });

    const existing = await Incident.findById(req.params.id);
    if (!existing) {
      throw new AppError('Incident not found.', 404);
    }

    if (req.body.title !== undefined) existing.title = req.body.title.trim();
    if (req.body.severity !== undefined) existing.severity = req.body.severity;
    if (req.body.summary !== undefined) existing.summary = req.body.summary.trim();
    if (req.body.rootCause !== undefined) existing.rootCause = req.body.rootCause.trim();

    if (req.body.status !== undefined) {
      existing.status = req.body.status;
      if (req.body.status === 'resolved') {
        existing.resolvedAt = existing.resolvedAt || new Date();
        if (existing.mttrMinutes === null && req.body.mttrMinutes === undefined) {
          const elapsedMin = Math.max(
            1,
            Math.round((Date.now() - new Date(existing.createdAt).getTime()) / 60000)
          );
          existing.mttrMinutes = elapsedMin;
        }
      } else {
        existing.resolvedAt = null;
      }
    }

    if (req.body.mttrMinutes !== undefined) {
      existing.mttrMinutes =
        req.body.mttrMinutes === null || req.body.mttrMinutes === ''
          ? null
          : Number(req.body.mttrMinutes);
    }

    await existing.save();

    const populated = await Incident.findById(existing._id)
      .populate('service', 'name status domain ownerTeam')
      .lean();

    res.json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
}

export async function deleteIncident(req, res, next) {
  try {
    assertValidObjectId(req.params.id, 'incident ID');
    const deleted = await Incident.findByIdAndDelete(req.params.id);
    if (!deleted) {
      throw new AppError('Incident not found.', 404);
    }

    res.json({ success: true, data: { deletedId: req.params.id } });
  } catch (err) {
    next(err);
  }
}
