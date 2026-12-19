import mongoose from 'mongoose';

const endpointSchema = new mongoose.Schema(
  {
    method: {
      type: String,
      enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      default: 'GET',
    },
    path: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false }
);

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      unique: true,
      minlength: [2, 'Service name must be at least 2 characters'],
      maxlength: [80, 'Service name cannot exceed 80 characters'],
    },
    domain: {
      type: String,
      required: [true, 'Domain is required'],
      trim: true,
      default: 'Core Platform',
    },
    description: {
      type: String,
      trim: true,
      maxlength: [400, 'Description cannot exceed 400 characters'],
      default: '',
    },
    techStack: {
      type: [String],
      default: [],
    },
    ownerTeam: {
      type: String,
      required: [true, 'Owner team is required'],
      trim: true,
    },
    environment: {
      type: String,
      enum: ['production', 'staging', 'development'],
      default: 'production',
    },
    status: {
      type: String,
      enum: ['healthy', 'degraded', 'down'],
      default: 'healthy',
    },
    avgLatencyMs: {
      type: Number,
      min: [0, 'Latency cannot be negative'],
      default: 45,
    },
    repoUrl: {
      type: String,
      trim: true,
      default: '',
    },
    endpoints: {
      type: [endpointSchema],
      default: [],
    },
    dependencies: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Service',
      },
    ],
  },
  {
    timestamps: true,
  }
);

export const Service = mongoose.model('Service', serviceSchema);
