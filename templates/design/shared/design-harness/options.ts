import { experimentDirection } from "@agent-native/core/design-harness";

export interface DesignHarnessOptions {
  experiment?: boolean;
}

export const EXPERIMENT_DIRECTION = `\n\n${experimentDirection(
  "Call start-design-task with experiment true. ",
)}`;

export function designHarnessContext(options?: DesignHarnessOptions): string {
  return options?.experiment ? EXPERIMENT_DIRECTION : "";
}
