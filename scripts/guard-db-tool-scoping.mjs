#!/usr/bin/env node

import { readFileSync, realpathSync } from "node:fs";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  ".nuxt",
  ".output",
  ".cache",
  ".turbo",
  ".netlify",
  ".vercel",
  ".wrangler",
  ".react-router",
  ".generated",
  "coverage",
]);

// Existing template tables intentionally hidden from raw DB tools because
// access is mediated through a scoped parent, custom action, public token, or
// cache pathway. Key format: "<template>:<sql_table_name>". A template can
// also list its own tables in its agent-native.json
// `doctor.dbToolScopingDenylist`, the list `agent-native doctor` reads.
const INTENTIONAL_RAW_DB_DENYLIST = {
  "content:content_database_setup_receipts":
    "actor-scoped retry receipts; access is rechecked through database setup actions",
  "content:content_database_builder_blob_cleanup":
    "private payload cleanup outbox processed by Content source actions",
  "content:content_database_builder_autosaves":
    "per-article automatic save state for a Builder source; the autosave actions check the row page's access before reading or changing it",
  "content:document_property_value_tombstones":
    "property generation bookkeeping written only by a database trigger; holds no content",
  "content:content_private_media_references":
    "page-to-image links; the private image route checks the page's access before using one",
  "content:content_analytics_chart_citations":
    "page-to-dashboard links; list-analytics-chart-citations checks each page's access and saved body before returning it",
  "content:content_page_links":
    "page-to-page links; list-backlinks checks each linking page's access before returning it",
  "content:content_page_names":
    "file names and aliases an imported page answers to; import-content checks each matching page's access before linking to it",
  "content:content_webhook_deliveries":
    "webhook delivery outbox sent by the Content webhook sweep; list-content-webhooks shows delivery status to admins",
  "content:content_column_fill_cells":
    "each row's progress in a column fill; the fill actions read and change it only through the fill, which they check belongs to the caller",
  "content:content_rule_runs":
    "each collection rule's receipts; the rule actions read them for the collection's editors, and only the rule runner changes them",
  "content:content_page_checks":
    "checks a page holds; the check actions read them for the page's commenters and change them for its editors",
  "content:content_page_check_results":
    "each check's last answers on a page; the check actions read them for the page's commenters and write them for its editors",
  "content:content_page_check_skips":
    "places a check was told to leave alone; the check actions read them for the page's commenters and change them for its editors",
  "content:content_page_check_usage":
    "how many yes/no questions a page's checks asked today; only the check actions count them, to hold the daily limit",
  "content:content_forms":
    "a Form view's settings and its link token; the form settings actions read and change them for the collection's editors, and a form link reads them only to answer the form",
  "content:content_form_submissions":
    "receipts of the answers each form submission saved; only the submission actions write and read them, and deleting the row's page deletes them",
  "content:content_form_drafts":
    "a signed-in sender's unsent answers to one form; only that sender's draft actions read or change them, and expired drafts are swept",
  "analytics:bigquery_cache": "provider cache, not a user-facing resource",
  "analytics:first_party_analytics_cache":
    "internal query cache, accessed through scoped analytics queries",
  "analytics:dashboard_views": "view telemetry, scoped by dashboard/action",
  "analytics:dashboard_name_locks":
    "internal dashboard-name serialization rows, never exposed to raw DB tools",
  "analytics:session_recording_session_associations":
    "child rows are scoped through authorized session recordings",
  "brain:brain_ingest_queue": "internal ingestion queue scoped by actions",
  "brain:brain_audience_members":
    "internal audience memberships scoped through Brain actions",
  "brain:brain_audience_dependencies":
    "internal derived-audience dependencies scoped through Brain actions",
  "brain:brain_audience_source_dependencies":
    "internal derived-audience source dependencies scoped through Brain actions",
  "brain:brain_audiences":
    "internal audience ACLs scoped through Brain actions",
  "brain:brain_capture_audiences":
    "internal capture ACL mappings scoped through Brain actions",
  "brain:brain_project_sources":
    "internal project-source mappings scoped through Brain actions",
  "brain:brain_raw_captures": "raw imported content scoped through sources",
  "brain:brain_search_artifacts":
    "internal search index scoped through Brain retrieval",
  "brain:brain_search_bursts":
    "internal search ranking data scoped through Brain retrieval",
  "brain:brain_search_corpus_stats":
    "internal search statistics scoped through Brain retrieval",
  "brain:brain_search_embeddings":
    "internal embeddings scoped through Brain retrieval",
  "brain:brain_sensitivity_events":
    "internal privacy receipts scoped through Brain actions",
  "brain:brain_sync_runs": "provider sync bookkeeping scoped by sources",
  "brain:brain_term_stats":
    "internal search term statistics scoped through Brain retrieval",
  "calendar:booking_slug_redirects": "public redirect helper, no user data",
  "clips:calendar_events": "mirrored calendar rows scoped through accounts",
  "clips:invites": "invite-token rows scoped through workspace actions",
  "clips:meeting_action_items": "child rows scoped through meetings",
  "clips:meeting_participants": "child rows scoped through meetings",
  "clips:organization_settings": "org-level settings accessed by actions",
  "clips:recording_comments": "child rows scoped through recordings",
  "clips:recording_context_items":
    "child rows scoped through recordings; every action checks access on the parent recording",
  "clips:recording_content_bindings":
    "access-granting child rows scoped through recordings; only Content's upload and lifecycle flows write them",
  "clips:recording_ctas": "child rows scoped through recordings",
  "clips:recording_events": "audit/event rows scoped through recordings",
  "clips:recording_playback_positions":
    "viewer playback state scoped through recordings",
  "clips:recording_reactions": "child rows scoped through recordings",
  "clips:recording_agent_views":
    "agent telemetry is scoped through authorized parent recordings",
  "clips:recording_agent_frames":
    "stored agent frames are scoped through authorized parent recordings",
  "clips:recording_tags": "child rows scoped through recordings",
  "clips:recording_views": "append-only child rows scoped through recordings",
  "clips:recording_viewers": "viewer link rows scoped through recordings",
  "clips:space_members": "membership join rows scoped through spaces",
  "clips:spaces": "workspace child rows scoped through workspaces",
  "clips:clips_transactional_email_configs":
    "internal transactional-email worker configuration and cursors",
  "clips:clips_transactional_email_jobs":
    "internal transactional-email queue and delivery history",
  "clips:clips_hosted_clip_allowances":
    "anti-abuse and retained-byte ledger accessed only through atomic allowance actions",
  "clips:workspace_members": "membership join rows scoped through workspaces",
  "plan:plan_comments": "child rows scoped through plans",
  "plan:plan_edition_stories": "child rows scoped through plans",
  "plan:plan_assets": "child rows scoped through plans",
  "plan:plan_events": "child rows scoped through plans",
  "plan:plan_guest_mints": "internal guest abuse-mitigation counters",
  "plan:plan_reports": "moderation reports scoped through plans/action",
  "plan:plan_sections": "child rows scoped through plans",
  "design:design_files": "child rows scoped through designs",
  "design:design_pages": "child rows scoped through designs",
  "design:design_contents": "checkpoint content rows scoped through designs",
  "design:design_version_files":
    "checkpoint manifest rows scoped through designs",
  "design:design_access_requests":
    "access-request rows scoped through the design access action",
  "design:design_template_files": "child rows scoped through design templates",
  "design:design_versions": "version rows scoped through designs",
  "design:design_visual_edit_snapshot_blob_cleanup":
    "private snapshot blob cleanup outbox processed by Design actions",
  "design:design_first_output_experiment_claims":
    "private experiment claims keyed by authenticated user; accessed only by the enrollment action",
  "design:design_review_agent_requests":
    "request rows scoped through designs and the requester; read via list-review-agent-requests",
  "design:design_screen_restore_claims":
    "one-use restore authorization scoped to a Design and accessed through Design actions",
  "design:design_motion_bridge_receipt_challenges":
    "one-use localhost bridge receipt nonces consumed only by scoped Design source actions",
  "design:design_motion_bridge_relay_chains":
    "short-lived Motion relay chains consumed only by scoped Design source actions",
  "forms:responses": "public submissions scoped through forms",
  "forms:response_deliveries":
    "internal delivery ledger scoped through form responses",
  "assets:asset_folders": "child rows scoped through libraries",
  "assets:image_assets": "child rows scoped through libraries/collections",
  "assets:image_collections": "child rows scoped through libraries",
  "assets:image_generation_presets": "child rows scoped through libraries",
  "assets:image_generation_sessions": "child rows scoped through libraries",
  "assets:image_generation_session_items":
    "child rows scoped through generation sessions/libraries",
  "mail:email_link_tracking": "tracking rows scoped through owning draft/job",
  "slides:deck_share_links": "public share-token rows scoped through decks",
  "slides:deck_events":
    "access-request audit rows written through the request-access action",
  "slides:deck_access_request_limits":
    "internal anonymous access-request throttling buckets",
  "slides:slide_comments": "child rows scoped through decks",
};

