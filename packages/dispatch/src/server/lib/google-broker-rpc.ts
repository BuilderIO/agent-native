import type { createGoogleBrokerAdmission } from "../../db/google-broker-admission.js";
import {
  executeGoogleBrokerOperation,
  googleBrokerRequest,
  googleBrokerService,
} from "./google-broker-provider.js";

type Admission = ReturnType<typeof createGoogleBrokerAdmission>;

interface Dependencies {
  authenticateApp: (
    authorization: string,
  ) => Promise<{ appId: string; email: string; userId: string } | null>;
  admit: Admission["admit"];
  labEnabled: (userId: string) => Promise<boolean>;
  resolveGoogleCredential: (
    userId: string,
    accountId: string,
    assertedEmail: string,
    service: Parameters<Admission["admit"]>[0]["service"],
  ) => Promise<{ accessToken: string; refreshToken?: string } | null>;
  fetchProvider?: typeof fetch;
}

function rpcResponse(
  id: number | null,
  status: number,
  body:
    | { result: { ids: string[] } }
    | { error: { code: number; message: string } },
): Response {
  return Response.json(
    { jsonrpc: "2.0", id, ...body },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function failure(
  id: number | null,
  status: number,
  code: number,
  message: string,
) {
  return rpcResponse(id, status, { error: { code, message } });
}

export async function handleGoogleBrokerRpc(
  request: { authorization: string; handle: string; body: unknown },
  dependencies: Dependencies,
): Promise<Response> {
  const parsed = googleBrokerRequest.safeParse(request.body);
  if (!parsed.success) return failure(null, 400, -32600, "Invalid request");
  const {
    id,
    params: { operation },
  } = parsed.data;
  try {
    const app = await dependencies.authenticateApp(request.authorization);
    const denied = () => failure(id, 403, -32003, "Google access denied");
    if (!app) return denied();
    const service = googleBrokerService(operation);
    const grant = await dependencies.admit({
      handle: request.handle,
      verifiedAppId: app.appId,
      verifiedUserId: app.userId,
      service,
      operation,
    });
    if (grant.status === "rate_limited") {
      return failure(id, 429, -32029, "Google request limit exceeded");
    }
    if (
      grant.status !== "admitted" ||
      !(await dependencies.labEnabled(grant.userId))
    ) {
      return denied();
    }
    const credential = await dependencies.resolveGoogleCredential(
      grant.userId,
      grant.accountId,
      app.email,
      service,
    );
    if (!credential) return denied();
    return rpcResponse(id, 200, {
      result: await executeGoogleBrokerOperation(
        operation,
        credential,
        dependencies.fetchProvider,
      ),
    });
  } catch {
    return failure(id, 502, -32002, "Google request failed");
  }
}
