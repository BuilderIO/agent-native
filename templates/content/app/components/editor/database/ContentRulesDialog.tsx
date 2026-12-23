import { useAgentEngineConfigured } from "@agent-native/core/client/agent-chat";
import {
  actionErrorMessage,
  callAction,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import type {
  ContentDatabaseResponse,
  DocumentPropertyType,
} from "@shared/api";
import { COLUMN_FILL_INSTRUCTION_MAX_LENGTH } from "@shared/column-fill";
import {
  CONTENT_RULE_DAILY_FILL_LIMIT,
  isContentRuleChoiceType,
  isContentRuleFillType,
  isContentRuleSetType,
  type ContentRule,
  type ContentRuleAction,
  type ContentRuleCondition,
  type ContentRuleFilledValue,
  type ContentRuleRun,
  type ContentRuleSkipReason,
  type ContentRuleTrigger,
} from "@shared/content-rules";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

const SELECT_CLASS =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

const RUNS_POLL_MS = 2_000;

type T = ReturnType<typeof useT>;

interface RuleColumn {
  id: string;
  name: string;
  type: DocumentPropertyType;
  options: Array<{ id: string; name: string }>;
  writable: boolean;
}

type ValueKind = "fixed" | "today" | "actor" | "empty";

type ThenKind = ContentRuleAction["kind"];

interface Draft {
  ruleId: string | null;
  version: number | null;
  when: ContentRuleTrigger["kind"];
  watchId: string;
  to: string;
  onlyIf: boolean;
  conditionId: string;
  conditionValue: string;
  then: ThenKind;
  setId: string;
  valueKind: ValueKind;
  fixed: string;
  instruction: string;
}

const REASON_KEYS: Record<ContentRuleSkipReason, string> = {
  "rule-off": "contentRules.reasonRuleOff",
  "rule-deleted": "contentRules.reasonRuleDeleted",
  "rule-changed": "contentRules.reasonRuleChanged",
  "rule-paused": "contentRules.reasonRulePaused",
  "lab-off": "contentRules.reasonLabOff",
  "owner-lost-access": "contentRules.reasonOwnerLostAccess",
  "row-gone": "contentRules.reasonRowGone",
  "condition-false": "contentRules.reasonConditionFalse",
  "already-set": "contentRules.reasonAlreadySet",
  "no-actor": "contentRules.reasonNoActor",
  "nothing-to-fill": "contentRules.reasonNothingToFill",
  "daily-limit": "contentRules.reasonDailyLimit",
};

function openAgentPanel() {
  window.dispatchEvent(
    new CustomEvent("agent-panel:open", { detail: { focus: true } }),
  );
}

function isSettable(column: RuleColumn) {
  return column.writable && isContentRuleSetType(column.type);
}

function isFillable(column: RuleColumn) {
  return column.writable && isContentRuleFillType(column.type);
}

function ruleColumns(data: ContentDatabaseResponse | undefined): RuleColumn[] {
  if (!data) return [];
  const contract = data.mutationContract;
  if (contract) {
    return contract.properties.map((property) => ({
      id: property.id,
      name: property.name,
      type: property.type,
      options: property.options.options ?? [],
      writable: property.writable,
    }));
  }
  return data.properties.map((property) => ({
    id: property.definition.id,
    name: property.definition.name,
    type: property.definition.type,
    options: property.definition.options.options ?? [],
    writable: property.editable && !property.definition.systemRole,
  }));
}

function firstOf<V>(list: readonly V[]): V | undefined {
  return list.length > 0 ? list[0] : undefined;
}

function choicesFor(column: RuleColumn | undefined, t: T) {
  if (!column) return [];
  if (column.type === "checkbox") {
    return [
      { id: "true", name: t("contentRules.checked") },
      { id: "false", name: t("contentRules.unchecked") },
    ];
  }
  return column.options.map((option) => ({
    id: option.id,
    name: option.name,
  }));
}

function choiceName(column: RuleColumn | undefined, choice: string, t: T) {
  return (
    choicesFor(column, t).find((entry) => entry.id === choice)?.name ?? choice
  );
}

function valueKindsFor(column: RuleColumn | undefined): ValueKind[] {
  if (!column) return ["fixed", "empty"];
  if (column.type === "date") return ["today", "fixed", "empty"];
  if (column.type === "person") return ["actor", "fixed", "empty"];
  return ["fixed", "empty"];
}

function emptyDraft(columns: RuleColumn[]): Draft {
  const watch = columns.find((column) => isContentRuleChoiceType(column.type));
  const settable = columns.filter(isSettable);
  const target =
    settable.find((column) => column.type === "date") ?? firstOf(settable);
  return {
    ruleId: null,
    version: null,
    when: watch ? "property.changed" : "row.added",
    watchId: watch?.id ?? firstOf(columns)?.id ?? "",
    to: "",
    onlyIf: false,
    conditionId: watch?.id ?? "",
    conditionValue: "",
    then: "set",
    setId: target?.id ?? "",
    valueKind: firstOf(valueKindsFor(target)) ?? "fixed",
    fixed: "",
    instruction: "",
  };
}

function fixedText(value: unknown): string {
  if (Array.isArray(value)) return value.map(String).join(", ");
  if (value && typeof value === "object" && "start" in value) {
    return String((value as { start: unknown }).start);
  }
  if (value === null || value === undefined) return "";
  return String(value);
}

function draftFromRule(rule: ContentRule): Draft {
  const action = rule.action;
  const value = action.kind === "set" ? action.value : null;
  return {
    ruleId: rule.id,
    version: rule.version,
    when: rule.trigger.kind,
    watchId:
      rule.trigger.kind === "property.changed" ? rule.trigger.propertyId : "",
    to:
      rule.trigger.kind === "property.changed"
        ? (rule.trigger.to?.[0] ?? "")
        : "",
    onlyIf: rule.condition !== null,
    conditionId: rule.condition?.propertyId ?? "",
    conditionValue: rule.condition?.anyOf[0] ?? "",
    then: action.kind,
    setId: action.propertyId,
    valueKind: value?.kind ?? "fixed",
    fixed: value?.kind === "fixed" ? fixedText(value.value) : "",
    instruction: action.kind === "fill-ai" ? action.instruction : "",
  };
}

function fixedValue(column: RuleColumn | undefined, text: string) {
  const type = column?.type;
  if (type === "number") return Number(text);
  if (type === "checkbox") return text === "true";
  if (type === "multi_select") return text ? [text] : [];
  if (type === "person") {
    return text
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean);
  }
  return text;
}

