import mongoose from "mongoose";

const apiKeySchema = new mongoose.Schema(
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
      required: true,
      immutable: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    keyHash: {
      type: String,
      required: true,
      select: false,
    },
    prefix: {
      type: String,
      required: true,
      immutable: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

apiKeySchema.index({ keyHash:  1 }, { unique: true });
apiKeySchema.index({ projectId: 1, environmentId: 1, createdAt: -1 });

const ApiKey = mongoose.model("ApiKey", apiKeySchema);

export default ApiKey;
