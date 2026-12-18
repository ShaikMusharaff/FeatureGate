import { z } from "zod";

const flagKey = z.string().min(2).max(64).regex(/^[a-z0-9]+(?:_[a-z0-9]+)*$/);
const userId = z.string()
  .min(1)
  .max(128)
  .refine((value) => value === value.trim(), "userId must not start or end with whitespace");

export const singleEvaluationSchema = z.object({
  flagKey,
  userId,
}).strict();

export const bulkEvaluationSchema = z.object({
  userId,
  flagKeys: z.array(flagKey).min(1).max(50),
}).strict().refine(
  ({ flagKeys }) => new Set(flagKeys).size === flagKeys.length,
  { message: "flagKeys must not contain duplicates", path: ["flagKeys"] },
);

export const playgroundEvaluationSchema = singleEvaluationSchema;
