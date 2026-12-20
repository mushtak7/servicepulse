import mongoose from "mongoose";
import { z } from "zod";

const objectIdSchema = z
  .string()
  .trim()
  .refine((value) => mongoose.isValidObjectId(value), {
    message: "Invalid MongoDB ObjectId",
  });

export const listIncidentsQuerySchema = z.object({
  status: z.enum(["open", "acknowledged", "resolved"]).optional(),
  severity: z.enum(["minor", "major", "critical"]).optional(),
  serviceId: objectIdSchema.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export const updateIncidentStatusSchema = z.object({
  status: z.enum(["open", "acknowledged", "resolved"]),
  severity: z.enum(["minor", "major", "critical"]).optional(),
});

export const addIncidentNoteSchema = z.object({
  author: z
    .string()
    .trim()
    .min(1, "Author name is required")
    .max(60, "Author name must be 60 characters or fewer"),
  message: z
    .string()
    .trim()
    .min(1, "Note message is required")
    .max(500, "Note message must be 500 characters or fewer"),
});
