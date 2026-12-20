import mongoose from "mongoose";

const healthCheckSchema = new mongoose.Schema({
  serviceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Service",
    required: true,
  },
  isUp: {
    type: Boolean,
    required: true,
  },
  statusCode: {
    type: Number,
    default: null,
  },
  latencyMs: {
    type: Number,
    required: true,
    min: 0,
  },
  errorMessage: {
    type: String,
    default: null,
    maxlength: 300,
  },
  checkedAt: {
    type: Date,
    default: Date.now,
  },
});

// Fast chart queries for a single service sorted by recency
healthCheckSchema.index({ serviceId: 1, checkedAt: -1 });
// Automatic 7-day data retention (604,800 seconds)
healthCheckSchema.index({ checkedAt: 1 }, { expireAfterSeconds: 604800 });

export const HealthCheck = mongoose.model("HealthCheck", healthCheckSchema);
