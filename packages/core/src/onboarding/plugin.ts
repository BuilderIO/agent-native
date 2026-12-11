import {
  createError,
  deleteCookie,
  defineEventHandler,
  getCookie,
  getMethod,
  setCookie,
  getQuery,
  readBody,
  setResponseStatus,
  type H3Event,
} from "h3";

import { getAppConfig } from "../app-config/index.js";
import { appStateSessionIdForUser } from "../application-state/script-helpers.js";
import { appStateGet, appStatePut } from "../application-state/store.js";
import {
  getOrgContext,
  getOrgScopeResolutionError,
  hasForbiddenOrgScope,
  hasOrgScopeResolutionUnavailable,
} from "../org/context.js";
import { readBrowserSessionIdHeader } from "../server/agent-run-context.js";
import { readBuildFirstRunOnboardingMode } from "../server/first-run-onboarding-build-mode.js";
import {
  awaitBootstrap,
  getH3App,
  markDefaultPluginProvided,
} from "../server/framework-request-handler.js";
import { runWithRequestContext } from "../server/request-context.js";
import {
  FIRST_RUN_ONBOARDING_COMPLETED_KEY,
  FIRST_RUN_ONBOARDING_COOKIE,
  FIRST_RUN_ONBOARDING_ELIGIBLE_KEY,
} from "../shared/first-run-onboarding.js";
import { classifyTrackingFailure, track } from "../tracking/index.js";
import {
  getOnboardingRoleCategory,
  getOnboardingRoleTextForAnalytics,
  onboardingRoleSchema,
  type OnboardingRole,
} from "../user-profile/shared.js";
import {
  getUserProfile,
  updateUserOnboardingRole,
} from "../user-profile/store.js";
import { getOnboardingAppProfile } from "./app-profile.js";
import { registerDefaultOnboardingSteps } from "./default-steps.js";
import {
  SHARED_ONBOARDING_COOKIE,
  SHARED_ONBOARDING_COOKIE_MAX_AGE,
  decodeSharedOnboardingCookie,
  encodeSharedOnboardingCookie,
  hashOnboardingEmail,
} from "./shared-cookie.js";
import {
  getOnboardingStepStatuses,
  isValidOnboardingChecklistName,
  onboardingDismissedKey,
  onboardingOverrideKey,
  readOnboardingDismissed,
} from "./status.js";
import {
  DEFAULT_ONBOARDING_CHECKLIST,
  type OnboardingResolveContext,
  type OnboardingStepStatus,
} from "./types.js";

type NitroPluginDef = (nitroApp: any) => void | Promise<void>;

const ONBOARDING_PREFIX = "/_agent-native/onboarding";

export interface OnboardingPluginOptions {
  skipDefaultSteps?: boolean;
  appId?: string;
}

async function resolveOnboardingContext(
  event: H3Event,
): Promise<OnboardingResolveContext> {
  const { getSession } = await import("../server/auth.js");
  const session = await getSession(event);
  if (!session) return { sessionId: "local" };
  const orgContext = await getOrgContext(event);
  if (!orgContext.orgId && hasForbiddenOrgScope(event)) {
    throw createError({
      statusCode: 403,
      statusMessage: "Workspace membership required",
    });
  }
  if (!orgContext.orgId && hasOrgScopeResolutionUnavailable(event)) {
    throw (
      getOrgScopeResolutionError(event) ??
      createError({
        statusCode: 503,
        statusMessage: "Organization scope is unavailable. Please retry.",
      })
    );
  }
  return {
    sessionId: appStateSessionIdForUser(
      session.email,
      orgContext.orgId ?? null,
    ),
    userEmail: session.email,
    orgId: orgContext.orgId ?? null,
  };
}

/** `undefined` when the request names no checklist; `null` when the name is invalid. */
function readChecklistParam(event: H3Event): string | null | undefined {
  const raw = (getQuery(event) as Record<string, unknown>).checklist;
  if (raw === undefined) return undefined;
  if (typeof raw !== "string" || !isValidOnboardingChecklistName(raw)) {
    return null;
  }
  return raw;
}

function withOnboardingRequestContext<T>(
  context: OnboardingResolveContext,
  fn: () => T | Promise<T>,
): T | Promise<T> {
  return runWithRequestContext(
    {
      userEmail: context.userEmail,
      orgId: context.orgId ?? undefined,
    },
    fn,
  );
}

function roleTrackingProperties(role: OnboardingRole): {
  role: string;
  role_text?: string;
} {
  const roleText = getOnboardingRoleTextForAnalytics(role);
  return {
    role: getOnboardingRoleCategory(role),
    ...(roleText === undefined ? {} : { role_text: roleText }),
  };
}

