import { registerDbDependency } from "../db/readiness.js";
import type { EmailCta, EmailLinkBlock } from "../server/email-template.js";
import type { UserProfile } from "../user-profile/shared.js";
import { ensureWorkspaceUserGroupsTable } from "../workspace-connections/groups.js";
import type { AccessProjectedResource } from "./access.js";

export interface ShareEmailExtras {
  paragraphs?: string[];
  secondaryCta?: EmailCta;
  linkBlock?: EmailLinkBlock;
  closingParagraphs?: string[];
}

/** The most resources one change may carry along through `publicFollowers`. */
export const MAX_PUBLIC_FOLLOWERS = 500;

export interface ShareableResourceRegistration {
  type: string;
  resourceTable: any;
  sharesTable: any;
  displayName: string;
  titleColumn?: string;
  getResourcePath?: (resource: any) => string | undefined;
  getLogoUrl?: (
    resource: any,
  ) => string | undefined | Promise<string | undefined>;
  getBrandName?: (
    resource: any,
  ) => string | undefined | Promise<string | undefined>;
  getSender?: (
    resource: any,
    ctx: { sender: UserProfile },
  ) =>
    | { fromName?: string; replyTo?: string }
    | undefined
    | Promise<{ fromName?: string; replyTo?: string } | undefined>;
  getHeroHtml?: (
    resource: any,
    ctx: { href: string; alt?: string },
  ) => string | undefined | Promise<string | undefined>;
  getShareEmailExtras?: (
    resource: any,
    ctx: { href: string; sender: UserProfile; recipientEmail: string },
  ) => ShareEmailExtras | undefined | Promise<ShareEmailExtras | undefined>;
  getDb: () => any;
  /**
   * Optional resource-owned persistence hook for visibility changes. Use this
   * when changing visibility must share a transaction with another invariant,
   * such as reserving a human-readable name before the row becomes visible.
   * The generic action falls back to a direct update when this is omitted.
   * It must write all of its change or none of it: when a later resource in
   * a batch fails, the action undoes earlier ones by calling it again with
   * their previous visibility, unless another change has replaced its own.
   */
  persistVisibilityChange?: (args: {
    resource: any;
    resourceId: string;
    visibility: "private" | "org" | "public";
    update: Record<string, unknown>;
    userEmail?: string;
    orgId?: string;
  }) => void | Promise<void>;
  /**
   * Runs before a sharing change is persisted. Throw to refuse the change.
   * It receives the resource row, so a registration can refuse per-row states
   * (for example, a resource that holds private content). Runs only for a
   * visibility change that differs from the current value, and for every
   * `share-resource` grant. It runs again after that change is written, and a
   * refusal then undoes the write, so one change can call it twice: keep it
   * free of side effects.
   */
  assertSharingChange?: (args: {
    resource: any;
    change:
      | { kind: "visibility"; visibility: "private" | "org" | "public" }
      | {
          kind: "grant";
          principalType: string;
          principalId: string;
        };
  }) => void | Promise<void>;
  allowPublic?: boolean;
  /**
   * Resources that go public with this one and leave public with it, such as
   * a page's sub-pages. When `set-resource-visibility` makes this resource
   * public, each of these becomes public too; when it takes this resource out
   * of public, each of these still public follows it to the new visibility.
   * They change in the same all-or-nothing call, with the same checks, and
   * ones the caller can't manage are left as they are. The share listing
   * counts the public ones for the resource's managers.
   *
   * Return only the followers whose visibility is public when `isPublic` is
   * true, and only the others when it is false, so a resource with many
   * followers that are already where they belong can still change. Stop one
   * past `MAX_PUBLIC_FOLLOWERS`: a change that would carry more is refused,
   * and the listing reports "more than" that many.
   */
  publicFollowers?: (
    resource: AccessProjectedResource,
    options: { isPublic: boolean },
  ) => Promise<string[]>;
  /**
   * Ask before a private resource opens to the whole organization. For types
   * whose content is easy to overlook, such as a chat's messages and files;
   * everywhere else the panel saves the change at once, and it can be undone
   * the same way.
   */
  confirmOrgVisibility?: boolean;
  publicAccessRole?:
    | "viewer"
    | "commenter"
    | "editor"
    | "admin"
    | ((
        resource: any,
        ctx: {
          userEmail?: string;
          orgId?: string;
          authCapability?: string;
        },
      ) =>
        | "viewer"
        | "commenter"
        | "editor"
        | "admin"
        | Promise<"viewer" | "commenter" | "editor" | "admin">);
  /**
   * The role a request's scoped auth capability grants on this one resource,
   * whatever its visibility. Asked only when the request carries a capability;
   * return `undefined` when the capability names something else.
   */
  capabilityAccessRole?: (
    resource: Record<string, unknown>,
    ctx: {
      userEmail?: string | undefined;
      orgId?: string | undefined;
      authCapability: string;
    },
  ) =>
    | "viewer"
    | "commenter"
    | "editor"
    | undefined
    | Promise<"viewer" | "commenter" | "editor" | undefined>;
  requireOrgMemberForUserShares?: boolean;
  supportsGroupShares?: boolean;
  /**
   * Grant manager access to registration-specific identities. When supplied,
   * a resource-level admin share does not bypass this policy; non-managers
   * resolve at editor.
   */
  canManageAccess?: (
    resource: any,
    ctx: {
      userEmail?: string;
      orgId?: string;
    },
  ) => boolean | Promise<boolean>;
  /**
   * Resources that return the same key get the same `canManageAccess` answer
   * for the same viewer, so `resolveAccessMany` asks once per key. Return
   * `undefined` for a resource whose answer depends on more than the key.
   */
  canManageAccessKey?: (
    resource: { orgId?: string | null },
    ctx: {
      userEmail?: string;
      orgId?: string;
    },
  ) => string | undefined;
  resolveAccessContext?: (ctx: {
    userEmail?: string;
    orgId?: string;
    authCapability?: string;
  }) => {
    userEmail?: string;
    orgId?: string;
    authCapability?: string;
  };
  ownerAccessIgnoresOrg?: boolean;
  /**
   * Whether a row still counts as an openable resource, for example not in
   * the trash. `columns` are the resource-table keys `isAvailable` reads;
   * they join the lightweight access projection. A row that fails the rule
   * reads as missing to anyone who can't open it, and as trashed to anyone
   * who can. Omit it when every row is available.
   */
  availability?: {
    columns: readonly string[];
    isAvailable: (resource: any) => boolean;
  };
  /**
   * The resource-table key of a soft-delete stamp. A stamped row is
   * unavailable, `accessFilter` leaves it out, and `resolveAccess` /
   * `assertAccess` treat it as missing, so every child action that checks
   * the parent also stops at a deleted one. Restore, trash views, and purge
   * opt back in with `includeDeleted`.
   */
  deletedAtColumn?: string;
  /**
   * Lets signed-in people who can't open a resource of this type ask its
   * owner and admins for access. Off by default, so an app only starts
   * emailing owners once its access screen offers the request.
   */
  accessRequests?: boolean | ((resource: Record<string, unknown>) => boolean);
  /**
   * A context that can open the resource when the viewer's own can't, such
   * as the authority a Content space lends its members. Only a link's status
   * reads it, so such a viewer hears that a page is in the trash instead of
   * missing; `resolveAccess` and the share actions use the viewer's own
   * context, and the app applies the grant in its own access helpers.
   * `columns` are the resource-table keys `resolve` reads; they join the
   * lightweight access projection, so `resolve` gets the row already loaded.
   */
  fallbackAccessContext?: {
    columns: readonly string[];
    resolve: (
      resource: any,
      ctx: { userEmail?: string; orgId?: string },
    ) => Promise<{ userEmail?: string; orgId?: string } | null>;
  };
  agentReadable?:
    | false
    | {
        resourceKind: string;
        getContextPath: (resource: any) => string | undefined;
        getPagePath?: (resource: any) => string | undefined;
        ttlSeconds?: number;
      };
  /**
   * The MCP tool an outside agent calls to read one resource of this type.
   * The share panel's Open in Claude, Claude Code and Codex prompt names it,
   * so a type without it gets no prompt. List several when the type spans
   * kinds that read through different tools; the first is tried first.
   */
  agentRead?: {
    actions: readonly [string, ...string[]];
    /** The tool's id argument. Defaults to `id`. */
    idParam?: string;
  };
}

