export type ForbiddenErrorApprover = "org_admin" | "resource_owner";

export interface ForbiddenErrorOptions {
  denialCode?: string | undefined;
  approver?: ForbiddenErrorApprover | undefined;
}

export class ForbiddenError extends Error {
  statusCode = 403;
  readonly denialCode?: string | undefined;
  readonly approver?: ForbiddenErrorApprover | undefined;

  constructor(message = "Forbidden", options?: ForbiddenErrorOptions | string) {
    super(message);
    this.name = "ForbiddenError";
    if (typeof options === "string") {
      this.denialCode = options;
    } else if (options) {
      this.denialCode = options.denialCode;
      this.approver = options.approver;
    }
  }
}