function allRequiredComplete(statuses: OnboardingStepStatus[]): boolean {
  return statuses.filter((s) => s.required).every((s) => s.complete);
}

// A progress checklist has no required steps, so "required complete" would be
// vacuously true while steps are still open.
function allStepsComplete(statuses: OnboardingStepStatus[]): boolean {
  return statuses.length > 0 && statuses.every((s) => s.complete);
}

async function resolveSharedCompletionEnabled(): Promise<boolean> {
  if (!getAppConfig().onboarding.sharedCompletion.enabled) return false;
  const { sharedFirstPartyCookieDomainAttrs } =
    await import("../server/auth.js");
  if (sharedFirstPartyCookieDomainAttrs().domain) return true;
  console.warn(
    "[onboarding] ONBOARDING_SHARED_COMPLETION is on but COOKIE_DOMAIN is not set, so sibling apps cannot read the shared cookie. Shared onboarding is disabled.",
  );
  return false;
}

export function createOnboardingPlugin(
  options: OnboardingPluginOptions = {},
): NitroPluginDef {
  return async (nitroApp: any) => {
    markDefaultPluginProvided(nitroApp, "onboarding");
    await awaitBootstrap(nitroApp);

    const appProfile = getOnboardingAppProfile(options.appId);
    // An app-owned questionnaire must not inherit another app's setup answers.
    const sharedCompletionEnabled =
      readBuildFirstRunOnboardingMode() !== "app" &&
      (await resolveSharedCompletionEnabled());

    if (!options.skipDefaultSteps) {
      registerDefaultOnboardingSteps();
    }

    getH3App(nitroApp).use(
      `${ONBOARDING_PREFIX}/steps`,
      defineEventHandler(async (event: H3Event) => {
        const method = getMethod(event);
        const pathname = event.url?.pathname || "/";
        const trimmed = pathname.replace(/^\/+/, "").replace(/\/+$/, "");

        if (trimmed === "") {
          if (method !== "GET") {
            setResponseStatus(event, 405);
            return { error: "Method not allowed" };
          }
          const checklist = readChecklistParam(event);
          if (checklist === null) {
            setResponseStatus(event, 400);
            return { error: "Invalid checklist" };
          }
          const context = await resolveOnboardingContext(event);
          const query = getQuery(event) as Record<string, unknown>;
          const preview = query.preview === "1" || query.preview === 1;
          return withOnboardingRequestContext(context, () =>
            getOnboardingStepStatuses(context, { preview, checklist }),
          );
        }

        const [id, action] = trimmed.split("/");
        if (action === "complete") {
          if (method !== "POST") {
            setResponseStatus(event, 405);
            return { error: "Method not allowed" };
          }
          if (!id) {
            setResponseStatus(event, 400);
            return { error: "id required" };
          }
          const { sessionId } = await resolveOnboardingContext(event);
          await appStatePut(
            sessionId,
            onboardingOverrideKey(id),
            { complete: true },
            { requestSource: "agent" },
          );
          return { ok: true, id };
        }

        return;
      }),
    );

    getH3App(nitroApp).use(
      `${ONBOARDING_PREFIX}/dismiss`,
      defineEventHandler(async (event: H3Event) => {
        if (getMethod(event) !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const requested = readChecklistParam(event);
        if (requested === null) {
          setResponseStatus(event, 400);
          return { error: "Invalid checklist" };
        }
        const checklist = requested ?? DEFAULT_ONBOARDING_CHECKLIST;
        const { sessionId } = await resolveOnboardingContext(event);
        await appStatePut(
          sessionId,
          onboardingDismissedKey(checklist),
          { dismissed: true, at: new Date().toISOString() },
          { requestSource: "agent" },
        );
        return { ok: true };
      }),
    );

    getH3App(nitroApp).use(
      `${ONBOARDING_PREFIX}/reopen`,
      defineEventHandler(async (event: H3Event) => {
        if (getMethod(event) !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const requested = readChecklistParam(event);
        if (requested === null) {
          setResponseStatus(event, 400);
          return { error: "Invalid checklist" };
        }
        const checklist = requested ?? DEFAULT_ONBOARDING_CHECKLIST;
        const { sessionId } = await resolveOnboardingContext(event);
        await appStatePut(
          sessionId,
          onboardingDismissedKey(checklist),
          { dismissed: false, at: new Date().toISOString() },
          { requestSource: "agent" },
        );
        return { ok: true };
      }),
    );

    getH3App(nitroApp).use(
      `${ONBOARDING_PREFIX}/dismissed`,
      defineEventHandler(async (event: H3Event) => {
        if (getMethod(event) !== "GET") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const checklist = readChecklistParam(event);
        if (checklist === null) {
          setResponseStatus(event, 400);
          return { error: "Invalid checklist" };
        }
        const context = await resolveOnboardingContext(event);
        return withOnboardingRequestContext(context, async () => {
          const [statuses, dismissed] = await Promise.all([
            getOnboardingStepStatuses(context, { checklist }),
            readOnboardingDismissed(context.sessionId, checklist),
          ]);
          return {
            dismissed,
            allComplete:
              checklist === undefined
                ? allRequiredComplete(statuses)
                : allStepsComplete(statuses),
          };
        });
      }),
    );

    getH3App(nitroApp).use(
      `${ONBOARDING_PREFIX}/profile`,
      defineEventHandler(async (event: H3Event) => {
        if (getMethod(event) !== "GET") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        return appProfile;
      }),
    );

    getH3App(nitroApp).use(
      `${ONBOARDING_PREFIX}/summary`,
      defineEventHandler(async (event: H3Event) => {
        if (getMethod(event) !== "GET") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const checklist = readChecklistParam(event);
        if (checklist === null) {
          setResponseStatus(event, 400);
          return { error: "Invalid checklist" };
        }
        const context = await resolveOnboardingContext(event);
        const query = getQuery(event) as Record<string, unknown>;
        const preview = query.preview === "1" || query.preview === 1;
        return withOnboardingRequestContext(context, async () => {
          const [steps, dismissed] = await Promise.all([
            getOnboardingStepStatuses(context, { preview, checklist }),
            readOnboardingDismissed(
              context.sessionId,
              checklist ?? DEFAULT_ONBOARDING_CHECKLIST,
            ),
          ]);
          return {
            steps,
            dismissed,
            profile: appProfile,
          };
        });
      }),
    );

    getH3App(nitroApp).use(
      `${ONBOARDING_PREFIX}/first-run/status`,
      defineEventHandler(async (event: H3Event) => {
        if (getMethod(event) !== "GET") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        if (getCookie(event, FIRST_RUN_ONBOARDING_COOKIE) !== "1") {
          return { firstRun: false };
        }
        const context = await resolveOnboardingContext(event);
        if (!context.userEmail) return { firstRun: false };
        const userEmail = context.userEmail;
        const { cookieDomainAttrs, crossSiteCookieAttrs } =
          await import("../server/auth.js");

        return withOnboardingRequestContext(context, async () => {
          const completed = await appStateGet(
            context.sessionId,
            FIRST_RUN_ONBOARDING_COMPLETED_KEY,
          );
          if (completed?.completed === true) {
            deleteCookie(event, FIRST_RUN_ONBOARDING_COOKIE, {
              ...crossSiteCookieAttrs(event),
              ...cookieDomainAttrs(),
              path: "/",
            });
            return { firstRun: false };
          }

          // Signup alone is not enough to qualify. Resolve the real org path
          // first so invite/domain members cannot race this check before their
          // existing membership is visible, while a true first user causes the
          // default org to be created and marked eligible.
          const orgContext = await getOrgContext(event);
          const eligible = await appStateGet(
            context.sessionId,
            FIRST_RUN_ONBOARDING_ELIGIBLE_KEY,
          );
          const firstRun =
            orgContext.orgId !== null && eligible?.orgId === orgContext.orgId;
          if (!firstRun) {
            deleteCookie(event, FIRST_RUN_ONBOARDING_COOKIE, {
              ...crossSiteCookieAttrs(event),
              ...cookieDomainAttrs(),
              path: "/",
            });
            return { firstRun };
          }

          if (sharedCompletionEnabled) {
            const decoded = decodeSharedOnboardingCookie(
              getCookie(event, SHARED_ONBOARDING_COOKIE),
            );
            if (
              decoded &&
              decoded.emailHash === hashOnboardingEmail(userEmail)
            ) {
              if (decoded.role) {
                const profile = await getUserProfile(userEmail);
                if (!profile.onboardingRole) {
                  await updateUserOnboardingRole(userEmail, decoded.role);
                }
              }
              await appStatePut(
                context.sessionId,
                FIRST_RUN_ONBOARDING_COMPLETED_KEY,
                {
                  completed: true,
                  at: new Date().toISOString(),
                  source: "shared-cookie",
                },
                { requestSource: "agent" },
              );
              track(
                "onboarding_first_run_adopted",
                {
                  flow: "first_run",
                  source: "shared_cookie",
                  ...(decoded.role
                    ? roleTrackingProperties(decoded.role)
                    : { role: null }),
                },
                { userId: userEmail },
              );
              deleteCookie(event, FIRST_RUN_ONBOARDING_COOKIE, {
                ...crossSiteCookieAttrs(event),
                ...cookieDomainAttrs(),
                path: "/",
              });
              return { firstRun: false };
            }
          }

          return { firstRun };
        });
      }),
    );

    getH3App(nitroApp).use(
      `${ONBOARDING_PREFIX}/first-run/role`,
      defineEventHandler(async (event: H3Event) => {
        if (getMethod(event) !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const context = await resolveOnboardingContext(event);
        if (!context.userEmail) {
          setResponseStatus(event, 401);
          return { error: "Authentication required" };
        }
        const body = (await readBody(event)) as { role?: unknown } | null;
        const parsed = onboardingRoleSchema.safeParse(body?.role);
        if (!parsed.success) {
          setResponseStatus(event, 400);
          return { error: "Invalid onboarding role" };
        }
        const roleCategory = getOnboardingRoleCategory(parsed.data);

        return withOnboardingRequestContext(context, async () => {
          const sessionId = readBrowserSessionIdHeader(event);
          const trackingSource = {
            userId: context.userEmail!,
            ...(sessionId ? { sessionId } : {}),
          };
          try {
            const savedRole = await updateUserOnboardingRole(
              context.userEmail!,
              parsed.data,
            );
            track(
              "onboarding.role_selected",
              {
                flow: "first_run",
                step_id: "role",
                ...roleTrackingProperties(parsed.data),
                outcome: "success",
              },
              trackingSource,
            );
            return { ok: true, role: savedRole };
          } catch (error) {
            track(
              "onboarding_role_save_failed",
              {
                flow: "first_run",
                step_id: "role",
                role: roleCategory,
                failure_type: classifyTrackingFailure(error),
              },
              trackingSource,
            );
            throw error;
          }
        });
      }),
    );

    getH3App(nitroApp).use(
      `${ONBOARDING_PREFIX}/first-run/complete`,
      defineEventHandler(async (event: H3Event) => {
        if (getMethod(event) !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const context = await resolveOnboardingContext(event);
        if (!context.userEmail) {
          setResponseStatus(event, 401);
          return { error: "Authentication required" };
        }
        if (readBuildFirstRunOnboardingMode() === "app") {
          const input: unknown = await readBody(event);
          const expected = input && typeof input === "object" ? input : {};
          const orgContext = await getOrgContext(event);
          const eligible = await appStateGet(
            context.sessionId,
            FIRST_RUN_ONBOARDING_ELIGIBLE_KEY,
          );
          if (
            !("expectedOrgId" in expected) ||
            !("expectedUserEmail" in expected) ||
            typeof expected.expectedUserEmail !== "string" ||
            expected.expectedUserEmail.trim().toLowerCase() !==
              context.userEmail.trim().toLowerCase() ||
            expected.expectedOrgId !== orgContext.orgId ||
            !orgContext.orgId ||
            eligible?.orgId !== orgContext.orgId
          ) {
            setResponseStatus(event, 409);
            return { error: "Workspace context changed. Reload setup." };
          }
        }
        const {
          cookieDomainAttrs,
          crossSiteCookieAttrs,
          isHttpsRequest,
          sharedFirstPartyCookieDomainAttrs,
        } = await import("../server/auth.js");
        await appStatePut(
          context.sessionId,
          FIRST_RUN_ONBOARDING_COMPLETED_KEY,
          { completed: true, at: new Date().toISOString() },
          { requestSource: "agent" },
        );
        deleteCookie(event, FIRST_RUN_ONBOARDING_COOKIE, {
          ...crossSiteCookieAttrs(event),
          ...cookieDomainAttrs(),
          path: "/",
        });
        if (sharedCompletionEnabled) {
          const role = await getUserProfile(context.userEmail).then(
            (profile) => profile.onboardingRole ?? null,
            // coercion-ok: the shared cookie is best-effort. A failed profile
            // read still shares the completion and only drops the role; the
            // sibling app then leaves its own role unset.
            () => null,
          );
          setCookie(
            event,
            SHARED_ONBOARDING_COOKIE,
            encodeSharedOnboardingCookie({ role, email: context.userEmail }),
            {
              ...sharedFirstPartyCookieDomainAttrs(),
              path: "/",
              httpOnly: true,
              sameSite: "lax",
              secure: isHttpsRequest(event),
              maxAge: SHARED_ONBOARDING_COOKIE_MAX_AGE,
            },
          );
        }
        return { ok: true };
      }),
    );
  };
}

export const defaultOnboardingPlugin: NitroPluginDef = createOnboardingPlugin();
