import { z } from "zod";

const optionalQueryBoolean = z
  .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
  .optional()
  .transform((value) =>
    value === undefined
      ? undefined
      : value === true || value === "true" || value === "1",
  );

export const getDesignSchema = z.object({
  id: z.string().describe("Design ID"),
  fileId: z.string().min(1).optional().describe("Read one design file by ID"),
  includeFileContent: optionalQueryBoolean.describe(
    "Set false to return file metadata without HTML contents",
  ),
  includeDesignData: optionalQueryBoolean.describe(
    "Set false to skip the board data when reading file metadata or one file",
  ),
  reviewPreview: optionalQueryBoolean.describe(
    "Human Review only: read a design in the current organization. Requires an organization owner or admin.",
  ),
  reviewOrgId: z
    .string()
    .min(1)
    .optional()
    .describe("The customer organization shown in this Human Review row."),
});
