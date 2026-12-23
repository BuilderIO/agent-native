import { defineAction, embedApp } from "@agent-native/core";
import { fail } from "@agent-native/core/action";
import type { ActionRunContext } from "@agent-native/core/action";
import {
  getRequestUserEmail,
  getRequestOrgId,
  buildDeepLink,
} from "@agent-native/core/server";
import { track } from "@agent-native/core/tracking";
import { normalizeDashboardConfig } from "@agent-native/toolkit/dashboard/dashboard-config-normalization";
import {
  duplicatePanelIds,
  panelLabel,
  stableStringify,
  unknownPanelConfigKeys,
} from "@agent-native/toolkit/dashboard/panel-render-contract";
import {
  MAX_PANEL_HEIGHT,
  MIN_PANEL_HEIGHT,
  PANEL_HEIGHT_UNIT_PX,
} from "@agent-native/toolkit/dashboard/sql-dashboard-types";
import { z } from "zod";

import {
  FILTER_TYPES,
  filterPresetIssues,
  MAX_FILTER_OPTIONS,
  MULTI_SELECT_EMPTY,
  normalizeMultiSelectValue,
} from "../app/pages/adhoc/sql-dashboard/filter-vars";
import {
  interpolate,
  interpolateDashboardPanelSql,
} from "../app/pages/adhoc/sql-dashboard/interpolate";
import { dryRunQuery } from "../server/lib/bigquery";
import {
  dashboardNoopReceipt,
  dashboardWriteReceipt,
  requireEditableDashboard,
} from "../server/lib/dashboard-agent-write";
import { queueDashboardCollabSync } from "../server/lib/dashboard-collab-sync";
import { serializeProgramDescriptorInput } from "../server/lib/dashboard-panel-query";
import {
  annotateSummary,
  isAgentCaller,
  resolveVerificationVars,
  verdictFields,
  verifyPanelWrite,
  type PanelVerification,
  type PanelWriteVerdict,
  withOutsideAgentVerificationBudget,
} from "../server/lib/dashboard-panel-verification";
import { validateFirstPartyDashboardTimeScope } from "../server/lib/dashboard-time-scope";
import {
  getDashboard,
  isDashboardIdTaken,
  requireDashboardAccess,
  upsertDashboardOutcome,
  upsertDashboardWithRetryOutcome,
  DashboardConflictError,
  type DashboardUpsertOutcome,
} from "../server/lib/dashboards-store";
import { parseDemoDescriptor } from "../server/lib/demo-source";
import { FirstPartyAnalyticsUnsupportedSqlError } from "../server/lib/first-party-analytics-backend.js";
import { validateFirstPartyAnalyticsSqlForScope } from "../server/lib/first-party-analytics.js";
import {
  expectedUpdatedAtDescription,
  guardWrite,
  idempotencyKeyArg,
  type WriteReplay,
} from "../server/lib/guarded-writes";
import { builtinDashboardIdFor } from "../shared/builtin-dashboard-ids.js";
import { DASHBOARD_SQL_VALIDATION_TIMEOUT_MS } from "../shared/dashboard-report-timeouts.js";
import { dashboardAnnotationsIssue } from "../shared/key-dates";
import {
  isTrafficFilterValue,
  TRAFFIC_FILTER_ID,
  withNewDashboardTrafficFilter,
} from "../shared/traffic-environment";
import {
  applyPanelOrder,
  compactDashboardResult,
  type PanelOrderResult,
} from "./dashboard-panel-order";

function printable(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value) ?? "";
}

type JsonOp = {
  op: "set" | "replace" | "remove" | "move" | "move-before" | "insert";
  path?: string;
  from?: string;
  value?: unknown;
};

const jsonOpSchema = z.object({
  op: z.enum(["set", "replace", "remove", "move", "move-before", "insert"]),
  path: z.string().optional(),
  from: z.string().optional(),
  value: z.unknown().optional(),
});

function parseJsonArrayString(value: string, fieldName: string): unknown[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch (err: any) {
    throw new Error(`${fieldName} must be a JSON array: ${err.message}`);
  }
  if (!Array.isArray(parsed)) {
    throw new Error(`${fieldName} must be a JSON array`);
  }
  return parsed;
}

const jsonOpsInputSchema = z
  .union([
    z.array(jsonOpSchema),
    z.string().transform((value) => parseJsonArrayString(value, "ops")),
  ])
  .optional();

const panelOrderInputSchema = z
  .union([
    z.array(z.string()),
    z
      .string()
      .transform((value) =>
        parseJsonArrayString(value, "panelOrder").map((item) => String(item)),
      ),
  ])
  .optional();

const configInputSchema = z
  .union([
    z.record(z.string(), z.unknown()),
    z.string().transform((value) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(value);
      } catch (err: any) {
        throw new Error(`config must be a JSON object: ${err.message}`);
      }
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("config must be a JSON object");
      }
      return parsed as Record<string, unknown>;
    }),
  ])
  .optional();

function parsePointer(pointer: string): string[] {
  if (pointer === "" || pointer === "/") return [];
  if (!pointer.startsWith("/")) {
    throw new Error(`JSON path must start with '/' (got: ${pointer})`);
  }
  return pointer
    .slice(1)
    .split("/")
    .map((s) => s.replace(/~1/g, "/").replace(/~0/g, "~"));
}

function resolveParent(
  root: unknown,
  segments: string[],
): [any, string | number] {
  if (segments.length === 0) throw new Error("Root path is not supported");
  let node: any = root;
  for (let i = 0; i < segments.length - 1; i++) {
    const seg = segments[i];
    if (Array.isArray(node)) {
      const idx = parseInt(seg, 10);
      if (isNaN(idx) || idx < 0 || idx >= node.length) {
        throw new Error(
          `Path segment "${seg}" out of bounds for array of length ${node.length}`,
        );
      }
      node = node[idx];
    } else if (node && typeof node === "object") {
      if (!(seg in node)) throw new Error(`Path segment "${seg}" not found`);
      node = node[seg];
    } else {
      throw new Error(`Cannot descend into ${typeof node} at "${seg}"`);
    }
  }
  const last = segments[segments.length - 1];
  if (Array.isArray(node)) {
    const idx = last === "-" ? node.length : parseInt(last, 10);
    if (isNaN(idx)) throw new Error(`Expected numeric index, got "${last}"`);
    return [node, idx];
  }
  return [node, last];
}

function checkArrayIndex(
  parent: unknown[],
  key: number,
  path: string,
  mode: "access" | "insert",
): void {
  const max = mode === "insert" ? parent.length : parent.length - 1;
  if (!Number.isInteger(key) || key < 0 || key > max) {
    throw new Error(
      `Index ${key} out of bounds for array of length ${parent.length} at ${path}`,
    );
  }
}

