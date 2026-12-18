import mongoose from "mongoose";
import {
  AUDIT_ACTION_VALUES,
  AUDIT_RESOURCE_TYPE_VALUES,
} from "../constants/auditActions.js";

const auditLogSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      immutable: true,
    },
    environmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Environment",
      default: null,
      immutable: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    actorName: { type: String, required: true, immutable: true },
    action: { type: String, enum: AUDIT_ACTION_VALUES, required: true, immutable: true },
    resourceType: { type: String, enum: AUDIT_RESOURCE_TYPE_VALUES, required: true, immutable: true },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      immutable: true,
    },
    resourceName: { type: String, required: true, immutable: true },
    resourceKey: { type: String, default: null, immutable: true },
    environmentName: { type: String, default: null, immutable: true },
    previousValue: { type: mongoose.Schema.Types.Mixed, default: null, immutable: true },
    newValue: { type: mongoose.Schema.Types.Mixed, default: null, immutable: true },
    changedFields: { type: [String], default: [], immutable: true },
    createdAt: { type: Date, default: Date.now, immutable: true },
  },
  { versionKey: false },
);

auditLogSchema.index({ projectId: 1, createdAt: -1, _id: -1 });
auditLogSchema.index({ projectId: 1, environmentId: 1, createdAt: -1 });
auditLogSchema.index({ projectId: 1, resourceType: 1, resourceId: 1, createdAt: -1 });

const AuditLog = mongoose.model("AuditLog", auditLogSchema);

export default AuditLog;
