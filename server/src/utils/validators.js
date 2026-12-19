import mongoose from 'mongoose';
import { AppError } from './AppError.js';

function assertObjectPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError('Request payload must be a JSON object.', 400);
  }
}

export function assertValidObjectId(id, label = 'Resource ID') {
  if (typeof id !== 'string' || !mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label}: "${id}"`, 400);
  }
}

export function validateServicePayload(body, { partial = false } = {}) {
  assertObjectPayload(body);
  const errors = {};

  if (!partial || body.name !== undefined) {
    if (typeof body.name !== 'string' || body.name.trim().length < 2) {
      errors.name = 'Service name must be at least 2 characters.';
    }
  }

  if (!partial || body.ownerTeam !== undefined) {
    if (typeof body.ownerTeam !== 'string' || body.ownerTeam.trim().length < 2) {
      errors.ownerTeam = 'Owner team is required.';
    }
  }

  if (body.domain !== undefined && typeof body.domain !== 'string') {
    errors.domain = 'Domain must be a string.';
  }

  if (body.description !== undefined && typeof body.description !== 'string') {
    errors.description = 'Description must be a string.';
  }

  if (body.environment !== undefined && !['production', 'staging', 'development'].includes(body.environment)) {
    errors.environment = 'Environment must be production, staging, or development.';
  }

  if (body.status !== undefined && !['healthy', 'degraded', 'down'].includes(body.status)) {
    errors.status = 'Status must be healthy, degraded, or down.';
  }

  if (body.avgLatencyMs !== undefined) {
    const latency = Number(body.avgLatencyMs);
    if (
      body.avgLatencyMs === null ||
      typeof body.avgLatencyMs === 'boolean' ||
      !Number.isFinite(latency) ||
      latency < 0
    ) {
      errors.avgLatencyMs = 'Average latency must be a non-negative number.';
    }
  }

  if (body.repoUrl !== undefined && body.repoUrl !== '') {
    if (typeof body.repoUrl !== 'string') {
      errors.repoUrl = 'Repository URL must be a valid URL.';
    } else {
      try {
        const parsed = new URL(body.repoUrl);
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          errors.repoUrl = 'Repository URL must use http or https.';
        }
      } catch {
        errors.repoUrl = 'Repository URL must be a valid URL.';
      }
    }
  }

  if (body.dependencies !== undefined) {
    if (!Array.isArray(body.dependencies)) {
      errors.dependencies = 'Dependencies must be an array of service IDs.';
    } else if (
      body.dependencies.some((depId) => typeof depId !== 'string' || !mongoose.Types.ObjectId.isValid(depId))
    ) {
      errors.dependencies = 'All dependency IDs must be valid MongoDB ObjectIds.';
    }
  }

  if (body.endpoints !== undefined) {
    if (!Array.isArray(body.endpoints)) {
      errors.endpoints = 'Endpoints must be an array.';
    } else {
      for (let i = 0; i < body.endpoints.length; i += 1) {
        const ep = body.endpoints[i];
        if (!ep || typeof ep !== 'object' || Array.isArray(ep)) {
          errors[`endpoints[${i}]`] = 'Each endpoint must be a valid object.';
        } else if (typeof ep.path !== 'string' || !ep.path.trim()) {
          errors[`endpoints[${i}].path`] = 'Each endpoint requires a non-empty path.';
        }
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    throw new AppError('Validation failed for service payload.', 400, errors);
  }
}

export function validateFeaturePayload(body) {
  assertObjectPayload(body);
  const errors = {};

  if (typeof body.name !== 'string' || body.name.trim().length < 2) {
    errors.name = 'Feature name must be at least 2 characters.';
  }

  if (typeof body.owner !== 'string' || body.owner.trim().length < 2) {
    errors.owner = 'Feature owner is required.';
  }

  if (body.description !== undefined && typeof body.description !== 'string') {
    errors.description = 'Description must be a string.';
  }

  if (body.criticality !== undefined && !['tier-0', 'tier-1', 'tier-2'].includes(body.criticality)) {
    errors.criticality = 'Criticality must be tier-0, tier-1, or tier-2.';
  }

  if (!Array.isArray(body.steps) || body.steps.length === 0) {
    errors.steps = 'At least one execution step is required.';
  } else {
    for (let i = 0; i < body.steps.length; i += 1) {
      const step = body.steps[i];
      if (!step || typeof step !== 'object' || Array.isArray(step)) {
        errors[`steps[${i}]`] = 'Each step must be a valid step object.';
        continue;
      }
      if (typeof step.service !== 'string' || !mongoose.Types.ObjectId.isValid(step.service)) {
        errors[`steps[${i}].service`] = 'Each step must reference a valid service ID.';
      }
      if (typeof step.action !== 'string' || step.action.trim().length < 2) {
        errors[`steps[${i}].action`] = 'Each step requires an action description.';
      }
      if (step.endpoint !== undefined && typeof step.endpoint !== 'string') {
        errors[`steps[${i}].endpoint`] = 'Step endpoint must be a string.';
      }
      if (step.dataStore !== undefined && typeof step.dataStore !== 'string') {
        errors[`steps[${i}].dataStore`] = 'Step data store must be a string.';
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    throw new AppError('Validation failed for feature flow payload.', 400, errors);
  }
}

export function validateIncidentPayload(body, { partial = false } = {}) {
  assertObjectPayload(body);
  const errors = {};

  if (!partial || body.title !== undefined) {
    if (typeof body.title !== 'string' || body.title.trim().length < 4) {
      errors.title = 'Incident title must be at least 4 characters.';
    }
  }

  if (!partial || body.service !== undefined) {
    if (typeof body.service !== 'string' || !mongoose.Types.ObjectId.isValid(body.service)) {
      errors.service = 'A valid impacted service ID is required.';
    }
  }

  if (body.severity !== undefined && !['P0', 'P1', 'P2', 'P3'].includes(body.severity)) {
    errors.severity = 'Severity must be P0, P1, P2, or P3.';
  }

  if (body.status !== undefined && !['open', 'investigating', 'resolved'].includes(body.status)) {
    errors.status = 'Status must be open, investigating, or resolved.';
  }

  if (body.summary !== undefined && typeof body.summary !== 'string') {
    errors.summary = 'Summary must be a string.';
  }

  if (body.rootCause !== undefined && typeof body.rootCause !== 'string') {
    errors.rootCause = 'Root cause must be a string.';
  }

  if (body.mttrMinutes !== undefined && body.mttrMinutes !== null && body.mttrMinutes !== '') {
    const mttr = Number(body.mttrMinutes);
    if (typeof body.mttrMinutes === 'boolean' || !Number.isFinite(mttr) || mttr < 0) {
      errors.mttrMinutes = 'MTTR minutes must be a non-negative number.';
    }
  }

  if (Object.keys(errors).length > 0) {
    throw new AppError('Validation failed for incident payload.', 400, errors);
  }
}
