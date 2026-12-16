import { z } from "zod";

export const MAIL_ONBOARDING_STATE_KEY = "mail-onboarding";

export const MAIL_ONBOARDING_STEPS = [
  "welcome",
  "auto-archive",
  "split-inbox",
  "write-with-ai",
  "reminder-defaults",
  "ask-ai",
  "invite-teammate",
  "read-status",
  "mobile-app",
  "complete",
] as const;

export const MAIL_ONBOARDING_CHECKLIST_ITEMS = [
  "add-account",
  "mobile-app",
  "mcp",
  "learn",
] as const;

export const MAIL_ONBOARDING_CHECKLIST_VISIBLE_ITEMS = [
  "first-inbox",
  ...MAIL_ONBOARDING_CHECKLIST_ITEMS,
] as const;

const MAIL_ONBOARDING_CHECKLIST_TTL_MS = 14 * 24 * 60 * 60 * 1000;

const checklistItemsSchema = z
  .array(z.enum(MAIL_ONBOARDING_CHECKLIST_ITEMS))
  .max(MAIL_ONBOARDING_CHECKLIST_ITEMS.length)
  .refine((items) => new Set(items).size === items.length, {
    message: "Checklist items must be unique.",
  });

const MailOnboardingChecklistSchema = z
  .object({
    openedAt: z.string().datetime().nullable(),
    completedItems: checklistItemsSchema,
    hiddenAt: z.string().datetime().nullable(),
  })
  .strict();

export const MailReminderDefaultsSchema = z
  .object({
    days: z.union([z.literal(1), z.literal(2), z.literal(5)]),
    weekdaysOnly: z.literal(true),
  })
  .strict();

export type MailReminderDefaults = z.infer<typeof MailReminderDefaultsSchema>;

export const MAIL_REMINDER_SETTING_KEYS = [
  "reminderDays",
  "reminderWeekdaysOnly",
] as const;

export type MailReminderSettingKey =
  (typeof MAIL_REMINDER_SETTING_KEYS)[number];

function migrateStoredMailOnboardingStep(value: unknown): unknown {
  if (value === null || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  // Saved state from before the AI step was renamed carries an older "-ai" step id;
  // it resumes at the current AI step instead of failing to load.
  if (record.version !== 2 || typeof record.step !== "string") return value;
  if ((MAIL_ONBOARDING_STEPS as readonly string[]).includes(record.step))
    return value;
  if (!record.step.endsWith("-ai")) return value;
  return { ...record, step: "ask-ai" };
}

export const MailOnboardingStateSchema = z.preprocess(
  migrateStoredMailOnboardingStep,
  z
    .object({
      version: z.literal(2),
      status: z.enum(["in_progress", "complete", "skipped"]),
      step: z.enum(MAIL_ONBOARDING_STEPS),
      checklist: MailOnboardingChecklistSchema,
      reminderDefaults: MailReminderDefaultsSchema.optional(),
      updatedAt: z.string().datetime(),
    })
    .strict(),
);

export const MailOnboardingPatchSchema = z
  .object({
    status: z
      .enum(["in_progress", "complete", "skipped"])
      .optional()
      .describe(
        'First-run status: "in_progress", "complete", or "skipped". Restarting a completed or skipped flow also requires checklistAction "reopen".',
      ),
    step: z
      .enum(MAIL_ONBOARDING_STEPS)
      .optional()
      .describe(`Current step: ${MAIL_ONBOARDING_STEPS.join(", ")}.`),
    reminderDefaults: MailReminderDefaultsSchema.optional(),
    completedChecklistItems: checklistItemsSchema
      .optional()
      .describe(
        `Completed items: ${MAIL_ONBOARDING_CHECKLIST_ITEMS.join(", ")}.`,
      ),
    checklistAction: z
      .enum(["show", "hide", "reopen"])
      .optional()
      .describe(
        'Record "show", "hide", or "reopen" for the Getting Started checklist.',
      ),
  })
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, {
    message: "Supply at least one onboarding state field to update.",
  })
  .describe(
    "A non-empty patch. Supply status, step, reminderDefaults, completedChecklistItems, or checklistAction.",
  );

export type MailOnboardingState = z.infer<typeof MailOnboardingStateSchema>;
export type MailOnboardingPatch = z.infer<typeof MailOnboardingPatchSchema>;
export type MailOnboardingScreenStep = Exclude<
  MailOnboardingState["step"],
  "complete"
>;

export function createMailOnboardingState(now: string): MailOnboardingState {
  return MailOnboardingStateSchema.parse({
    version: 2,
    status: "in_progress",
    step: "welcome",
    checklist: { openedAt: null, completedItems: [], hiddenAt: null },
    updatedAt: now,
  });
}

