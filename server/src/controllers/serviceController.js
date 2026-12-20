import { Service } from "../models/Service.js";
import * as monitorService from "../services/monitorService.js";
import * as serviceService from "../services/serviceService.js";
import { AppError, asyncHandler, sendSuccess } from "../utils/apiResponse.js";

export const listServices = asyncHandler(async (req, res) => {
  const services = await serviceService.listServices(req.query);
  return sendSuccess(res, services, 200, { count: services.length });
});

export const createService = asyncHandler(async (req, res) => {
  const service = await serviceService.createService(req.body);
  return sendSuccess(res, service, 201);
});

export const getServiceById = asyncHandler(async (req, res) => {
  const service = await serviceService.getServiceById(req.params.id);
  return sendSuccess(res, service);
});

export const updateService = asyncHandler(async (req, res) => {
  const service = await serviceService.updateService(req.params.id, req.body);
  return sendSuccess(res, service);
});

export const deleteService = asyncHandler(async (req, res) => {
  const result = await serviceService.deleteService(req.params.id);
  return sendSuccess(res, result);
});

export const triggerManualCheck = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) {
    throw new AppError(404, "SERVICE_NOT_FOUND", "Service not found");
  }

  const result = await monitorService.runCheck(service);
  return sendSuccess(res, result);
});

export const getServiceChecks = asyncHandler(async (req, res) => {
  const { checks, meta } = await serviceService.getServiceChecks(
    req.params.id,
    req.query
  );
  return sendSuccess(res, checks, 200, meta);
});
