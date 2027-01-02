export {
  ownableColumns,
  createSharesTable,
  roleSatisfies,
  ROLE_RANK,
  type Visibility,
  type ShareRole,
  type PrincipalType,
} from "./schema.js";

export {
  sharesTableMigrationSql,
  ensureSharesTableColumns,
} from "./share-columns.js";

export {
  registerShareableResource,
  getShareableResource,
  requireShareableResource,
  listShareableResources,
  MAX_PUBLIC_FOLLOWERS,
  MAX_SHARE_FOLLOWERS,
  type ShareFollower,
  type ShareableResourceRegistration,
  type ShareEmailExtras,
} from "./registry.js";

export {
  accessFilter,
  resolveAccess,
  resolveAccessMany,
  assertAccess,
  currentAccess,
  ForbiddenError,
  isResourceAvailable,
  resolveAccessStatus,
  registerHostAccessResolver,
  type HostAccessResolver,
  type AccessContext,
  type ResolvedAccess,
  type ResourceAccessState,
  type ResourceAccessStatus,
} from "./access.js";

export {
  announceResourceAccessChange,
  grantResourceAccess,
  type GrantResourceAccessInput,
} from "./grant.js";

export {
  ACCESS_REQUEST_NOTE_MAX_LENGTH,
  accessRequestReviewPath,
  approveAccessRequest,
  declineAccessRequest,
  getAccessRequestReview,
  listResourceAccessRequests,
  requestResourceAccess,
  resolveLinkStatus,
  type AccessGrantedEmail,
  type AccessRequestReview,
  type RequestResourceAccessResult,
  type ResourceAccessRequestList,
  type ResourceLinkStatus,
  type ViewerAccessRequest,
} from "./access-requests.js";
export { deleteAccessRequestsForResource } from "./access-request-store.js";

export {
  filterRecipientsByResourceAccess,
  type FilterRecipientsInput,
} from "./recipients.js";
