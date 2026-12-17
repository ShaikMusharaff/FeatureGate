import { z } from "zod";

const projectName = z.string().trim().min(2).max(80);
const projectDescription = z.string().trim().max(500);

export const createProjectSchema = z.object({
  name: projectName,
  description: projectDescription.optional().default(""),
}).strict();

export const updateProjectSchema = z.object({
  name: projectName.optional(),
  description: projectDescription.optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: "At least one project field must be provided",
});
