import mongoose from "mongoose";

const environmentSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      immutable: true,
    },
    name: {
      type: String,
      required: true,
      enum: ["Development", "Staging", "Production"],
    },
    key: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      immutable: true,
      enum: ["development", "staging", "production"],
    },
  },
  { timestamps: true },
);

environmentSchema.index({ projectId:  1, key: 1 }, { unique: true });

const Environment = mongoose.model("Environment", environmentSchema);

export default Environment;
