import { actionErrorCode } from "@agent-native/core/client/use-action";

export function workspaceReferenceErrorMessage(
  error: unknown,
  localizedMessage: string,
): string | undefined {
  return actionErrorCode(error) === "WORKSPACE_CATALOG_REFERENCE_PROTECTED"
    ? localizedMessage
    : undefined;
}

/** The save was refused because it was made from an old read of the property. */
export function isStalePropertyRead(error: unknown): boolean {
  const code = actionErrorCode(error);
  return code === "PROPERTY_CHANGED" || code === "SCHEMA_REVISION_CONFLICT";
}

export function optionRemovalErrorMessage(
  error: unknown,
  messages: { inUse: string; keptByRule: string },
): string | undefined {
  const code = actionErrorCode(error);
  if (code === "OPTION_IN_USE") return messages.inUse;
  if (code === "COLUMN_RULE_IN_USE") return messages.keptByRule;
  return undefined;
}
