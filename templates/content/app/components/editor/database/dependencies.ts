import { actionErrorCode } from "@agent-native/core/client/use-action";
import type { DocumentProperty } from "@shared/api";
import { dependencyRole, isBlockingProperty } from "@shared/properties";

import { dbText } from "./text";

export interface DatabaseDependencyColumns {
  blockedBy: DocumentProperty | null;
  blocking: DocumentProperty | null;
}

export function databaseDependencyColumns(
  properties: readonly DocumentProperty[],
): DatabaseDependencyColumns {
  return {
    blockedBy:
      properties.find(
        (property) => dependencyRole(property.definition) === "blocked_by",
      ) ?? null,
    blocking:
      properties.find(
        (property) => dependencyRole(property.definition) === "blocking",
      ) ?? null,
  };
}

export function withDependencyColumnsForLab<
  T extends Pick<DocumentProperty, "definition">,
>(properties: T[], dependenciesLab: boolean): T[] {
  if (dependenciesLab) return properties;
  const hasBlocking = properties.some((property) =>
    isBlockingProperty(property.definition),
  );
  return hasBlocking
    ? properties.filter((property) => !isBlockingProperty(property.definition))
    : properties;
}

export function dependencyErrorMessage(
  errorOrCode: unknown,
): string | undefined {
  const code =
    typeof errorOrCode === "string"
      ? errorOrCode
      : actionErrorCode(errorOrCode);
  if (code === "DEPENDENCY_LOOP") return dbText("dependencyLoop");
  if (code === "DEPENDENCY_ROW_NOT_EDITABLE") {
    return dbText("dependencyRowNotEditable");
  }
  if (code === "DEPENDENCY_CHANGED") return dbText("dependencyChanged");
  return undefined;
}
