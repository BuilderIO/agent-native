import { ActionContractError } from "@agent-native/core";
import { defineAction } from "@agent-native/core/action";
import { isBlockedExtensionUrlWithDns } from "@agent-native/core/extensions/url-safety";
import { deleteAppSecret, writeAppSecret } from "@agent-native/core/secrets";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  CONTENT_WEBHOOK_SECRET_PREFIX,
  generateContentWebhookSecret,
} from "../server/lib/content-webhook-signature.js";
import { firstRow } from "../server/lib/first-row.js";
import { lockContentDatabaseMutation } from "./_content-database-mutation-lock.js";
import {
  CONTENT_WEBHOOK_COLLECTION_EVENT_TYPES,
  CONTENT_WEBHOOK_EVENT_TYPES,
  contentWebhookOutputSchema,
  resolveContentWebhookScope,
  serializeContentWebhook,
  type ContentWebhookScope,
} from "./_content-webhooks.js";
import { nanoid } from "./_property-utils.js";
import { lockDocumentRows } from "./_row-lock-order.js";

const MAX_WEBHOOKS_PER_SCOPE = 10;

async function assertPropertiesInScope(
  scope: ContentWebhookScope,
  propertyIds: string[],
) {
  if (!propertyIds.length) return;
  const db = getDb();
  const databaseIds =
    scope.scopeType === "database"
      ? [scope.scopeId]
      : (
          await db
            .select({ databaseId: schema.contentDatabaseItems.databaseId })
            .from(schema.contentDatabaseItems)
            .where(eq(schema.contentDatabaseItems.documentId, scope.scopeId))
        ).map((membership) => membership.databaseId);
  const found = databaseIds.length
    ? await db
        .select({ id: schema.documentPropertyDefinitions.id })
        .from(schema.documentPropertyDefinitions)
        .where(
          and(
            inArray(schema.documentPropertyDefinitions.id, propertyIds),
            inArray(schema.documentPropertyDefinitions.databaseId, databaseIds),
          ),
        )
    : [];
  const known = new Set(found.map((row) => row.id));
  const missing = propertyIds.filter((id) => !known.has(id));
  if (missing.length) {
    throw new ActionContractError(
      `These properties don't belong to the watched ${scope.scopeType === "database" ? "collection" : "page"}: ${missing.join(", ")}`,
      {
        errorCode: "WEBHOOK_PROPERTY_NOT_FOUND",
        details: { propertyIds: missing },
        statusCode: 400,
      },
    );
  }
}

