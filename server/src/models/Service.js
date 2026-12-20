import mongoose from "mongoose";

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    url: {
      type: String,
      required: true,
      trim: true,
    },
    method: {
      type: String,
      enum: ["GET", "HEAD"],
      default: "GET",
    },
    expectedStatus: {
      type: Number,
      default: 200,
      min: 100,
      max: 599,
    },
    intervalSec: {
      type: Number,
      default: 60,
      min: 30,
      max: 3600,
    },
    timeoutMs: {
      type: Number,
      default: 5000,
      min: 1000,
      max: 15000,
    },
    failureThreshold: {
      type: Number,
      default: 2,
      min: 1,
      max: 5,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    // Denormalized snapshot for fast dashboard reads
    currentStatus: {
      type: String,
      enum: ["up", "degraded", "down", "pending"],
      default: "pending",
    },
    consecutiveFailures: {
      type: Number,
      default: 0,
    },
    lastLatencyMs: {
      type: Number,
      default: null,
    },
    lastStatusCode: {
      type: Number,
      default: null,
    },
    lastCheckedAt: {
      type: Date,
      default: null,
    },
    nextCheckAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Supports poller query: find active services due for a check
serviceSchema.index({ isActive: 1, nextCheckAt: 1 });
serviceSchema.index({ currentStatus: 1 });

export const Service = mongoose.model("Service", serviceSchema);
