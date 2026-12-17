import mongoose from "mongoose";

const configurationSchema = new mongoose.Schema(
  {
    environmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Environment",
      required: true,
      immutable: true,
    },
    enabled: {
      type: Boolean,
      required: true,
      default: false,
    },
    rolloutPercentage: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      max: 100,
      validate: {
        validator: Number.isInteger,
        message: "Rollout percentage must be an integer",
      },
    },
  },
  { _id: false },
);

const featureFlagSchema = new mongoose.Schema(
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
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    key: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      immutable: true,
      minlength: 2,
      maxlength: 64,
      match: /^[a-z0-9]+(?:_[a-z0-9]+)*$/,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    configurations: {
      type: [configurationSchema],
      required: true,
      validate: [
        {
          validator(configurations) {
            const ids = configurations.map(({ environmentId }) => environmentId.toString());
            return ids.length === new Set(ids).size;
          },
          message: "Environment configurations must not be duplicated",
        },
      ],
    },
  },
  { timestamps: true },
);

featureFlagSchema.index({ projectId: 1, key: 1 }, { unique: true });
featureFlagSchema.index({ projectId: 1, createdAt: -1 });

const FeatureFlag = mongoose.model("FeatureFlag", featureFlagSchema);

export default FeatureFlag;