function applyJsonOp(root: any, op: JsonOp): string {
  switch (op.op) {
    case "set":
    case "replace": {
      if (op.path === undefined) throw new Error(`${op.op} requires 'path'`);
      const [parent, key] = resolveParent(root, parsePointer(op.path));
      if (Array.isArray(parent))
        checkArrayIndex(parent, key as number, op.path, "access");
      parent[key as any] = op.value;
      return `${op.op} ${op.path}`;
    }
    case "remove": {
      if (op.path === undefined) throw new Error("remove requires 'path'");
      const [parent, key] = resolveParent(root, parsePointer(op.path));
      if (Array.isArray(parent)) {
        checkArrayIndex(parent, key as number, op.path, "access");
        parent.splice(key as number, 1);
      } else {
        delete parent[key as string];
      }
      return `remove ${op.path}`;
    }
    case "insert": {
      if (op.path === undefined) throw new Error("insert requires 'path'");
      const [parent, key] = resolveParent(root, parsePointer(op.path));
      if (!Array.isArray(parent))
        throw new Error("insert target must be array");
      checkArrayIndex(parent, key as number, op.path, "insert");
      parent.splice(key as number, 0, op.value);
      return `insert at ${op.path}`;
    }
    case "move":
    case "move-before": {
      if (!op.from || op.path === undefined) {
        throw new Error(`${op.op} requires 'from' and 'path'`);
      }
      const [fromParent, fromKey] = resolveParent(root, parsePointer(op.from));
      let value: unknown;
      if (Array.isArray(fromParent)) {
        checkArrayIndex(fromParent, fromKey as number, op.from, "access");
        value = fromParent[fromKey as number];
        fromParent.splice(fromKey as number, 1);
      } else {
        value = fromParent[fromKey as string];
        delete fromParent[fromKey as string];
      }
      const [toParent, toKey] = resolveParent(root, parsePointer(op.path));
      if (Array.isArray(toParent)) {
        checkArrayIndex(toParent, toKey as number, op.path, "insert");
        toParent.splice(toKey as number, 0, value);
      } else {
        toParent[toKey as string] = value;
      }
      return `${op.op} ${op.from} → ${op.path}`;
    }
    default:
      throw new Error(`Unknown JSON op: ${(op as any).op}`);
  }
}

export interface DashboardConfigIssue {
  rule: string;
  message: string;
}

export interface ValidateDashboardConfigOptions {
  /**
   * The config as stored before this edit. Only panels inserted or changed
   * against it are validated, so a legacy panel never blocks an unrelated edit.
   */
  baseline?: Record<string, unknown> | null;
}

