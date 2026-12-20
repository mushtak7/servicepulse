import { Router } from "express";
import * as serviceController from "../controllers/serviceController.js";
import { validate } from "../middleware/validate.js";
import { validateObjectId } from "../middleware/validateObjectId.js";
import {
  createServiceSchema,
  getServiceChecksQuerySchema,
  listServicesQuerySchema,
  updateServiceSchema,
} from "../validators/serviceValidator.js";

const router = Router();

router.get(
  "/",
  validate(listServicesQuerySchema, "query"),
  serviceController.listServices
);
router.post(
  "/",
  validate(createServiceSchema, "body"),
  serviceController.createService
);

router.get("/:id", validateObjectId("id"), serviceController.getServiceById);
router.patch(
  "/:id",
  validateObjectId("id"),
  validate(updateServiceSchema, "body"),
  serviceController.updateService
);
router.delete("/:id", validateObjectId("id"), serviceController.deleteService);
router.post(
  "/:id/check",
  validateObjectId("id"),
  serviceController.triggerManualCheck
);
router.get(
  "/:id/checks",
  validateObjectId("id"),
  validate(getServiceChecksQuerySchema, "query"),
  serviceController.getServiceChecks
);

export default router;
