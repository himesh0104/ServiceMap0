import { FeatureFlow } from '../models/FeatureFlow.js';
import { Service } from '../models/Service.js';
import { AppError } from '../utils/AppError.js';
import { assertValidObjectId, validateFeaturePayload } from '../utils/validators.js';

export async function listFeatures(_req, res, next) {
  try {
    const features = await FeatureFlow.find()
      .populate('steps.service', 'name status domain environment')
      .sort({ criticality: 1, name: 1 })
      .lean();

    res.json({ success: true, data: features });
  } catch (err) {
    next(err);
  }
}

export async function createFeature(req, res, next) {
  try {
    validateFeaturePayload(req.body);

    const serviceIds = [...new Set(req.body.steps.map((s) => s.service))];
    const existingCount = await Service.countDocuments({ _id: { $in: serviceIds } });
    if (existingCount !== serviceIds.length) {
      throw new AppError('One or more steps reference a non-existent service.', 400);
    }

    const normalizedSteps = req.body.steps.map((step, idx) => ({
      order: Number(step.order) || idx + 1,
      service: step.service,
      action: step.action.trim(),
      endpoint: step.endpoint?.trim() || '',
      dataStore: step.dataStore?.trim() || '',
    }));

    const created = await FeatureFlow.create({
      name: req.body.name.trim(),
      description: req.body.description?.trim() || '',
      criticality: req.body.criticality || 'tier-1',
      owner: req.body.owner.trim(),
      steps: normalizedSteps,
    });

    const populated = await FeatureFlow.findById(created._id)
      .populate('steps.service', 'name status domain environment')
      .lean();

    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
}

export async function deleteFeature(req, res, next) {
  try {
    assertValidObjectId(req.params.id, 'feature flow ID');
    const deleted = await FeatureFlow.findByIdAndDelete(req.params.id);
    if (!deleted) {
      throw new AppError('Feature flow not found.', 404);
    }

    res.json({ success: true, data: { deletedId: req.params.id } });
  } catch (err) {
    next(err);
  }
}