function collectDashboardConfigIssues(
  config: Record<string, unknown>,
  options: ValidateDashboardConfigOptions,
): DashboardConfigIssue[] {
  const dashboardIssue = (message: string): DashboardConfigIssue[] => [
    { rule: "dashboard_config", message },
  ];
  if (!config || typeof config !== "object") {
    return dashboardIssue("config must be an object");
  }
  const normalized = normalizeDashboardConfig(config);
  if (normalized !== config) config.panels = normalized.panels;
  if (typeof config.name !== "string" || config.name.trim().length === 0) {
    return dashboardIssue(
      "config.name is required (non-empty string) — without it the dashboard renders as a blank row in the sidebar",
    );
  }
  if (config.parentId !== undefined && config.parentId !== null) {
    if (
      typeof config.parentId !== "string" ||
      config.parentId.trim().length === 0
    ) {
      return dashboardIssue(
        "config.parentId must be a non-empty dashboard id (or omitted) — it nests this dashboard under that parent in the sidebar",
      );
    }
  }
  const annotationsIssue = dashboardAnnotationsIssue(config.annotations);
  if (annotationsIssue) return dashboardIssue(annotationsIssue);
  const filters = config.filters;
  if (filters !== undefined && !Array.isArray(filters)) {
    return dashboardIssue("config.filters must be an array");
  }
  if (Array.isArray(filters)) {
    const seen = new Set<string>();
    const deduped: unknown[] = [];
    for (let i = 0; i < filters.length; i++) {
      const f = filters[i] as Record<string, unknown> | null;
      if (!f || typeof f !== "object") {
        return dashboardIssue(`config.filters[${i}] must be an object`);
      }
      const id = typeof f.id === "string" ? f.id.trim() : "";
      if (!id) return dashboardIssue(`config.filters[${i}].id is required`);
      // isDashboardFilter rejects a non-string label or an unknown type, so a save that passes here would drop the whole filter set on read.
      if (typeof f.label !== "string") {
        return dashboardIssue(`config.filters[${i}].label must be a string`);
      }
      if (!(FILTER_TYPES as readonly unknown[]).includes(f.type)) {
        return dashboardIssue(
          `config.filters[${i}].type must be one of ${FILTER_TYPES.join(", ")}`,
        );
      }
      // The read path (isDashboardFilter) rejects more than 100 options, so a save that passes here would make the dashboard unreadable.
      if (Array.isArray(f.options) && f.options.length > MAX_FILTER_OPTIONS) {
        return dashboardIssue(
          `config.filters[${i}].options can have at most ${MAX_FILTER_OPTIONS} entries`,
        );
      }
      // isDashboardFilter rejects these shapes for every filter type, so a save that passes here would drop the whole filter set on read.
      if (f.options !== undefined && !Array.isArray(f.options)) {
        return dashboardIssue(`config.filters[${i}].options must be an array`);
      }
      const options: unknown[] = Array.isArray(f.options) ? f.options : [];
      for (let j = 0; j < options.length; j++) {
        const option = options[j] as {
          value?: unknown;
          label?: unknown;
        } | null;
        if (
          !option ||
          typeof option !== "object" ||
          typeof option.value !== "string" ||
          typeof option.label !== "string"
        ) {
          return dashboardIssue(
            `config.filters[${i}].options[${j}] must be an object with string value and label`,
          );
        }
        // The selection is comma-joined in the URL, so a multi-select value cannot be empty or contain ",". MULTI_SELECT_EMPTY is reserved for the cleared state.
        if (
          f.type === "multi-select" &&
          (option.value === "" ||
            option.value.includes(",") ||
            option.value === MULTI_SELECT_EMPTY)
        ) {
          return dashboardIssue(
            `config.filters[${i}].options[${j}].value must be non-empty, cannot contain ",", and cannot be "${MULTI_SELECT_EMPTY}" in a multi-select filter`,
          );
        }
      }
      if (f.default !== undefined && typeof f.default !== "string") {
        return dashboardIssue(`config.filters[${i}].default must be a string`);
      }
      // A traffic default the filter doesn't offer can't be read: the page would
      // show all traffic, and reports and save checks would fail on it.
      if (
        id === TRAFFIC_FILTER_ID &&
        typeof f.default === "string" &&
        !isTrafficFilterValue(f.default)
      ) {
        return dashboardIssue(
          `config.filters[${i}].default must be all, production or beta on the traffic filter`,
        );
      }
      if (f.type === "multi-select") {
        if (typeof f.default === "string" && f.default !== "") {
          const named = normalizeMultiSelectValue(f.default);
          // A default that normalizes to nothing would show All while the query still gets a non-empty value.
          if (named === "") {
            return dashboardIssue(
              `config.filters[${i}].default must name at least one option value in a multi-select filter`,
            );
          }
          // Each default token must be a configured option: a token with no checkbox would be applied to SQL unseen.
          const values = new Set(
            options.map((option) => (option as { value: string }).value),
          );
          const unknown = named.split(",").find((token) => !values.has(token));
          if (unknown !== undefined) {
            return dashboardIssue(
              `config.filters[${i}].default names "${unknown}", which is not one of its options`,
            );
          }
        }
      }
      // isDashboardFilter rejects a non-boolean customRange, so a save that passes here would drop the whole filter set on read.
      if (
        f.customRange !== undefined &&
        (typeof f.customRange !== "boolean" || f.type !== "select")
      ) {
        return dashboardIssue(
          `config.filters[${i}].customRange must be a boolean, and only select filters take it`,
        );
      }
      if (f.presets !== undefined) {
        // isDashboardFilter rejects a malformed preset, so a save that passes here would drop the whole filter set on read.
        if (f.type !== "multi-select" || !Array.isArray(f.presets)) {
          return dashboardIssue(
            `config.filters[${i}].presets must be an array, and only multi-select filters take presets`,
          );
        }
        const optionValues = new Set(
          options.map((option) => (option as { value: string }).value),
        );
        const issues = filterPresetIssues(f.presets, optionValues);
        const j = issues.findIndex((issue) => issue !== null);
        if (j !== -1) {
          return dashboardIssue(
            `config.filters[${i}].presets[${j}] ${issues[j]}`,
          );
        }
      }
      if (seen.has(id)) continue;
      seen.add(id);
      deduped.push(f);
    }
    if (deduped.length !== filters.length) {
      (config as Record<string, unknown>).filters = deduped;
    }
  }
  const panels = config.panels;
  if (!Array.isArray(panels)) {
    return dashboardIssue(
      "config.panels must be an array (use [] for an empty dashboard)",
    );
  }
  // A baseline that is the config itself would mark every panel unchanged.
  const baseline =
    options.baseline && options.baseline !== config
      ? normalizeDashboardConfig(options.baseline)
      : null;
  const previousPanels = Array.isArray(baseline?.panels) ? baseline.panels : [];
  if (
    duplicatePanelIds(panels).size ||
    duplicatePanelIds(previousPanels).size
  ) {
    return dashboardIssue(
      "Cannot save a dashboard with duplicate panel ids. Every panel needs a unique id.",
    );
  }
  const baselinePanels = new Map<string, Record<string, unknown>>();
  for (const panel of previousPanels) {
    if (panel && typeof panel.id === "string") {
      baselinePanels.set(panel.id, panel);
    }
  }
  const issues: DashboardConfigIssue[] = [];
  const validSources = new Set([
    "bigquery",
    "ga4",
    "amplitude",
    "first-party",
    "demo",
    "prometheus",
    "program",
    "postgres",
  ]);
  const isValidColumnCount = (v: unknown): v is number =>
    typeof v === "number" &&
    Number.isFinite(v) &&
    v >= 1 &&
    v <= 6 &&
    Math.floor(v) === v;
  for (let i = 0; i < panels.length; i++) {
    const p = panels[i] as Record<string, unknown> | null;
    if (!p || typeof p !== "object") {
      issues.push({
        rule: "panel_not_object",
        message: `panel[${i}] must be an object`,
      });
      continue;
    }
    const previous =
      typeof p.id === "string" ? baselinePanels.get(p.id) : undefined;
    if (previous && stableStringify(previous) === stableStringify(p)) continue;
    const label = panelLabel(p, i);
    const issue = (rule: string, message: string) =>
      issues.push({ rule: `panel_${rule}`, message: `${label} ${message}` });
    for (const configIssue of unknownPanelConfigKeys(p, previous)) {
      if (
        configIssue.kind === "invalid-value" &&
        configIssue.key === "columns"
      ) {
        issues.push({ rule: "panel_columns", message: configIssue.message });
      }
    }
    const isSection = p.chartType === "section";
    const isExtension = p.chartType === "extension";
    const required =
      isSection || isExtension
        ? (["id", "title", "chartType", "width"] as const)
        : (["id", "title", "sql", "source", "chartType", "width"] as const);
    for (const field of required) {
      const v = p[field];
      if (field === "width") {
        if (!isValidColumnCount(v)) {
          issue(
            "width",
            `width is ${v === undefined ? "missing" : JSON.stringify(v)}; set width to an integer 1-6 (updatePanel patch {"width":1}).`,
          );
        }
        continue;
      }
      if (typeof v !== "string" || v.trim().length === 0) {
        issue(
          field,
          `${field} is ${v === undefined ? "missing" : JSON.stringify(v)}; set ${field} to a non-empty string.`,
        );
      }
    }
    if (isSection && p.height !== undefined) {
      issue(
        "height",
        `height is ${JSON.stringify(p.height)}; section panels do not support height; remove height.`,
      );
    } else if (
      p.height !== undefined &&
      (typeof p.height !== "number" ||
        !Number.isFinite(p.height) ||
        p.height < MIN_PANEL_HEIGHT ||
        p.height > MAX_PANEL_HEIGHT ||
        Math.floor(p.height) !== p.height)
    ) {
      issue(
        "height",
        `height is ${JSON.stringify(p.height)}; set height to an integer ${MIN_PANEL_HEIGHT}-${MAX_PANEL_HEIGHT} (each unit is ${PANEL_HEIGHT_UNIT_PX}px).`,
      );
    }
    if (
      !isSection &&
      !isExtension &&
      typeof p.source === "string" &&
      p.source.trim() &&
      !validSources.has(p.source)
    ) {
      issue(
        "source",
        `source must be 'bigquery', 'ga4', 'amplitude', 'first-party', 'demo', 'prometheus', 'program', or 'postgres' (got '${printable(p.source)}'). source selects the backend — put the PromQL/SQL/table name or program descriptor in sql, not here.`,
      );
    }
    if (p.source === "program") {
      try {
        serializeProgramDescriptorInput(p.sql);
      } catch (e: any) {
        issue(
          "program_descriptor",
          `program descriptor is invalid: ${e instanceof Error ? e.message : printable(e)}`,
        );
      }
    }
    if (isExtension) {
      const cfg = p.config as Record<string, unknown> | undefined;
      const extensionId =
        cfg && typeof cfg.extensionId === "string"
          ? cfg.extensionId.trim()
          : "";
      const extensionSlotId =
        cfg && typeof cfg.extensionSlotId === "string"
          ? cfg.extensionSlotId.trim()
          : "";
      if (!extensionId && !extensionSlotId) {
        issue(
          "extension_target",
          "config.extensionId or config.extensionSlotId is required for extension panels",
        );
      }
    }
    if (
      isSection &&
      p.columns !== undefined &&
      !isValidColumnCount(p.columns)
    ) {
      issue(
        "section_columns",
        `columns is ${JSON.stringify(p.columns)}; set columns to an integer 1-6 (only valid on section panels).`,
      );
    }
  }
  if (config.columns !== undefined && !isValidColumnCount(config.columns)) {
    issues.push({
      rule: "dashboard_config",
      message: "config.columns must be an integer between 1 and 6",
    });
  }
  return issues;
}