export function applyMailOnboardingPatch(
  current: MailOnboardingState | null,
  input: MailOnboardingPatch,
  now: string,
): MailOnboardingState {
  const patch = MailOnboardingPatchSchema.parse(input);
  const state = current ?? createMailOnboardingState(now);
  const finished = state.status === "complete" || state.status === "skipped";
  const staleProgress =
    finished &&
    patch.status !== undefined &&
    patch.status !== state.status &&
    patch.status !== "complete" &&
    patch.checklistAction !== "reopen";
  const status = staleProgress ? state.status : (patch.status ?? state.status);
  const step =
    status === "complete"
      ? "complete"
      : status === "skipped"
        ? "welcome"
        : (patch.step ??
          (state.status === "complete" || state.status === "skipped"
            ? "welcome"
            : state.step));
  const completedSet = new Set([
    ...state.checklist.completedItems,
    ...(patch.completedChecklistItems ?? []),
  ]);
  const completedItems = MAIL_ONBOARDING_CHECKLIST_ITEMS.filter((item) =>
    completedSet.has(item),
  );
  const checklist = applyChecklistAction(
    state.checklist,
    patch.checklistAction,
    now,
  );

  return MailOnboardingStateSchema.parse({
    ...state,
    status: step === "complete" ? "complete" : status,
    step,
    ...(patch.reminderDefaults
      ? { reminderDefaults: patch.reminderDefaults }
      : {}),
    checklist: {
      ...checklist,
      completedItems,
    },
    updatedAt: now,
  });
}

function applyChecklistAction(
  checklist: MailOnboardingState["checklist"],
  action: MailOnboardingPatch["checklistAction"],
  now: string,
): MailOnboardingState["checklist"] {
  if (action === "show") {
    return { ...checklist, openedAt: checklist.openedAt ?? now };
  }

  if (action === "hide") {
    return { ...checklist, hiddenAt: now };
  }

  if (action === "reopen") {
    return { ...checklist, openedAt: now, hiddenAt: null };
  }

  return checklist;
}

export function isMailOnboardingChecklistVisible(
  checklist: MailOnboardingState["checklist"],
  now: string,
): boolean {
  return (
    checklist.hiddenAt === null &&
    !shouldExpireMailOnboardingChecklist(checklist, now)
  );
}

export function shouldExpireMailOnboardingChecklist(
  checklist: MailOnboardingState["checklist"],
  now: string,
): boolean {
  if (checklist.hiddenAt !== null || checklist.openedAt === null) return false;

  const elapsed = Date.parse(now) - Date.parse(checklist.openedAt);
  if (!Number.isFinite(elapsed)) {
    throw new Error("Mail onboarding checklist timestamps must be valid.");
  }

  return elapsed >= MAIL_ONBOARDING_CHECKLIST_TTL_MS;
}

export function getMailOnboardingChecklistCompletedItems(
  checklist: MailOnboardingState["checklist"],
) {
  return ["first-inbox", ...checklist.completedItems] as const;
}

export function getMailOnboardingFlowSteps(
  canInviteToTeam: boolean,
): MailOnboardingScreenStep[] {
  return MAIL_ONBOARDING_STEPS.filter(
    (step): step is MailOnboardingScreenStep =>
      step !== "complete" && (canInviteToTeam || step !== "invite-teammate"),
  );
}

export function getNextMailOnboardingStep(
  currentStep: MailOnboardingState["step"],
  canInviteToTeam: boolean,
): MailOnboardingState["step"] {
  if (currentStep === "complete") return "complete";

  const steps = getMailOnboardingFlowSteps(canInviteToTeam);
  const currentIndex = steps.indexOf(currentStep);
  if (currentIndex >= 0) return steps[currentIndex + 1] ?? "complete";
  if (currentStep === "invite-teammate" && !canInviteToTeam) {
    return "read-status";
  }

  throw new Error(`Mail onboarding step is not available: ${currentStep}`);
}

export function sameMailOnboardingState(
  left: MailOnboardingState,
  right: MailOnboardingState,
): boolean {
  const { updatedAt: _leftUpdatedAt, ...leftContent } = left;
  const { updatedAt: _rightUpdatedAt, ...rightContent } = right;
  return JSON.stringify(leftContent) === JSON.stringify(rightContent);
}

/**
 * First-run setup opens only for a user with no finished setup and no
 * established mailbox. A synced mailbox always wins over a missing or
 * half-finished setup record, so an existing account lands in its inbox.
 */
export function shouldOpenMailFirstRun(input: {
  state: Pick<MailOnboardingState, "status"> | null;
  mailboxEstablished: boolean;
}): boolean {
  if (input.mailboxEstablished) return false;
  return input.state === null || input.state.status === "in_progress";
}

export function isMailFirstRunPastSplitSetup(
  state: Pick<MailOnboardingState, "status" | "step"> | null | undefined,
): boolean {
  return (
    state?.status === "in_progress" &&
    MAIL_ONBOARDING_STEPS.indexOf(state.step) >
      MAIL_ONBOARDING_STEPS.indexOf("split-inbox")
  );
}

export function resolveMailOnboardingFlowIndex(
  storedStep: string,
  visibleSteps: readonly string[],
): number {
  const index = visibleSteps.indexOf(storedStep);
  if (index >= 0) return index;
  const known = (MAIL_ONBOARDING_STEPS as readonly string[]).indexOf(
    storedStep,
  );
  if (known <= 0 || storedStep === "complete") return 0;
  const lastVisible = visibleSteps.length - 1;
  const lastVisibleKnown = (MAIL_ONBOARDING_STEPS as readonly string[]).indexOf(
    visibleSteps[lastVisible] ?? "",
  );
  if (known > lastVisibleKnown) return Math.max(0, lastVisible);
  const next = visibleSteps.findIndex(
    (step) =>
      (MAIL_ONBOARDING_STEPS as readonly string[]).indexOf(step) > known,
  );
  return next < 0 ? Math.max(0, lastVisible) : next;
}
