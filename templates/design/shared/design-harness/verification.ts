import { z } from "zod";

export const captureWidth = z.number().int().min(200).max(3840);
export const captureHeight = z.number().int().min(200).max(4096);

export const captureTarget = z.object({
  fileId: z.string().min(1),
  widths: z.array(captureWidth).min(1),
  heights: z.array(captureHeight).optional(),
});

export type VerificationTarget =
  | z.infer<typeof captureTarget>
  | {
      fileId: string;
      manualReview: string;
    };

// Only suggest screenshot arguments the renderer can accept. Do not silently
// rescale print artwork or a small banner to a different aspect ratio.
export function verificationTarget(
  fileId: string,
  width: number,
  height: number,
  breakpoints: number[],
  fixed: boolean,
): VerificationTarget {
  const widths = fixed ? [width] : [...new Set([width, ...breakpoints])];
  const parsed = captureTarget.safeParse({
    fileId,
    widths,
    ...(fixed ? { heights: [height] } : {}),
  });
  if (parsed.success) return parsed.data;
  return {
    fileId,
    manualReview:
      "Canvas outside screenshot limits. Inspect at the requested dimensions in the editor and disclose any unverified size.",
  };
}