export function validateDashboardConfig(
  config: Record<string, unknown>,
  options: ValidateDashboardConfigOptions = {},
): string | null {
  const issues = collectDashboardConfigIssues(config, options);
  return issues.length > 0
    ? issues.map((issue) => issue.message).join("\n")
    : null;
}

export function assertValidDashboardConfig(
  config: Record<string, unknown>,
  options: ValidateDashboardConfigOptions = {},
): void {
  const issues = collectDashboardConfigIssues(config, options);
  if (issues.length === 0) return;
  fail(issues.map((issue) => issue.message).join("\n"), {
    errorCode: issues.some((issue) => issue.rule.startsWith("panel_"))
      ? "dashboard_invalid_panel"
      : "dashboard_invalid_config",
    details: { issues },
  });
}

const MAX_CONCURRENT_SQL_VALIDATIONS = 8;

function firstPartyScope() {
  const { email, orgId } = resolveScope();
  return { userEmail: email, orgId };
}

export interface ValidatePanelSqlOptions {
  signal?: AbortSignal;
}

function isDashboardRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function panelSqlValidationInput(
  panel: Record<string, unknown>,
): Record<string, unknown> {
  const config = isDashboardRecord(panel.config) ? panel.config : {};
  return {
    sql: panel.sql,
    source: panel.source,
    chartType: panel.chartType,
    timeScope: config.timeScope,
  };
}

export function changedPanelIdsForSqlValidation(
  config: Record<string, unknown>,
  baseline: Record<string, unknown> | null,
): ReadonlySet<string> | undefined {
  if (!baseline) return undefined;
  if (
    stableStringify(config.filters) !== stableStringify(baseline.filters) ||
    stableStringify(config.variables) !== stableStringify(baseline.variables)
  ) {
    return undefined;
  }

  const previousPanels = Array.isArray(baseline.panels)
    ? baseline.panels.filter(isDashboardRecord)
    : [];
  const nextPanels = Array.isArray(config.panels)
    ? config.panels.filter(isDashboardRecord)
    : [];
  const previousById = new Map<string, Record<string, unknown>>();
  for (const panel of previousPanels) {
    if (typeof panel.id === "string") {
      previousById.set(panel.id, panel);
    }
  }
  const changedPanelIds = new Set<string>();
  for (const panel of nextPanels) {
    if (typeof panel.id !== "string") return undefined;
    const previous = previousById.get(panel.id);
    if (
      !previous ||
      stableStringify(panelSqlValidationInput(panel)) !==
        stableStringify(panelSqlValidationInput(previous))
    ) {
      changedPanelIds.add(panel.id);
    }
  }
  return changedPanelIds;
}

function panelTimeScopeValidationInput(
  panel: Record<string, unknown>,
): Record<string, unknown> {
  const config = isDashboardRecord(panel.config) ? panel.config : {};
  return {
    ...panelSqlValidationInput(panel),
    title: panel.title,
    description: config.description,
  };
}

export function changedPanelIdsForTimeScopeValidation(
  config: Record<string, unknown>,
  baseline: Record<string, unknown> | null,
): ReadonlySet<string> | undefined {
  if (!baseline) return undefined;
  if (
    stableStringify(config.filters) !== stableStringify(baseline.filters) ||
    stableStringify(config.variables) !== stableStringify(baseline.variables)
  ) {
    return undefined;
  }

  const previousPanels = Array.isArray(baseline.panels)
    ? baseline.panels.filter(isDashboardRecord)
    : [];
  const nextPanels = Array.isArray(config.panels)
    ? config.panels.filter(isDashboardRecord)
    : [];
  const previousById = new Map<string, Record<string, unknown>>();
  for (const panel of previousPanels) {
    if (typeof panel.id === "string") {
      previousById.set(panel.id, panel);
    }
  }

  const changedPanelIds = new Set<string>();
  for (const panel of nextPanels) {
    if (typeof panel.id !== "string") return undefined;
    const previous = previousById.get(panel.id);
    if (
      !previous ||
      stableStringify(panelTimeScopeValidationInput(panel)) !==
        stableStringify(panelTimeScopeValidationInput(previous))
    ) {
      changedPanelIds.add(panel.id);
    }
  }
  return changedPanelIds;
}

export function validateChangedPanelTimeScopes(
  config: Record<string, unknown>,
  baseline: Record<string, unknown> | null,
): string | null {
  const panelIds = changedPanelIdsForTimeScopeValidation(config, baseline);
  const panels = config.panels;
  if (!Array.isArray(panels)) return null;

  for (let index = 0; index < panels.length; index += 1) {
    const panel = panels[index];
    if (!isDashboardRecord(panel)) continue;
    if (panelIds && (typeof panel.id !== "string" || !panelIds.has(panel.id))) {
      continue;
    }
    if (
      panel.source !== "first-party" ||
      panel.chartType === "section" ||
      panel.chartType === "extension" ||
      typeof panel.sql !== "string" ||
      !panel.sql.trim()
    ) {
      continue;
    }
    const error = validateFirstPartyDashboardTimeScope(panel, config, index);
    if (error) return error;
  }
  return null;
}