function draftToRule(draft: Draft, columns: RuleColumn[]) {
  const target = columns.find((column) => column.id === draft.setId);
  const trigger: ContentRuleTrigger =
    draft.when === "row.added"
      ? { kind: "row.added" }
      : {
          kind: "property.changed",
          propertyId: draft.watchId,
          ...(draft.to ? { to: [draft.to] } : {}),
        };
  const condition: ContentRuleCondition | null =
    draft.onlyIf && draft.conditionId && draft.conditionValue
      ? { propertyId: draft.conditionId, anyOf: [draft.conditionValue] }
      : null;
  const action: ContentRuleAction =
    draft.then === "fill-ai"
      ? {
          kind: "fill-ai",
          propertyId: draft.setId,
          instruction: draft.instruction.trim(),
        }
      : {
          kind: "set",
          propertyId: draft.setId,
          value:
            draft.valueKind === "fixed"
              ? { kind: "fixed", value: fixedValue(target, draft.fixed) }
              : { kind: draft.valueKind },
        };
  return { trigger, condition, action };
}

function changedParts(
  before: ReturnType<typeof draftToRule>,
  after: ReturnType<typeof draftToRule>,
) {
  const same = (left: unknown, right: unknown) =>
    JSON.stringify(left) === JSON.stringify(right);
  return {
    ...(same(before.trigger, after.trigger) ? {} : { trigger: after.trigger }),
    ...(same(before.condition, after.condition)
      ? {}
      : { condition: after.condition }),
    ...(same(before.action, after.action) ? {} : { action: after.action }),
  };
}

function valueLabel(
  action: Extract<ContentRuleAction, { kind: "set" }>,
  column: RuleColumn | undefined,
  t: T,
) {
  const value = action.value;
  if (value.kind === "today") return t("contentRules.sentenceValueToday");
  if (value.kind === "actor") return t("contentRules.sentenceValueActor");
  if (value.kind === "empty") return t("contentRules.sentenceValueEmpty");
  if (typeof value.value === "boolean") {
    return value.value
      ? t("contentRules.checked")
      : t("contentRules.unchecked");
  }
  const parts = Array.isArray(value.value) ? value.value : [value.value];
  return parts.map((part) => choiceName(column, String(part), t)).join(", ");
}

