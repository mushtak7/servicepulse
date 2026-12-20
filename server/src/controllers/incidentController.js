import * as incidentService from "../services/incidentService.js";
import { asyncHandler, sendSuccess } from "../utils/apiResponse.js";

export const listIncidents = asyncHandler(async (req, res) => {
  const incidents = await incidentService.listIncidents(req.query);
  return sendSuccess(res, incidents, 200, { count: incidents.length });
});

export const getIncidentById = asyncHandler(async (req, res) => {
  const incident = await incidentService.getIncidentById(req.params.id);
  return sendSuccess(res, incident);
});

export const updateIncidentStatus = asyncHandler(async (req, res) => {
  const incident = await incidentService.updateIncidentStatus(
    req.params.id,
    req.body
  );
  return sendSuccess(res, incident);
});

export const addIncidentNote = asyncHandler(async (req, res) => {
  const incident = await incidentService.addIncidentNote(
    req.params.id,
    req.body
  );
  return sendSuccess(res, incident, 201);
});
