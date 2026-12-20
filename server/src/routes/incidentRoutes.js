import { Router } from "express";
import * as incidentController from "../controllers/incidentController.js";
import { validate } from "../middleware/validate.js";
import { validateObjectId } from "../middleware/validateObjectId.js";
import {
  addIncidentNoteSchema,
  listIncidentsQuerySchema,
  updateIncidentStatusSchema,
} from "../validators/incidentValidator.js";

const router = Router();

router.get(
  "/",
  validate(listIncidentsQuerySchema, "query"),
  incidentController.listIncidents
);
router.get("/:id", validateObjectId("id"), incidentController.getIncidentById);
router.patch(
  "/:id/status",
  validateObjectId("id"),
  validate(updateIncidentStatusSchema, "body"),
  incidentController.updateIncidentStatus
);
router.post(
  "/:id/notes",
  validateObjectId("id"),
  validate(addIncidentNoteSchema, "body"),
  incidentController.addIncidentNote
);

export default router;