export async function validatePanelSql(
  config: Record<string, unknown>,
  panelIds?: ReadonlySet<string>,
  options: ValidatePanelSqlOptions = {},
): Promise<string | null> {
  const panels = config.panels;
  if (!Array.isArray(panels)) return null;
  const vars = resolveVerificationVars(config);
  const bigQueryPanels: Array<{
    index: number;
    panel: Record<string, unknown>;
    sql: string;
  }> = [];
  for (let i = 0; i < panels.length; i++) {
    if (options.signal?.aborted) {
      throw new Error("Dashboard SQL validation was cancelled");
    }
    const p = panels[i] as Record<string, unknown>;
    if (panelIds && (typeof p.id !== "string" || !panelIds.has(p.id))) {
      continue;
    }
    if (p.chartType === "section" || p.chartType === "extension") continue;
    if (p.source === "amplitude") {
      const raw = typeof p.sql === "string" ? p.sql : "";
      if (raw.trim()) {
        try {
          const desc = JSON.parse(interpolate(raw, vars));
          if (!desc?.event || typeof desc.event !== "string") {
            return `panel[${i}] "${printable(p.title || p.id)}" Amplitude descriptor requires an 'event' field`;
          }
        } catch (e: any) {
          return `panel[${i}] "${printable(p.title || p.id)}" Amplitude descriptor is not valid JSON: ${e instanceof Error ? e.message : printable(e)}`;
        }
      }
      continue;
    }
    if (p.source === "first-party") {
      const raw = typeof p.sql === "string" ? p.sql : "";
      if (raw.trim()) {
        try {
          const timeScopeError = validateFirstPartyDashboardTimeScope(
            p,
            config,
            i,
          );
          if (timeScopeError) return timeScopeError;
          await validateFirstPartyAnalyticsSqlForScope(
            interpolateDashboardPanelSql(raw, vars, p),
            firstPartyScope(),
          );
        } catch (e: any) {
          if (
            typeof e?.message === "string" &&
            e.message.startsWith("panel[")
          ) {
            return e.message;
          }
          if (e instanceof FirstPartyAnalyticsUnsupportedSqlError) {
            return `panel[${i}] "${printable(p.title || p.id)}" cannot run on this scope's active data backend (BigQuery) because its SQL uses ${e.construct}. Rewrite it with BigQuery-compatible SQL, or move the scope back to the PostgreSQL backend.`;
          }
          return `panel[${i}] "${printable(p.title || p.id)}" first-party analytics SQL is invalid: ${e instanceof Error ? e.message : printable(e)}`;
        }
      }
      continue;
    }
    if (p.source === "demo") {
      const raw = typeof p.sql === "string" ? p.sql : "";
      if (raw.trim()) {
        try {
          parseDemoDescriptor(interpolate(raw, vars));
        } catch (e: any) {
          return `panel[${i}] "${printable(p.title || p.id)}" demo descriptor is invalid: ${e instanceof Error ? e.message : printable(e)}`;
        }
      }
      continue;
    }
    if (p.source !== "bigquery") continue;
    const raw = typeof p.sql === "string" ? p.sql : "";
    if (!raw.trim()) continue;
    const sql = interpolateDashboardPanelSql(raw, vars, p);
    if (!sql.trim()) continue;
    bigQueryPanels.push({ index: i, panel: p, sql });
  }

  if (bigQueryPanels.length === 0) return null;

  const validationController = new AbortController();
  const abortFromCaller = () => validationController.abort();
  options.signal?.addEventListener("abort", abortFromCaller, { once: true });
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    validationController.abort();
  }, DASHBOARD_SQL_VALIDATION_TIMEOUT_MS);
  const errors: Array<string | null> = Array(bigQueryPanels.length).fill(null);
  // A dry run that throws never got BigQuery's verdict on the SQL: missing
  // credentials, a failed token exchange, or a dropped connection.
  const unavailable = new Set<string>();
  let nextIndex = 0;

  const worker = async () => {
    while (!validationController.signal.aborted) {
      const taskIndex = nextIndex++;
      const task = bigQueryPanels[taskIndex];
      if (!task) return;

      try {
        errors[taskIndex] = await dryRunQuery(task.sql, {
          signal: validationController.signal,
        });
      } catch (e: any) {
        unavailable.add(printable(e?.message ?? String(e)));
      }
    }
  };

  try {
    await Promise.all(
      Array.from(
        {
          length: Math.min(
            MAX_CONCURRENT_SQL_VALIDATIONS,
            bigQueryPanels.length,
          ),
        },
        () => worker(),
      ),
    );
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", abortFromCaller);
  }

  if (options.signal?.aborted && !timedOut) {
    throw new Error("Dashboard SQL validation was cancelled");
  }
  // A timeout or a dry run that threw is the validator's failure, not the
  // caller's, so it fails as unavailable rather than returning invalid SQL.
  if (timedOut) {
    fail(
      `Dashboard SQL validation timed out after ${Math.round(DASHBOARD_SQL_VALIDATION_TIMEOUT_MS / 1000)} seconds`,
      { errorCode: "sql_validation_unavailable", statusCode: 503 },
    );
  }

  for (let i = 0; i < bigQueryPanels.length; i++) {
    const err = errors[i];
    if (err) {
      const task = bigQueryPanels[i];
      return `panel[${task.index}] "${printable(task.panel.title || task.panel.id)}" SQL is invalid: ${printable(err)}`;
    }
  }
  if (unavailable.size > 0) {
    fail(
      `Dashboard SQL could not be validated: ${[...unavailable].join("; ")}`,
      { errorCode: "sql_validation_unavailable", statusCode: 503 },
    );
  }
  return null;
}

function resolveScope() {
  const orgId = getRequestOrgId() || null;
  const email = getRequestUserEmail();
  if (!email) throw new Error("no authenticated user");
  return { orgId, email };
}

function countPanels(config: Record<string, unknown>): number {
  return Array.isArray(config.panels) ? config.panels.length : 0;
}

function resolveDashboardId(args: { dashboardId?: string; id?: string }) {
  const dashboardId = args.dashboardId || args.id;
  if (!dashboardId) {
    throw new Error("provide `dashboardId` (or legacy `id`).");
  }
  return dashboardId;
}

function dashboardResult(
  dashboardId: string,
  config: Record<string, unknown>,
  appliedOps: number,
  summary: string,
  movedPanelIds: string[] = [],
  returnConfig = false,
  updatedAt?: string,
  verdict: PanelWriteVerdict | null = null,
  receiptSaved?: string,
) {
  const compact = compactDashboardResult(config, movedPanelIds);
  summary = annotateSummary(summary, verdict);
  return {
    id: dashboardId,
    dashboardId,
    name: typeof config.name === "string" ? config.name : dashboardId,
    ...compact,
    saved: true,
    changed: true,
    appliedOps,
    summary,
    ...verdictFields(verdict),
    ...(receiptSaved
      ? { _receipt: dashboardWriteReceipt(dashboardId, receiptSaved, verdict) }
      : {}),
    ...(updatedAt ? { updatedAt } : {}),
    ...(returnConfig ? { config } : {}),
    urlPath: `/dashboards/${dashboardId}`,
    deepLink: buildDeepLink({
      app: "analytics",
      view: "adhoc",
      params: { dashboardId },
    }),
    message:
      `${summary} First panels: ${compact.firstPanelIds.join(", ")}.` +
      (returnConfig
        ? ""
        : " Full config omitted; call get-sql-dashboard with panelIds for a panel's SQL and config (includeConfig=true only to review the whole dashboard)."),
  };
}