export function contentRuleSentence(
  rule: Pick<ContentRule, "trigger" | "condition" | "action">,
  columns: RuleColumn[],
  t: T,
): string {
  const named = (id: string) =>
    columns.find((column) => column.id === id)?.name ??
    t("contentRules.deletedColumn");
  const byId = (id: string) => columns.find((column) => column.id === id);
  const when =
    rule.trigger.kind === "row.added"
      ? t("contentRules.sentenceRowAdded")
      : rule.trigger.to?.length
        ? t("contentRules.sentenceChangesTo", {
            column: named(rule.trigger.propertyId),
            value: rule.trigger.to
              .map((choice) =>
                choiceName(
                  byId(
                    rule.trigger.kind === "property.changed"
                      ? rule.trigger.propertyId
                      : "",
                  ),
                  choice,
                  t,
                ),
              )
              .join(", "),
          })
        : t("contentRules.sentenceChanges", {
            column: named(rule.trigger.propertyId),
          });
  const checked = rule.condition;
  const condition = checked
    ? t("contentRules.sentenceOnlyIf", {
        column: named(checked.propertyId),
        value: checked.anyOf
          .map((choice) => choiceName(byId(checked.propertyId), choice, t))
          .join(", "),
      })
    : null;
  const action = rule.action;
  const then =
    action.kind === "fill-ai"
      ? t("contentRules.sentenceFill", {
          column: named(action.propertyId),
          instruction: action.instruction,
        })
      : t("contentRules.sentenceSet", {
          column: named(action.propertyId),
          value: valueLabel(action, byId(action.propertyId), t),
        });
  return [when, condition, then].filter(Boolean).join(", ");
}

function filledValueText(
  value: ContentRuleFilledValue,
  column: RuleColumn | undefined,
  t: T,
): string {
  const parts = Array.isArray(value) ? value : [value];
  return parts.map((part) => choiceName(column, String(part), t)).join(", ");
}

