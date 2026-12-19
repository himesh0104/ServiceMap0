import mongoose from 'mongoose';

const flowStepSchema = new mongoose.Schema(
  {
    order: {
      type: Number,
      required: true,
      min: 1,
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'Each step must reference a service'],
    },
    action: {
      type: String,
      required: [true, 'Step action description is required'],
      trim: true,
      maxlength: 160,
    },
    endpoint: {
      type: String,
      trim: true,
      default: '',
    },
    dataStore: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false }
);

const featureFlowSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Feature name is required'],
      trim: true,
      unique: true,
      minlength: [2, 'Feature name must be at least 2 characters'],
      maxlength: [100, 'Feature name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [400, 'Description cannot exceed 400 characters'],
      default: '',
    },
    criticality: {
      type: String,
      enum: ['tier-0', 'tier-1', 'tier-2'],
      default: 'tier-1',
    },
    owner: {
      type: String,
      required: [true, 'Feature owner is required'],
      trim: true,
    },
    steps: {
      type: [flowStepSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'A feature flow must contain at least one step',
      },
    },
  },
  {
    timestamps: true,
  }
);

export const FeatureFlow = mongoose.model('FeatureFlow', featureFlowSchema);
