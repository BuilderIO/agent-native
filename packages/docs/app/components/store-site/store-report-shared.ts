import type { storeReport } from "../../lib/store-report.server";

export const reportPath = "/apps/alternatives/report/";
export const reportTitle = "Can open source replace your apps?";
export const reportMethod =
  "AI agents helped run tests, group public comments by sentiment and draft these guides. We link to the files, measurements and original discussions so you can check the findings. Interpreting a comment involves judgment, especially when someone praises one feature and criticizes another.";
export const reportDescription =
  "We compared open-source alternatives with the apps they aim to replace. See which features carry over, how real files export and where switching gets difficult.";

export type Coverage = Pick<
  ReturnType<typeof storeReport>["overall"],
  "supported" | "partial" | "missing" | "unknown"
>;

export function checks(row: Coverage) {
  return row.supported + row.partial + row.missing + row.unknown;
}
