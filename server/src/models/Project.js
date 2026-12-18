import mongoose from "mongoose";

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    key: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      immutable: true,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    flagMutationVersion: {
      type: Number,
      default: 0,
      select: false,
    },
    apiKeyMutationVersion: {
      type: Number,
      default: 0,
      select: false,
    },
  },
  { timestamps: true },
);

projectSchema.index({ ownerId: 1, key: 1 }, { unique: true });
projectSchema.index({ ownerId: 1, createdAt: -1 });

const Project = mongoose.model("Project", projectSchema);

export default Project;