/**
 * A save the store did not persist (`didWrite: false`) is reported like an
 * unchanged `mutate-dashboard` batch: no sync, no tracking, and nothing verified.
 */
function unchangedDashboardResult(
  dashboardId: string,
  config: Record<string, unknown>,
  returnConfig: boolean,
  updatedAt: string,
  agentCaller: boolean,
) {
  return {
    ...dashboardResult(
      dashboardId,
      config,
      0,
      `No dashboard changes were needed for "${dashboardId}"; the requested state already matches.` +
        (agentCaller
          ? " If the viewer still sees the old result, call inspect-dashboard-panel to see what the panel renders."
          : ""),
      [],
      returnConfig,
      updatedAt,
    ),
    saved: false,
    changed: false,
    ...(agentCaller ? { _receipt: dashboardNoopReceipt(dashboardId) } : {}),
  };
}

function trackDashboardSaved(
  dashboardId: string,
  config: Record<string, unknown>,
  actionContext?: ActionRunContext,
) {
  track(
    "dashboard_saved",
    {
      app_name: "analytics",
      template_name: "analytics",
      output_id: dashboardId,
      output_type: "dashboard",
      dashboard_id: dashboardId,
      panel_count: countPanels(config),
    },
    actionContext,
  );
}

function opCanChangePanelSql(op: JsonOp): boolean {
  if (op.op === "move" || op.op === "move-before" || op.op === "remove") {
    return false;
  }
  if (!op.path) return true;
  return (
    op.path === "/panels" || /^\/panels\/(?:-|[0-9]+)(?:\/|$)/.test(op.path)
  );
}

export { isAgentCaller };

function failDashboardConflict(
  dashboardId: string,
  details: Record<string, unknown> | undefined,
): never {
  fail(
    `Dashboard "${dashboardId}" was changed by someone else since you loaded it (another tab, user, or agent saved in between). Reload the dashboard and reapply your edit — your change was NOT saved, so nothing was lost.` +
      (typeof details?.currentRevision === "string"
        ? ` Resend with expectedUpdatedAt set to details.currentRevision (${details.currentRevision}).`
        : ""),
    {
      errorCode: "dashboard_conflict",
      statusCode: 409,
      ...(details ? { details } : {}),
    },
  );
}

const budgetedRun = withOutsideAgentVerificationBudget("update-dashboard");

