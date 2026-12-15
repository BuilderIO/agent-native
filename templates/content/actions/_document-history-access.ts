import { ActionContractError } from "@agent-native/core";
import { assertAccess } from "@agent-native/core/sharing";

export async function assertHistoryAccess(documentId: string) {
  const access = await assertAccess("document", documentId, "viewer");
  if (access.resource.trashedAt) {
    throw new ActionContractError("Document not found.", {
      errorCode: "DOCUMENT_NOT_FOUND",
      statusCode: 404,
    });
  }
  return access;
}