export default defineAction({
  requiresSignedInBrowser: true,
  description:
    "Register a webhook: Content sends a signed POST to a public HTTPS URL when a row is added to a collection, when a connected source's sync changes its rows, when a property changes on a collection's rows or on one page, or when a comment there is created or resolved. Returns the signing secret once; store it, because list-content-webhooks never shows it again. Deliveries follow Standard Webhooks (webhook-id, webhook-timestamp, webhook-signature headers), are retried for about a day, and repeat the same event id on every retry. Requires admin access to the collection or page, and a person's approval of each registration. Only edits to a value send property.changed; deleting properties, rows or pages, and type changes that clear values, send no events.",
  mcpTool: true,
  // It adds a webhook and overwrites nothing, but every later change on the
  // collection or page is sent to the URL it names.
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: true,
  },
  // A registration keeps sending page values and comments to an outside URL,
  // so a person approves each one: text on a page can't talk an agent into
  // opening that channel on its own, and no approval carries over to the next.
  needsApproval: true,
  allowPersistentApproval: false,
  schema: z.object({
    url: z
      .string()
      .url()
      .describe(
        "Public HTTPS URL that receives the events; a host that is or resolves to a private, internal, or Tailnet (100.64.0.0/10) address is refused, and so is a URL with a username or password in it",
      ),
    databaseId: z
      .string()
      .optional()
      .describe(
        "Collection ID: watch every row of this collection. Pass this or documentId.",
      ),
    documentId: z
      .string()
      .optional()
      .describe("Page ID: watch one page. Pass this or databaseId."),
    events: z
      .array(z.enum(CONTENT_WEBHOOK_EVENT_TYPES))
      .min(1)
      .describe(
        "Events to send: row.created (a new row in the collection, once per row, with its title, the values it was saved with and how it was added: app, agent, slack, form, duplicate, sync or automation; a source's first import sends source.synced instead), source.synced (a GitHub folder, GitHub pull request or Builder sync run that added, changed, renamed or removed rows, with its counts), property.changed (old and new value of one property when a value is edited; a new row's values come in its row.created instead), comment.created (a comment added in Content; comments brought in by Notion comment sync send none yet), comment.resolved (reopening a thread sends none). row.created and source.synced need databaseId.",
      ),
    propertyIds: z
      .array(z.string())
      .min(1)
      .optional()
      .describe(
        "Send property.changed only for these property IDs, and carry only their values in row.created; omit for every property. An empty list is refused.",
      ),
    description: z
      .string()
      .max(200)
      .optional()
      .describe("What the receiver does, shown when listing webhooks"),
  }),
  outputSchema: z.object({
    webhook: contentWebhookOutputSchema,
    secret: z.string(),
    signing: z.object({
      scheme: z.string(),
      headers: z.array(z.string()),
      verify: z.string(),
    }),
  }),
  run: async (args) => {
    const userEmail = getRequestUserEmail()?.trim().toLowerCase();
    // guard:allow-bare-error — invariant: actions run for a signed-in caller
    if (!userEmail) throw new Error("no authenticated user");
    const url = new URL(args.url);
    // The same check as each send: a name that resolves to a private or
    // Tailnet (100.64.0.0/10) address is refused, not just a literal one.
    if (
      url.protocol !== "https:" ||
      (await isBlockedExtensionUrlWithDns(args.url))
    ) {
      throw new ActionContractError(
        "Webhook URLs must be public HTTPS addresses.",
        { errorCode: "WEBHOOK_URL_NOT_ALLOWED", statusCode: 400 },
      );
    }
    // fetch refuses a URL with credentials in it, so every send would fail;
    // and listing shows the URL, password and all, to the collection's admins.
    if (url.username || url.password) {
      throw new ActionContractError(
        "Webhook URLs can't contain a username or password. Check the signature on each request instead.",
        { errorCode: "WEBHOOK_URL_NOT_ALLOWED", statusCode: 400 },
      );
    }
    const scope = await resolveContentWebhookScope(args);
    const collectionEvents = args.events.filter((event) =>
      (CONTENT_WEBHOOK_COLLECTION_EVENT_TYPES as readonly string[]).includes(
        event,
      ),
    );
    if (scope.scopeType === "document" && collectionEvents.length) {
      throw new ActionContractError(
        `${collectionEvents.join(" and ")} ${collectionEvents.length > 1 ? "are" : "is"} about a whole collection, so it needs databaseId, not documentId.`,
        {
          errorCode: "WEBHOOK_EVENT_NEEDS_COLLECTION",
          details: { events: collectionEvents },
          statusCode: 400,
        },
      );
    }
    const propertyIds = args.propertyIds
      ? [...new Set(args.propertyIds)]
      : null;
    if (propertyIds) await assertPropertiesInScope(scope, propertyIds);

    const id = `wh_${nanoid(16)}`;
    const secret = generateContentWebhookSecret();
    const secretRef = scope.orgId
      ? {
          key: `content-webhook:${id}`,
          scope: "org" as const,
          scopeId: scope.orgId,
        }
      : {
          key: `content-webhook:${id}`,
          scope: "user" as const,
          scopeId: scope.ownerEmail.toLowerCase(),
        };
    await writeAppSecret({
      ...secretRef,
      value: secret,
      description: "Content webhook signing secret",
    });
    const now = new Date().toISOString();
    const row = {
      id,
      ownerEmail: scope.ownerEmail,
      orgId: scope.orgId,
      scopeType: scope.scopeType,
      scopeId: scope.scopeId,
      url: args.url,
      eventsJson: JSON.stringify([...new Set(args.events)]),
      propertyIdsJson: propertyIds ? JSON.stringify(propertyIds) : null,
      description: args.description?.trim() || null,
      secretScope: secretRef.scope,
      secretScopeId: secretRef.scopeId,
      secretKey: secretRef.key,
      createdBy: userEmail,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await getDb().transaction(async (tx) => {
        // One lock per collection or page, so two registrations can't both
        // count room for one more.
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtextextended(${`content-webhook-scope:${scope.scopeType}:${scope.scopeId}`}, 0::bigint))`,
        );
        // A move to another workspace locks the collection or page and refuses
        // one with webhooks, so hold the same lock and check it's still where
        // its access was checked and the webhook's secret was stored. A move
        // between two of one owner's workspaces keeps the owner and
        // organization but resets sharing, so the workspace is checked too.
        const locking = tx as unknown as ReturnType<typeof getDb>;
        let owner:
          | { ownerEmail: string; orgId: string | null; spaceId: string | null }
          | undefined;
        if (scope.scopeType === "database") {
          await lockContentDatabaseMutation(locking, scope.scopeId);
          owner = firstRow(
            await tx
              .select({
                ownerEmail: schema.contentDatabases.ownerEmail,
                orgId: schema.contentDatabases.orgId,
                spaceId: schema.contentDatabases.spaceId,
              })
              .from(schema.contentDatabases)
              .where(eq(schema.contentDatabases.id, scope.scopeId)),
          );
        } else {
          await lockDocumentRows(locking, [scope.scopeId]);
          owner = firstRow(
            // guard:allow-unscoped — reads the owner of the page whose admin access resolveContentWebhookScope just checked.
            await tx
              .select({
                ownerEmail: schema.documents.ownerEmail,
                orgId: schema.documents.orgId,
                spaceId: schema.documents.spaceId,
              })
              .from(schema.documents)
              .where(eq(schema.documents.id, scope.scopeId)),
          );
        }
        if (
          !owner ||
          owner.ownerEmail !== scope.ownerEmail ||
          (owner.orgId ?? null) !== scope.orgId ||
          (owner.spaceId ?? null) !== scope.spaceId
        ) {
          throw new ActionContractError(
            `The ${scope.scopeType === "database" ? "collection" : "page"} moved to another workspace while the webhook was being added. Add it again.`,
            { errorCode: "WEBHOOK_SCOPE_MOVED", statusCode: 409 },
          );
        }
        const existing = await tx
          .select({ id: schema.contentWebhooks.id })
          .from(schema.contentWebhooks)
          .where(
            and(
              eq(schema.contentWebhooks.scopeType, scope.scopeType),
              eq(schema.contentWebhooks.scopeId, scope.scopeId),
            ),
          );
        if (existing.length >= MAX_WEBHOOKS_PER_SCOPE) {
          throw new ActionContractError(
            `A ${scope.scopeType === "database" ? "collection" : "page"} can have at most ${MAX_WEBHOOKS_PER_SCOPE} webhooks; remove one first.`,
            { errorCode: "WEBHOOK_LIMIT", statusCode: 409 },
          );
        }
        await tx.insert(schema.contentWebhooks).values(row);
      });
    } catch (error) {
      await deleteAppSecret(secretRef).catch(() => undefined);
      throw error;
    }
    return {
      webhook: serializeContentWebhook(row),
      secret,
      signing: {
        scheme: "Standard Webhooks (https://www.standardwebhooks.com)",
        headers: ["webhook-id", "webhook-timestamp", "webhook-signature"],
        verify: `webhook-signature is "v1," + base64(HMAC-SHA256(key, "{webhook-id}.{webhook-timestamp}.{raw body}")), where key is the base64-decoded secret after "${CONTENT_WEBHOOK_SECRET_PREFIX}". Reject timestamps more than 5 minutes off.`,
      },
    };
  },
});
