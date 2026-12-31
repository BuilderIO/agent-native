export type AuthorizationDenialCode =
  | "unauthenticated"
  | "invalid_policy"
  | "missing_app_identity"
  | "org_membership"
  | "app_entitlement"
  | "app_permission"
  | "resource_access"
  | "service_principal_inactive";

export type AuthorizationApprover = "org_admin" | "resource_owner";

export type AuthorizationUnavailableProvider =
  | "postgres-openfga"
  | "workspace-directory"
  | "legacy";

export class AuthorizationUnavailableError extends Error {
  readonly statusCode = 503;
  readonly errorCode = "authorization_unavailable";
  readonly reason: string;
  readonly provider: AuthorizationUnavailableProvider;
  readonly upstreamStatus?: number | undefined;
  readonly detail?: string | undefined;

  constructor(
    message: string,
    details: {
      reason: string;
      provider: AuthorizationUnavailableProvider;
      upstreamStatus?: number | undefined;
      detail?: string | undefined;
      cause?: unknown;
    },
  ) {
    super(
      message,
      details.cause === undefined ? undefined : { cause: details.cause },
    );
    this.name = "AuthorizationUnavailableError";
    this.reason = details.reason;
    this.provider = details.provider;
    this.upstreamStatus = details.upstreamStatus;
    this.detail = details.detail;
  }
}
