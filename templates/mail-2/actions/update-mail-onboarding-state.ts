import {
  defineAction,
  fail,
  type WriteReceipt,
} from "@agent-native/core/action";
import {
  compareAndSetAppState,
  readAppState,
} from "@agent-native/core/application-state";

import {
  applyMailOnboardingPatch,
  MAIL_ONBOARDING_CHECKLIST_ITEMS,
  MAIL_ONBOARDING_STATE_KEY,
  MAIL_ONBOARDING_STEPS,
  MailOnboardingPatchSchema,
  MailOnboardingStateSchema,
  sameMailOnboardingState,
} from "../shared/mail-onboarding-state.js";

const schema = MailOnboardingPatchSchema.describe(
  "A non-empty patch. Supply status, step, reminderDefaults, completedChecklistItems, or checklistAction.",
);

const MAX_COMPARE_ATTEMPTS = 4;

export default defineAction({
  description:
    "Save Mail first-run progress, reminder timing defaults, or Getting Started checklist state for the signed-in user; this does not change messages or connect accounts.",
  schema,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpTool: false, // changes an in-app setting
  run: async (patch) => {
    for (let attempt = 0; attempt < MAX_COMPARE_ATTEMPTS; attempt += 1) {
      const previous = await readAppState(MAIL_ONBOARDING_STATE_KEY);
      const current = parseStoredState(previous);
      const next = applyMailOnboardingPatch(
        current,
        patch,
        new Date().toISOString(),
      );

      if (current && sameMailOnboardingState(current, next)) {
        return {
          state: current,
          _receipt: receipt(
            false,
            true,
            "Mail onboarding state was already up to date.",
          ),
        };
      }

      const changed = await compareAndSetAppState(
        MAIL_ONBOARDING_STATE_KEY,
        previous,
        next,
      );
      if (!changed) continue;

      const persisted = parseStoredState(
        await readAppState(MAIL_ONBOARDING_STATE_KEY),
      );
      const verified =
        persisted !== null &&
        JSON.stringify(persisted) === JSON.stringify(next);
      if (!verified) {
        fail("Mail onboarding state did not persist as requested.", {
          errorCode: "mail_onboarding_write_unverified",
          statusCode: 503,
        });
      }

      return {
        state: persisted,
        _receipt: receipt(true, true, "Saved Mail onboarding state."),
      };
    }

    fail("Mail onboarding changed in another tab. Retry the update.", {
      errorCode: "mail_onboarding_state_conflict",
      statusCode: 503,
    });
  },
});

function parseStoredState(value: Record<string, unknown> | null) {
  if (value === null) return null;
  const parsed = MailOnboardingStateSchema.safeParse(value);
  if (!parsed.success) {
    fail("Saved Mail onboarding state is invalid and cannot be updated.", {
      errorCode: "mail_onboarding_state_invalid",
      statusCode: 503,
    });
  }
  return parsed.data;
}

function receipt(
  changed: boolean,
  verified: WriteReceipt["verified"],
  summary: string,
): WriteReceipt {
  return {
    changed,
    verified,
    summary,
    subject: MAIL_ONBOARDING_STATE_KEY,
    checks: [
      {
        id: "mail-onboarding-state",
        ok: verified === true,
        detail: `${MAIL_ONBOARDING_STEPS.length - 1} first-run screens and ${MAIL_ONBOARDING_CHECKLIST_ITEMS.length} persisted checklist items are supported.`,
      },
    ],
  };
}
