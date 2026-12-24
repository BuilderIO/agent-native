import { runWithRequestContext } from "@agent-native/core/server";

export function runAsPersonalUser<T>(
  userEmail: string,
  run: () => T | Promise<T>,
): T | Promise<T> {
  return runWithRequestContext({ userEmail, orgScope: "personal" }, run);
}
