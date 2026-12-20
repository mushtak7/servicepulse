import mongoose from "mongoose";

const incidentNoteSchema = new mongoose.Schema(
  {
    author: { type: String, required: true, trim: true, maxlength: 60 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const incidentSchema = new mongoose.Schema(
  {
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    status: {
      type: String,
      enum: ["open", "acknowledged", "resolved"],
      default: "open",
    },
    severity: {
      type: String,
      enum: ["minor", "major", "critical"],
      default: "major",
    },
    triggerReason: {
      type: String,
      required: true,
      maxlength: 300,
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    acknowledgedAt: {
      type: Date,
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    durationSec: {
      type: Number,
      default: null,
    },
    notes: {
      type: [incidentNoteSchema],
      default: [],
    },
  },
  { timestamps: true }
);

incidentSchema.index({ serviceId: 1, status: 1 });
incidentSchema.index({ status: 1, startedAt: -1 });

export const Incident = mongoose.model("Incident", incidentSchema);