async function* walk(dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      yield* walk(full);
    } else if (entry.isFile()) {
      yield full;
    }
  }
}

function extractTableCalls(contents) {
  const out = [];
  const headerRegex =
    /^\s*export\s+const\s+([a-zA-Z_$][\w$]*)\s*=\s*(?:(?:[a-zA-Z_$][\w$]*\.)?table|[a-zA-Z_$][\w$]*Table)\s*\(\s*["']([^"']+)["']\s*,\s*\{/gm;
  let match;
  while ((match = headerRegex.exec(contents)) !== null) {
    const exportName = match[1];
    const sqlName = match[2];
    const start = headerRegex.lastIndex - 1;
    let depth = 0;
    let inStr = null;
    let bodyEnd = -1;
    for (let i = start; i < contents.length; i++) {
      const c = contents[i];
      const prev = contents[i - 1];
      if (inStr) {
        if (c === inStr && prev !== "\\") inStr = null;
        continue;
      }
      if (c === '"' || c === "'" || c === "`") {
        inStr = c;
        continue;
      }
      if (c === "{") depth++;
      else if (c === "}") {
        depth--;
        if (depth === 0) {
          bodyEnd = i;
          break;
        }
      }
    }
    if (bodyEnd === -1) continue;
    out.push({
      exportName,
      sqlName,
      body: contents.slice(start + 1, bodyEnd),
    });
  }
  return out;
}

function templateNameFromSchemaPath(repoRoot, file) {
  const rel = path.relative(repoRoot, file).replaceAll("\\", "/");
  const match = rel.match(/^templates\/([^/]+)\//);
  return match?.[1] ?? null;
}

function hasRawDbScope(tableBody) {
  return (
    /\.\.\.ownableColumns\s*\(/.test(tableBody) ||
    /\b[\w$]+\s*:\s*text\s*\(\s*["']owner_email["']/.test(tableBody) ||
    /\b[\w$]+\s*:\s*text\s*\(\s*["']org_id["']/.test(tableBody)
  );
}

async function resolveSchemaReExports(repoRoot, sourceFile) {
  const contents = readFileSync(sourceFile, "utf8");
  const re = /export\s+\*\s+from\s+["']([^"']+)["']/g;
  const out = [];
  let m;
  while ((m = re.exec(contents)) !== null) {
    const spec = m[1];
    const pkgMatch = spec.match(/^@agent-native\/([^/]+)(?:\/([^"']+))?$/);
    if (pkgMatch) {
      const pkg = pkgMatch[1];
      const sub = pkgMatch[2] ?? "schema";
      const pkgRoot = path.join(repoRoot, "packages", pkg, "src", sub);
      try {
        const stat = await readdir(pkgRoot, { withFileTypes: true });
        for (const e of stat) {
          if (e.isFile() && e.name.endsWith(".ts") && !e.name.endsWith(".d.ts"))
            out.push(path.join(pkgRoot, e.name));
        }
      } catch {
        const single = `${pkgRoot}.ts`;
        try {
          readFileSync(single);
          out.push(single);
        } catch {
          // not a file we can scan — silently skip
        }
      }
    }
  }
  return out;
}

/**
 * A template's own `doctor.dbToolScopingDenylist` (table name -> reason) from
 * its agent-native.json; empty when the file or the field is absent. Throws on
 * a malformed file or field, so a broken manifest cannot read as no entries.
 */
export function readManifestDenylist(templateDir) {
  const manifestPath = path.join(templateDir, "agent-native.json");
  let text;
  try {
    text = readFileSync(manifestPath, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") return {};
    throw error;
  }
  let manifest;
  try {
    manifest = JSON.parse(text);
  } catch (error) {
    throw new Error(`${manifestPath} is not valid JSON: ${error.message}`);
  }
  const denylist = manifest?.doctor?.dbToolScopingDenylist;
  if (denylist === undefined) return {};
  if (!denylist || typeof denylist !== "object" || Array.isArray(denylist)) {
    throw new Error(
      `${manifestPath}: doctor.dbToolScopingDenylist must be an object of table name to reason.`,
    );
  }
  for (const [table, reason] of Object.entries(denylist)) {
    if (typeof reason !== "string" || !reason.trim()) {
      throw new Error(
        `${manifestPath}: doctor.dbToolScopingDenylist["${table}"] needs a reason.`,
      );
    }
  }
  return denylist;
}

export async function checkDbToolScoping(repoRoot = REPO_ROOT) {
  const findings = [];
  const seenAllowed = new Set();
  const manifestDenylists = new Map();

  for await (const file of walk(path.join(repoRoot, "templates"))) {
    const normalized = file.replaceAll("\\", "/");
    if (
      !normalized.endsWith("/server/db/schema.ts") &&
      !normalized.endsWith("/drizzle/schema.ts")
    ) {
      continue;
    }
    const template = templateNameFromSchemaPath(repoRoot, file);
    if (!template) continue;
    if (!manifestDenylists.has(template)) {
      manifestDenylists.set(
        template,
        readManifestDenylist(path.join(repoRoot, "templates", template)),
      );
    }
    const manifestDenylist = manifestDenylists.get(template);

    const filesToScan = [
      file,
      ...(await resolveSchemaReExports(repoRoot, file)),
    ];
    for (const scanFile of filesToScan) {
      let contents;
      try {
        contents = readFileSync(scanFile, "utf8");
      } catch {
        continue;
      }
      const tables = extractTableCalls(contents);
      for (const table of tables) {
        if (hasRawDbScope(table.body)) continue;
        const key = `${template}:${table.sqlName}`;
        if (Object.hasOwn(INTENTIONAL_RAW_DB_DENYLIST, key)) {
          seenAllowed.add(key);
          continue;
        }
        // Stale manifest entries are reported by `agent-native doctor`.
        if (Object.hasOwn(manifestDenylist, table.sqlName)) continue;
        findings.push({
          file: path.relative(repoRoot, scanFile).replaceAll("\\", "/"),
          exportName: table.exportName,
          sqlName: table.sqlName,
          key,
        });
      }
    }
  }

  const staleAllowlist = Object.keys(INTENTIONAL_RAW_DB_DENYLIST).filter(
    (key) => !seenAllowed.has(key),
  );
  return { findings, staleAllowlist, deniedCount: seenAllowed.size };
}

async function main() {
  let result;
  try {
    result = await checkDbToolScoping();
  } catch (error) {
    console.error(
      `guard-db-tool-scoping: ${error.message}, so the check did not run.`,
    );
    process.exit(2);
  }
  const { findings, staleAllowlist, deniedCount } = result;
  if (findings.length > 0 || staleAllowlist.length > 0) {
    if (findings.length > 0) {
      console.error("Template tables without raw-DB scope or denylist entry:");
      for (const f of findings) {
        console.error(`  - ${f.file}: ${f.exportName} -> ${f.sqlName}`);
        console.error(
          `    Add owner_email/org_id, or denylist ${f.key} (here or in the template's agent-native.json doctor.dbToolScopingDenylist)`,
        );
      }
    }
    if (staleAllowlist.length > 0) {
      console.error("Stale raw-DB denylist entries:");
      for (const key of staleAllowlist) {
        console.error(`  - ${key}`);
      }
    }
    process.exit(1);
  }

  console.log(
    `guard-db-tool-scoping: clean (${deniedCount} intentionally denied template table(s))`,
  );
}

// Node loads a symlinked entry by its real path, so compare real paths.
if (
  process.argv[1] &&
  realpathSync(fileURLToPath(import.meta.url)) ===
    realpathSync(path.resolve(process.argv[1]))
) {
  await main();
}