export default defineAction({
  description:
    "Save or replace a SQL dashboard full config (scope-aware) atomically in ONE call. " +
    "For existing dashboard panel/layout edits, use `mutate-dashboard` instead; it has the typed `dashboard.*` API for moves, inserts, deletes, duplicates, SQL/title/width/height/config edits, and bulk edits without JSON-pointer index math. " +
    "Use this action when creating a brand-new dashboard from a complete config, for the UI full-config save path, or for an explicitly requested low-level JSON-pointer compatibility edit. " +
    "Do not use `ops` or `panelOrder` for ordinary agent edits like moving charts, adding panels to an existing dashboard, changing widths or heights, or updating panel config; call `mutate-dashboard` once with the full edit script. " +
    "When this action is appropriate, provide only one of `ops`, `panelOrder`, or `config`; `config` replaces the whole dashboard config. " +
    "First-party event panels must bind to a declared dashboard time filter with `{{timeRange}}` or date-range variables. Intentional fixed-window, cohort-history, and all-time exceptions must be explicit in `panel.config.timeScope`; unbounded first-party SQL is rejected at save time. " +
    "The result is compact by default: `panelCount`, `appliedOps`, `panelOrder`, `firstPanelIds`, and `summary`. Set `returnConfig: true` only when you truly need the full config in the tool result. " +
    "Agent writes run each changed panel the way the dashboard page does before saving: a panel that would show 'No data', drop configured columns, or fail is refused and nothing is saved. Only `verified:true` proves the edit renders; on `verified:false` call `inspect-dashboard-panel`. " +
    "The UI auto-refreshes after this action — do NOT call `refresh-screen`.",
  schema: z.object({
    dashboardId: z
      .string()
      .optional()
      .describe(
        "Dashboard id (without the `sql-dashboard-` prefix). e.g. 'devrel-leaderboard'",
      ),
    id: z
      .string()
      .optional()
      .describe("Legacy alias for dashboardId. Prefer dashboardId."),
    ops: jsonOpsInputSchema.describe(
      "Legacy low-level JSON-pointer compatibility ops. Every call requires expectedUpdatedAt from the dashboard version it was based on, including calls from the app UI. Prefer mutate-dashboard for existing dashboard edits; only use this when the user explicitly requests raw JSON-pointer operations.",
    ),
    panelOrder: panelOrderInputSchema.describe(
      "Legacy compatibility reorder input. Agents should use mutate-dashboard id-based move methods for ordinary chart/section moves.",
    ),
    config: configInputSchema.describe(
      "Replace the whole dashboard config (or a JSON string).",
    ),
    expectedUpdatedAt: z
      .string()
      .min(1)
      .optional()
      .describe(
        `${expectedUpdatedAtDescription("dashboard")} Required for every \`ops\` call, including app UI calls; with \`ops\` or \`panelOrder\` it turns off the re-read-and-reapply merge. For \`config\`, omit only for a brand-new dashboard or a one-shot in-app write that isn't derived from a prior read. An agent save without it is still rejected if the dashboard changed while the save was being verified.`,
      ),
    idempotencyKey: idempotencyKeyArg,
    allowEmptyResult: z
      .boolean()
      .optional()
      .describe(
        "Agent calls only. Set true only when the user expects a changed panel to have no rows right now; the save then reports verified:false.",
      ),
    returnConfig: z
      .boolean()
      .optional()
      .describe(
        "If true, include the full dashboard config in the result. Defaults to false to keep tool output compact.",
      ),
  }),
  http: { method: "POST" },
  // Panel SQL arrives nested in `config` and `ops`, which core's raw-input
  // gate doesn't match. It gets the checks mutate-dashboard's `code` gets
  // (scope validation, then verification that returns counts and column
  // names, never rows), so the two actions follow one policy.
  mcpTool: true,
  mcpApp: {
    compactCatalog: true,
    resource: embedApp({
      title: "Dashboard preview",
      description: "Open the updated dashboard in the real Analytics UI.",
      iframeTitle: "Agent-Native Analytics",
      openLabel: "Open dashboard",
      height: 680,
    }),
  },
  // Only `ops` edits by array index, which a replay shifts. `config` replaces
  // the whole config and `panelOrder` moves listed ids to the front, so both
  // reach the same end state when re-run; a call naming no mode fails first.
  retrySafe: (input) => input.ops === undefined,
  run: budgetedRun(async (args, actionContext, verificationBudget) => {
    const dashboardId = resolveDashboardId(args);
    const modeCount = [args.ops, args.panelOrder, args.config].filter(
      (value) => value !== undefined,
    ).length;

    if (modeCount === 0) {
      fail(
        "provide `ops` (surgical edits), `panelOrder` (id reorder), or `config` (full replace).",
      );
    }
    if (modeCount > 1) {
      fail("provide only one of `ops`, `panelOrder`, or `config`.");
    }

    const scope = resolveScope();
    const ctx = { email: scope.email, orgId: scope.orgId };
    const agentCaller =
      isAgentCaller(actionContext?.caller) ||
      (args.ops !== undefined && actionContext?.caller === "cli");
    const verificationMemo = new Map<string, PanelVerification>();
    // Only in-app callers create here; external clients use compose-dashboard.
    const external = actionContext?.caller === "mcp";
    const guard = guardWrite({
      action: "update-dashboard",
      target: { kind: "dashboard", id: dashboardId },
      caller: actionContext?.caller,
      scope: ctx,
      idempotencyKey: args.idempotencyKey,
      expectedUpdatedAt: args.expectedUpdatedAt,
      request: {
        ops: args.ops ?? null,
        panelOrder: args.panelOrder ?? null,
        config: args.config ?? null,
        allowEmptyResult: args.allowEmptyResult === true,
      },
    });
    guard.requireKey();
    // An authorized receipt answers an already committed write, even when
    // the original indexed edit predates the revision requirement.
    const unfencedOps = args.ops !== undefined && !guard.expectedUpdatedAt;
    if (!unfencedOps) guard.requireFence();
    // Rechecked before a replay after a failed write, so it reads fresh: a
    // dashboard the caller can no longer see is not a create.
    const replayed = await guard.preflight(async () => {
      if (external || unfencedOps || (await isDashboardIdTaken(dashboardId))) {
        await requireDashboardAccess(dashboardId, ctx, "editor");
      }
    });
    if (replayed) return { id: dashboardId, dashboardId, ...replayed };
    if (unfencedOps) {
      fail(
        "`ops` edit panels by array index, which shifts when the dashboard changes, so every `ops` call requires expectedUpdatedAt and this call was refused before saving. " +
          "Use `mutate-dashboard` for existing dashboard edits: its typed operations and `code` address panels by stable id. " +
          "Only when the user explicitly asked for raw JSON-pointer ops, read the dashboard with `get-sql-dashboard` and resend with expectedUpdatedAt set to its updatedAt.",
        { errorCode: "expected_updated_at_required", statusCode: 400 },
      );
    }
    const replayedResult = (replay: WriteReplay) => ({
      id: dashboardId,
      dashboardId,
      ...replay,
    });

    if (args.config) {
      // A dashboard that does not exist yet has no base, so every panel is new.
      const before = await getDashboard(dashboardId, ctx);
      if (before) await requireEditableDashboard(dashboardId, ctx, before);
      // The caller's fence names the version the config was built on; a
      // stale one fails before the slow checks below. `before` is read after
      // the preflight, so the version it passed may be a duplicate of this
      // request that committed since: answer with that request's receipt.
      if (
        before &&
        guard.expectedUpdatedAt !== undefined &&
        before.updatedAt !== guard.expectedUpdatedAt
      ) {
        const conflict = new DashboardConflictError(
          dashboardId,
          before.updatedAt,
          guard.expectedUpdatedAt,
        );
        try {
          return replayedResult(await guard.recover(conflict));
        } catch (error) {
          if (error !== conflict) throw error;
          failDashboardConflict(dashboardId, conflict.details);
        }
      }
      // A built-in's first saved copy isn't a new dashboard: it keeps its traffic.
      if (!before && !builtinDashboardIdFor(dashboardId)) {
        args.config = withNewDashboardTrafficFilter(args.config);
      }
      assertValidDashboardConfig(args.config, {
        baseline: before ? before.config : null,
      });
      const timeScopeError = validateChangedPanelTimeScopes(
        args.config,
        before ? before.config : null,
      );
      if (timeScopeError) fail(timeScopeError);
      const panelIdsToValidate = changedPanelIdsForSqlValidation(
        args.config,
        before ? before.config : null,
      );
      if (!panelIdsToValidate || panelIdsToValidate.size > 0) {
        const sqlError = await validatePanelSql(
          args.config,
          panelIdsToValidate,
        );
        if (sqlError) fail(sqlError);
      }
      const verdict = agentCaller
        ? await verifyPanelWrite({
            base: before ? before.config : null,
            next: args.config,
            signal: actionContext?.signal,
            allowEmptyResult: args.allowEmptyResult,
            memo: verificationMemo,
            dashboardId,
            budget: verificationBudget,
          })
        : null;
      // Verification can run for seconds after `before` was read, so an agent
      // save without a caller-supplied revision is fenced to the record it
      // verified against. Other callers keep last-write-wins unless they send one.
      const fence =
        args.expectedUpdatedAt ?? (agentCaller ? before?.updatedAt : undefined);
      const config = args.config;
      let outcome: DashboardUpsertOutcome;
      try {
        const settled = await guard.settle(() =>
          guard.onCommit
            ? upsertDashboardOutcome(
                dashboardId,
                "sql",
                config,
                ctx,
                fence,
                guard.onCommit,
              )
            : fence !== undefined
              ? upsertDashboardOutcome(dashboardId, "sql", config, ctx, fence)
              : upsertDashboardOutcome(dashboardId, "sql", config, ctx),
        );
        if ("replayed" in settled) return replayedResult(settled.replayed);
        outcome = settled.written;
      } catch (err) {
        if (err instanceof DashboardConflictError) {
          failDashboardConflict(dashboardId, err.details);
        }
        throw err;
      }
      const saved = outcome.dashboard;
      if (!outcome.didWrite) {
        const unchanged = unchangedDashboardResult(
          dashboardId,
          args.config,
          args.returnConfig === true,
          saved.updatedAt,
          agentCaller,
        );
        return { ...unchanged, ...guard.resultFields(saved) };
      }
      void queueDashboardCollabSync(
        dashboardId,
        saved.updatedAt,
        () => getDashboard(dashboardId, ctx),
        agentCaller ? "agent" : undefined,
      );
      const panelCount = countPanels(args.config);
      trackDashboardSaved(dashboardId, args.config, actionContext);
      return {
        ...dashboardResult(
          dashboardId,
          args.config,
          0,
          `Replaced dashboard "${dashboardId}"; it now has ${panelCount} panel(s).`,
          [],
          args.returnConfig === true,
          saved.updatedAt,
          verdict,
          agentCaller ? `Saved dashboard "${dashboardId}"` : undefined,
        ),
        ...guard.resultFields(saved),
        // The page's save toast undoes this save by restoring this revision,
        // and names the change history records on it.
        ...(outcome.revisionId ? { revisionId: outcome.revisionId } : {}),
        ...(outcome.changeSummary
          ? {
              changes: outcome.changeSummary.changes,
              omittedChanges: outcome.changeSummary.omitted,
            }
          : {}),
      };
    }

    if (args.panelOrder) {
      let orderDetails!: PanelOrderResult;
      let orderVerdict: PanelWriteVerdict | null = null;
      const outcome = await upsertDashboardWithRetryOutcome(
        dashboardId,
        ctx,
        async (existing) => {
          await requireEditableDashboard(dashboardId, ctx, existing);
          const root = existing.config as Record<string, unknown>;
          // applyPanelOrder edits `root` in place, so the pre-edit config must be copied first.
          const baseline = JSON.parse(JSON.stringify(root)) as Record<
            string,
            unknown
          >;
          try {
            orderDetails = applyPanelOrder(root, args.panelOrder!);
          } catch (err: any) {
            fail(err instanceof Error ? err.message : String(err));
          }
          assertValidDashboardConfig(root, { baseline });
          if (agentCaller) {
            orderVerdict = await verifyPanelWrite({
              base: baseline,
              next: root,
              signal: actionContext?.signal,
              dashboardId,
              budget: verificationBudget,
            });
          }
          return { kind: existing.kind, body: root };
        },
        undefined,
        guard.store,
      ).catch(guard.recover);
      if ("replayed" in outcome) return replayedResult(outcome);
      const saved = outcome.dashboard;
      const root = saved.config as Record<string, unknown>;
      if (!outcome.didWrite) {
        const unchanged = unchangedDashboardResult(
          dashboardId,
          root,
          args.returnConfig === true,
          saved.updatedAt,
          agentCaller,
        );
        return { ...unchanged, ...guard.resultFields(saved) };
      }
      void queueDashboardCollabSync(
        dashboardId,
        saved.updatedAt,
        () => getDashboard(dashboardId, ctx),
        agentCaller ? "agent" : undefined,
      );
      trackDashboardSaved(dashboardId, root, actionContext);
      const result = dashboardResult(
        dashboardId,
        root,
        1,
        `Moved ${orderDetails.movedPanelIds.length} panel id(s) to the front of dashboard "${dashboardId}"; it now has ${orderDetails.panelCount} panel(s).`,
        orderDetails.movedPanelIds,
        args.returnConfig === true,
        saved.updatedAt,
        orderVerdict,
        agentCaller ? `Saved panel order for "${dashboardId}"` : undefined,
      );
      return { ...result, ...guard.resultFields(saved) };
    }

    let appliedDetails: string[] = [];
    let opsVerdict: PanelWriteVerdict | null = null;
    const outcome = await upsertDashboardWithRetryOutcome(
      dashboardId,
      ctx,
      async (existing) => {
        await requireEditableDashboard(dashboardId, ctx, existing);
        const root = existing.config as Record<string, unknown>;
        // The ops below edit `root` in place, so the pre-edit config must be copied first.
        const baseline = JSON.parse(JSON.stringify(root)) as Record<
          string,
          unknown
        >;
        const details: string[] = [];
        for (const op of args.ops!) {
          try {
            details.push(applyJsonOp(root, op as JsonOp));
          } catch (err: any) {
            fail(`applying op ${JSON.stringify(op)}: ${err.message}`);
          }
        }

        assertValidDashboardConfig(root, { baseline });
        const timeScopeError = validateChangedPanelTimeScopes(root, baseline);
        if (timeScopeError) fail(timeScopeError);
        if (args.ops!.some((op) => opCanChangePanelSql(op as JsonOp))) {
          const sqlError = await validatePanelSql(root);
          if (sqlError) fail(sqlError);
        }
        // Filter and variable edits re-resolve every panel's SQL, so the gate
        // diffs every agent write rather than guessing from the op paths.
        if (agentCaller) {
          opsVerdict = await verifyPanelWrite({
            base: baseline,
            next: root,
            signal: actionContext?.signal,
            allowEmptyResult: args.allowEmptyResult,
            memo: verificationMemo,
            dashboardId,
            budget: verificationBudget,
          });
        }
        appliedDetails = details;
        return { kind: existing.kind, body: root };
      },
      undefined,
      guard.store,
    ).catch(guard.recover);
    if ("replayed" in outcome) return replayedResult(outcome);
    const saved = outcome.dashboard;
    const root = saved.config as Record<string, unknown>;
    if (!outcome.didWrite) {
      const unchanged = unchangedDashboardResult(
        dashboardId,
        root,
        args.returnConfig === true,
        saved.updatedAt,
        agentCaller,
      );
      return { ...unchanged, ...guard.resultFields(saved) };
    }
    void queueDashboardCollabSync(
      dashboardId,
      saved.updatedAt,
      () => getDashboard(dashboardId, ctx),
      agentCaller ? "agent" : undefined,
    );

    const panelCount = countPanels(root);
    trackDashboardSaved(dashboardId, root, actionContext);
    const result = dashboardResult(
      dashboardId,
      root,
      appliedDetails.length,
      `Applied ${appliedDetails.length} op(s); dashboard "${dashboardId}" now has ${panelCount} panel(s).`,
      [],
      args.returnConfig === true,
      saved.updatedAt,
      opsVerdict,
      agentCaller
        ? `Saved ${appliedDetails.length} op(s) to "${dashboardId}"`
        : undefined,
    );
    return { ...result, ...guard.resultFields(saved) };
  }),
  link: ({ result }) => {
    const dashboardId =
      result && typeof result === "object"
        ? (result as { dashboardId?: string }).dashboardId
        : undefined;
    if (!dashboardId) return null;
    return {
      url: buildDeepLink({
        app: "analytics",
        view: "adhoc",
        params: { dashboardId },
      }),
      label: "Open dashboard in Analytics",
      view: "adhoc",
    };
  },
});
