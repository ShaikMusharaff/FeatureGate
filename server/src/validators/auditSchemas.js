import mongoose from "mongoose";
import { z } from "zod";
import {
  AUDIT_ACTION_VALUES,
  AUDIT_RESOURCE_TYPE_VALUES,
} from "../constants/auditActions.js";

const objectId = z.string().refine(mongoose.isObjectIdOrHexString, "Invalid ObjectId");
const pageNumber = z.string().regex(/^[1-9]\d*$/).transform(Number)
  .refine(Number.isSafeInteger, "Page must be a safe integer")
  .default("1");
const pageLimit = z.string().regex(/^[1-9]\d*$/).transform(Number)
  .refine((value) => value <= 100, "Limit must not exceed 100")
  .default("20");
const isoDate = z.string().datetime({ offset: true });

export const auditLogQuerySchema = z.object({
  environmentId: objectId.optional(),
  action: z.enum(AUDIT_ACTION_VALUES).optional(),
  resourceType: z.enum(AUDIT_RESOURCE_TYPE_VALUES).optional(),
  resourceId: objectId.optional(),
  startDate: isoDate.optional(),
  endDate: isoDate.optional(),
  page: pageNumber,
  limit: pageLimit,
}).strict().refine((value) =>
  !value.startDate || !value.endDate ||
  new Date(value.startDate) <= new Date(value.endDate), {
  message: "startDate must be earlier than or equal to endDate",
  path: ["startDate"],
}).refine((value) => (value.page - 1) * value.limit <= Number.MAX_SAFE_INTEGER, {
  message: "Requested page is too large",
  path: ["page"],
});