function RuleEditor({
  draft,
  columns,
  saving,
  onChange,
  onSave,
  onCancel,
}: {
  draft: Draft;
  columns: RuleColumn[];
  saving: boolean;
  onChange: (draft: Draft) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const t = useT();
  const id = useId();
  const whenRef = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    whenRef.current?.focus();
  }, []);
  const choiceColumns = columns.filter((column) =>
    isContentRuleChoiceType(column.type),
  );
  const settable = columns.filter(isSettable);
  const fillable = columns.filter(isFillable);
  const filling = draft.then === "fill-ai";
  const agentEngine = useAgentEngineConfigured(filling);
  const targets = filling ? fillable : settable;
  const needsAiSetup = filling && agentEngine.missing;
  const watch = columns.find((column) => column.id === draft.watchId);
  const condition = columns.find((column) => column.id === draft.conditionId);
  const target = columns.find((column) => column.id === draft.setId);
  const kinds = valueKindsFor(target);
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });
  const fixedChoices =
    target &&
    (target.type === "checkbox" ||
      target.type === "select" ||
      target.type === "status" ||
      target.type === "multi_select")
      ? choicesFor(target, t)
      : null;
  const canSave =
    !saving &&
    Boolean(draft.setId) &&
    targets.some((column) => column.id === draft.setId) &&
    (draft.when === "row.added" || Boolean(draft.watchId)) &&
    (!draft.onlyIf || Boolean(draft.conditionValue)) &&
    (filling
      ? draft.instruction.trim() !== "" &&
        !needsAiSetup &&
        agentEngine.state !== "unknown"
      : draft.valueKind !== "fixed" ||
        draft.fixed.trim() !== "" ||
        target?.type === "text");

  return (
    <form
      className="grid gap-3 rounded-md border border-border p-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSave) onSave();
      }}
      data-content-rule-editor
    >
      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-when`}>{t("contentRules.when")}</Label>
        <select
          ref={whenRef}
          id={`${id}-when`}
          className={SELECT_CLASS}
          value={draft.when}
          onChange={(event) =>
            set({ when: event.currentTarget.value as Draft["when"] })
          }
        >
          <option value="property.changed">
            {t("contentRules.whenColumnChanges")}
          </option>
          <option value="row.added">{t("contentRules.whenRowAdded")}</option>
        </select>
      </div>
      {draft.when === "property.changed" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-watch`}>{t("contentRules.column")}</Label>
            <select
              id={`${id}-watch`}
              className={SELECT_CLASS}
              value={draft.watchId}
              onChange={(event) =>
                set({ watchId: event.currentTarget.value, to: "" })
              }
            >
              {columns.map((column) => (
                <option key={column.id} value={column.id}>
                  {column.name}
                </option>
              ))}
            </select>
          </div>
          {watch && isContentRuleChoiceType(watch.type) ? (
            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-to`}>{t("contentRules.changesTo")}</Label>
              <select
                id={`${id}-to`}
                className={SELECT_CLASS}
                value={draft.to}
                onChange={(event) => set({ to: event.currentTarget.value })}
              >
                <option value="">{t("contentRules.anyValue")}</option>
                {choicesFor(watch, t).map((choice) => (
                  <option key={choice.id} value={choice.id}>
                    {choice.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>
      ) : null}
      {choiceColumns.length ? (
        <div className="grid gap-1.5">
          <div className="flex items-center gap-2">
            <Checkbox
              id={`${id}-only-if`}
              checked={draft.onlyIf}
              onCheckedChange={(checked) =>
                set({
                  onlyIf: checked === true,
                  conditionId:
                    draft.conditionId || (firstOf(choiceColumns)?.id ?? ""),
                })
              }
            />
            <Label htmlFor={`${id}-only-if`}>{t("contentRules.onlyIf")}</Label>
          </div>
          {draft.onlyIf ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                aria-label={t("contentRules.column")}
                className={SELECT_CLASS}
                value={draft.conditionId}
                onChange={(event) =>
                  set({
                    conditionId: event.currentTarget.value,
                    conditionValue: "",
                  })
                }
              >
                {choiceColumns.map((column) => (
                  <option key={column.id} value={column.id}>
                    {column.name}
                  </option>
                ))}
              </select>
              <select
                aria-label={t("contentRules.is")}
                className={SELECT_CLASS}
                value={draft.conditionValue}
                onChange={(event) =>
                  set({ conditionValue: event.currentTarget.value })
                }
              >
                <option value="" disabled>
                  {t("contentRules.is")}
                </option>
                {choicesFor(condition, t).map((choice) => (
                  <option key={choice.id} value={choice.id}>
                    {choice.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-then`}>{t("contentRules.then")}</Label>
        <select
          id={`${id}-then`}
          className={SELECT_CLASS}
          value={draft.then}
          onChange={(event) => {
            const then = event.currentTarget.value as ThenKind;
            const options = then === "fill-ai" ? fillable : settable;
            const next = options.some((column) => column.id === draft.setId)
              ? columns.find((column) => column.id === draft.setId)
              : firstOf(options);
            set({
              then,
              setId: next?.id ?? "",
              valueKind: valueKindsFor(next)[0] ?? "fixed",
              fixed: "",
            });
          }}
        >
          <option value="set">{t("contentRules.thenSetColumn")}</option>
          <option value="fill-ai" disabled={!fillable.length}>
            {t("contentRules.thenFillWithAi")}
          </option>
        </select>
      </div>
      {filling ? (
        <div className="grid gap-3" data-content-rule-fill>
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-fill`}>
              {t("contentRules.columnToFill")}
            </Label>
            <select
              id={`${id}-fill`}
              className={SELECT_CLASS}
              value={draft.setId}
              onChange={(event) => set({ setId: event.currentTarget.value })}
            >
              {fillable.map((column) => (
                <option key={column.id} value={column.id}>
                  {column.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-instruction`}>
              {t("contentRules.instruction")}
            </Label>
            <Textarea
              id={`${id}-instruction`}
              rows={3}
              value={draft.instruction}
              maxLength={COLUMN_FILL_INSTRUCTION_MAX_LENGTH}
              placeholder={t("contentRules.instructionPlaceholder")}
              aria-describedby={`${id}-fill-note`}
              onChange={(event) =>
                set({ instruction: event.currentTarget.value })
              }
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  (event.metaKey || event.ctrlKey) &&
                  canSave
                ) {
                  event.preventDefault();
                  onSave();
                }
              }}
            />
            <p id={`${id}-fill-note`} className="text-xs text-muted-foreground">
              {t("contentRules.fillNote", {
                limit: CONTENT_RULE_DAILY_FILL_LIMIT,
              })}
            </p>
          </div>
          {needsAiSetup ? (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm"
            >
              <span>{t("contentRules.needsAiSetup")}</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={openAgentPanel}
              >
                {t("contentRules.setUpAi")}
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-set`}>{t("contentRules.columnToSet")}</Label>
            <select
              id={`${id}-set`}
              className={SELECT_CLASS}
              value={draft.setId}
              onChange={(event) => {
                const next = columns.find(
                  (column) => column.id === event.currentTarget.value,
                );
                set({
                  setId: event.currentTarget.value,
                  valueKind: valueKindsFor(next)[0] ?? "fixed",
                  fixed: "",
                });
              }}
            >
              {settable.map((column) => (
                <option key={column.id} value={column.id}>
                  {column.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-kind`}>{t("contentRules.to")}</Label>
            <select
              id={`${id}-kind`}
              className={SELECT_CLASS}
              value={draft.valueKind}
              onChange={(event) =>
                set({
                  valueKind: event.currentTarget.value as ValueKind,
                  fixed: "",
                })
              }
            >
              {kinds.map((kind) => (
                <option key={kind} value={kind}>
                  {kind === "today"
                    ? t("contentRules.valueToday")
                    : kind === "actor"
                      ? t("contentRules.valueActor")
                      : kind === "empty"
                        ? t("contentRules.valueEmpty")
                        : t("contentRules.valueFixed")}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
      {!filling && draft.valueKind === "fixed" && target ? (
        fixedChoices ? (
          <select
            aria-label={t("contentRules.value")}
            className={SELECT_CLASS}
            value={draft.fixed}
            onChange={(event) => set({ fixed: event.currentTarget.value })}
          >
            <option value="" disabled>
              {t("contentRules.value")}
            </option>
            {fixedChoices.map((choice) => (
              <option key={choice.id} value={choice.id}>
                {choice.name}
              </option>
            ))}
          </select>
        ) : (
          <Input
            aria-label={t("contentRules.value")}
            placeholder={t("contentRules.value")}
            type={
              target.type === "number"
                ? "number"
                : target.type === "date"
                  ? "date"
                  : "text"
            }
            value={draft.fixed}
            onChange={(event) => set({ fixed: event.currentTarget.value })}
          />
        )
      ) : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("contentRules.cancel")}
        </Button>
        <Button type="submit" disabled={!canSave}>
          {saving ? <Spinner className="me-2 h-4 w-4" /> : null}
          {t("contentRules.save")}
        </Button>
      </div>
    </form>
  );
}

function runStatus(
  run: ContentRuleRun,
  column: RuleColumn | undefined,
  t: T,
): string {
  if (run.status === "filling") return t("contentRules.runFilling");
  if (run.status === "done") {
    if (run.value !== null) {
      return t("contentRules.runDoneValue", {
        value: filledValueText(run.value, column, t),
      });
    }
    return run.repeat ? t("contentRules.runRepeat") : t("contentRules.runDone");
  }
  if (run.status === "skipped") {
    const reason = run.reason ? t(REASON_KEYS[run.reason]) : "";
    return run.error
      ? t("contentRules.runSkippedDetail", { reason, detail: run.error })
      : t("contentRules.runSkipped", { reason });
  }
  if (run.status === "failed") {
    return t("contentRules.runFailed", { error: run.error ?? "" });
  }
  if (run.reason === "daily-limit" && run.nextAttemptAt) {
    return t("contentRules.runWaitingLimit", {
      time: new Date(run.nextAttemptAt).toLocaleString(),
    });
  }
  if (run.error && run.nextAttemptAt) {
    return t("contentRules.runRetrying", {
      time: new Date(run.nextAttemptAt).toLocaleTimeString(),
      error: run.error,
    });
  }
  return t("contentRules.runWaiting");
}

function runCause(run: ContentRuleRun, t: T): string {
  const person = run.actorEmail ?? t("contentRules.someone");
  const who =
    run.actorKind === "agent"
      ? t("contentRules.runByAgent", { who: person })
      : person;
  return run.eventType === "row.added"
    ? t("contentRules.runRowAdded", { who })
    : t("contentRules.runChanged", { who });
}

export function ContentRulesDialog({
  documentId,
  open,
  onOpenChange,
}: {
  documentId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"rules" | "runs">("rules");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const addRuleRef = useRef<HTMLButtonElement>(null);
  const editedRef = useRef(false);
  useEffect(() => {
    if (draft) {
      editedRef.current = true;
      return;
    }
    if (!editedRef.current) return;
    editedRef.current = false;
    addRuleRef.current?.focus();
  }, [draft]);
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);
  const collection = useActionQuery<ContentDatabaseResponse>(
    "get-content-database",
    { documentId, limit: 1 },
    { enabled: open },
  );
  const databaseId = collection.data?.database.id ?? null;
  const columns = useMemo(
    () => ruleColumns(collection.data),
    [collection.data],
  );
  const rules = useActionQuery<{ rules: ContentRule[] }>(
    "list-content-rules",
    { databaseId: databaseId ?? "" },
    { enabled: open && Boolean(databaseId) },
  );
  const runs = useActionQuery<{ runs: ContentRuleRun[] }>(
    "list-content-rule-runs",
    { databaseId: databaseId ?? "" },
    {
      enabled: open && Boolean(databaseId) && tab === "runs",
      refetchInterval: open && tab === "runs" ? RUNS_POLL_MS : false,
    },
  );
  const ruleList = rules.data?.rules ?? [];
  const rulesById = new Map(ruleList.map((rule) => [rule.id, rule]));
  const hasSettable = columns.some(isSettable);
  const synced =
    Boolean(collection.data?.source) ||
    Boolean(collection.data?.sources?.length);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["action", "list-content-rules"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["action", "list-content-rule-runs"],
      }),
    ]);

  const save = async () => {
    if (!draft || !databaseId) return;
    setSaving(true);
    try {
      const rule = draftToRule(draft, columns);
      if (draft.ruleId) {
        const original = rulesById.get(draft.ruleId);
        await callAction("update-content-rule", {
          ruleId: draft.ruleId,
          ...(draft.version ? { expectedVersion: draft.version } : {}),
          ...(original
            ? changedParts(draftToRule(draftFromRule(original), columns), rule)
            : rule),
        });
      } else {
        await callAction("create-content-rule", { databaseId, ...rule });
      }
      setDraft(null);
      toast.success(t("contentRules.saved"));
      await refresh();
    } catch (error) {
      toast.error(t("contentRules.saveFailed"), {
        description: actionErrorMessage(error),
      });
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (rule: ContentRule, enabled: boolean) => {
    try {
      await callAction("update-content-rule", {
        ruleId: rule.id,
        expectedVersion: rule.version,
        enabled,
      });
      await refresh();
    } catch (error) {
      toast.error(t("contentRules.saveFailed"), {
        description: actionErrorMessage(error),
      });
    }
  };

  const remove = async (rule: ContentRule) => {
    try {
      await callAction("delete-content-rule", { ruleId: rule.id });
      setConfirmingDelete(null);
      toast.success(t("contentRules.deleted"));
      await refresh();
    } catch (error) {
      toast.error(t("contentRules.deleteFailed"), {
        description: actionErrorMessage(error),
      });
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setDraft(null);
          setConfirmingDelete(null);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent
        className="max-h-[85vh] overflow-y-auto sm:max-w-xl"
        data-content-rules-dialog
      >
        <DialogHeader>
          <DialogTitle>{t("contentRules.title")}</DialogTitle>
          <DialogDescription>{t("contentRules.description")}</DialogDescription>
        </DialogHeader>
        <Tabs
          value={tab}
          onValueChange={(value) => setTab(value as "rules" | "runs")}
        >
          <TabsList>
            <TabsTrigger value="rules">
              {t("contentRules.tabRules")}
            </TabsTrigger>
            <TabsTrigger value="runs">{t("contentRules.tabRuns")}</TabsTrigger>
          </TabsList>
          <TabsContent value="rules" className="grid gap-3 pt-2">
            {collection.isLoading || rules.isLoading ? (
              <Spinner className="h-4 w-4" />
            ) : rules.isError || collection.isError ? (
              <p className="text-sm text-destructive">
                {t("contentRules.loadFailed")}
              </p>
            ) : (
              <>
                {ruleList.length === 0 && !draft ? (
                  <p className="text-sm text-muted-foreground">
                    {t("contentRules.empty")}
                  </p>
                ) : null}
                <ul className="grid gap-2">
                  {ruleList.map((rule) =>
                    draft?.ruleId === rule.id ? (
                      <li key={rule.id}>
                        <RuleEditor
                          draft={draft}
                          columns={columns}
                          saving={saving}
                          onChange={setDraft}
                          onSave={() => void save()}
                          onCancel={() => setDraft(null)}
                        />
                      </li>
                    ) : (
                      <li
                        key={rule.id}
                        className="grid gap-2 rounded-md border border-border p-3"
                        data-content-rule={rule.id}
                      >
                        <div className="flex items-start gap-3">
                          <p className="min-w-0 flex-1 text-sm">
                            {contentRuleSentence(rule, columns, t)}
                          </p>
                          <Switch
                            aria-label={t("contentRules.ruleOn")}
                            checked={rule.enabled}
                            onCheckedChange={(checked) =>
                              void toggle(rule, checked)
                            }
                          />
                        </div>
                        {rule.pausedReason ? (
                          <p className="text-xs text-muted-foreground">
                            {t("contentRules.paused")}
                          </p>
                        ) : null}
                        {rule.dailyFills?.resumesAt ? (
                          <p
                            className="text-xs text-muted-foreground"
                            data-content-rule-daily-limit
                          >
                            {t("contentRules.atDailyLimit", {
                              limit: rule.dailyFills.limit,
                              time: new Date(
                                rule.dailyFills.resumesAt,
                              ).toLocaleString(),
                            })}
                          </p>
                        ) : null}
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setDraft(draftFromRule(rule))}
                          >
                            {t("contentRules.edit")}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant={
                              confirmingDelete === rule.id
                                ? "destructive"
                                : "ghost"
                            }
                            onClick={() =>
                              confirmingDelete === rule.id
                                ? void remove(rule)
                                : setConfirmingDelete(rule.id)
                            }
                          >
                            {confirmingDelete === rule.id
                              ? t("contentRules.confirmDelete")
                              : t("contentRules.delete")}
                          </Button>
                        </div>
                      </li>
                    ),
                  )}
                </ul>
                {draft && draft.ruleId === null ? (
                  <RuleEditor
                    draft={draft}
                    columns={columns}
                    saving={saving}
                    onChange={setDraft}
                    onSave={() => void save()}
                    onCancel={() => setDraft(null)}
                  />
                ) : null}
                {synced ? (
                  <p className="text-sm text-muted-foreground">
                    {t("contentRules.syncedCollection")}
                  </p>
                ) : !hasSettable ? (
                  <p className="text-sm text-muted-foreground">
                    {t("contentRules.noSettableColumns")}
                  </p>
                ) : null}
              </>
            )}
          </TabsContent>
          <TabsContent value="runs" className="grid gap-2 pt-2">
            {runs.isLoading ? (
              <Spinner className="h-4 w-4" />
            ) : runs.isError ? (
              <p className="text-sm text-destructive">
                {t("contentRules.loadFailed")}
              </p>
            ) : (runs.data?.runs ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("contentRules.runsEmpty")}
              </p>
            ) : (
              <ul className="grid gap-2">
                {(runs.data?.runs ?? []).map((run) => {
                  const rule = rulesById.get(run.ruleId);
                  const column = rule
                    ? columns.find(
                        (entry) => entry.id === rule.action.propertyId,
                      )
                    : undefined;
                  return (
                    <li
                      key={run.id}
                      className="grid gap-0.5 rounded-md border border-border p-3 text-sm"
                      data-content-rule-run={run.status}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="min-w-0 truncate font-medium">
                          {run.rowTitle || t("contentRules.untitled")}
                        </span>
                        <time
                          className="text-xs text-muted-foreground"
                          dateTime={run.createdAt}
                        >
                          {new Date(run.createdAt).toLocaleString()}
                        </time>
                      </div>
                      {rule && run.ruleVersion <= rule.version ? (
                        <span className="text-xs text-muted-foreground">
                          {rule.version === run.ruleVersion
                            ? contentRuleSentence(rule, columns, t)
                            : t("contentRules.runEarlierRule")}
                        </span>
                      ) : null}
                      <span className="text-xs text-muted-foreground">
                        {runCause(run, t)}
                      </span>
                      <span
                        className={
                          run.status === "failed" ||
                          (run.status === "pending" && run.error)
                            ? "text-xs text-destructive"
                            : "text-xs"
                        }
                      >
                        {runStatus(run, column, t)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </TabsContent>
        </Tabs>
        {tab === "rules" && !draft && hasSettable && !synced ? (
          <DialogFooter>
            <Button
              ref={addRuleRef}
              type="button"
              onClick={() => setDraft(emptyDraft(columns))}
              disabled={!databaseId}
            >
              {t("contentRules.addRule")}
            </Button>
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
