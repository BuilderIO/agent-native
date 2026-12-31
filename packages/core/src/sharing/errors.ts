export type ForbiddenErrorApprover = "org_admin" | "resource_owner";

export interface ForbiddenErrorOptions {
  errorCode?: string;
  approver?: ForbiddenErrorApprover;
}

export class ForbiddenError extends Error {
  statusCode = 403;
  readonly errorCode?: string;
  readonly approver?: ForbiddenErrorApprover;

  constructor(message = "Forbidden", options?: ForbiddenErrorOptions | string) {
    super(message);
    this.name = "ForbiddenError";
    if (typeof options === "string") {
      this.errorCode = options;
    } else if (options) {
      this.errorCode = options.errorCode;
      this.approver = options.approver;
    }
  }
}