const REGISTRY_KEY = "__agentNativeShareableResources__";
type RegistryStore = Map<string, ShareableResourceRegistration>;
const globalRegistry: { [K in typeof REGISTRY_KEY]?: RegistryStore } =
  globalThis as any;

function isTestRuntime(): boolean {
  return (
    process.env.NODE_ENV === "test" ||
    process.env.VITEST === "true" ||
    process.env.VITEST === "1"
  );
}

function registrationCameFromTestFile(): boolean {
  const stack = new Error().stack ?? "";
  return /[./\\](?:[^/\\]+[.-])(?:test|spec)\.[cm]?[jt]sx?(?::\d+)?(?::\d+)?/.test(
    stack,
  );
}

function getRegistry(): RegistryStore {
  let r = globalRegistry[REGISTRY_KEY];
  if (!r) {
    r = new Map<string, ShareableResourceRegistration>();
    globalRegistry[REGISTRY_KEY] = r;
  }
  return r;
}

export function registerShareableResource(
  entry: ShareableResourceRegistration,
): void {
  if (!isTestRuntime() && registrationCameFromTestFile()) return;
  if (entry.deletedAtColumn && !entry.resourceTable[entry.deletedAtColumn]) {
    throw new Error(
      `Shareable resource "${entry.type}" names deletedAtColumn "${entry.deletedAtColumn}", which its resource table does not have.`,
    );
  }
  if (entry.supportsGroupShares) {
    registerDbDependency(entry.getDb, ensureWorkspaceUserGroupsTable);
  }
  getRegistry().set(entry.type, entry);
}

export function getShareableResource(
  type: string,
): ShareableResourceRegistration | undefined {
  return getRegistry().get(type);
}

export function requireShareableResource(
  type: string,
): ShareableResourceRegistration {
  const reg = getRegistry();
  const entry = reg.get(type);
  if (!entry) {
    throw new Error(
      `Unknown shareable resource type: "${type}". Did you forget registerShareableResource()?`,
    );
  }
  return entry;
}

export function listShareableResources(): ShareableResourceRegistration[] {
  return Array.from(getRegistry().values());
}
