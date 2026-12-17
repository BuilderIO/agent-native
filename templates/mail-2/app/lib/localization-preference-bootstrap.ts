import { LOCALE_STORAGE_KEY } from "@agent-native/core/client/i18n";

import { callAction } from "./mail-action-hooks";

export type SignInLocaleBootstrapResult =
  | "none"
  | "server-authoritative"
  | "pushed"
  | "failed";

function readStoredLocalePreference(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(LOCALE_STORAGE_KEY)?.trim();
    return value && value !== "system" ? value : null;
  } catch (error) {
    console.warn(
      "[mail-2] could not read the stored language choice",
      error instanceof Error ? error.name : "unknown",
    );
    return null;
  }
}

export function signInLocaleBootstrapNeeded(): boolean {
  if (!readStoredLocalePreference() || typeof document === "undefined")
    return false;
  try {
    const referrer = document.referrer;
    if (!referrer) return false;
    return /(?:^|\/)sign-?in\/?$/i.test(new URL(referrer).pathname);
  } catch (error) {
    console.warn(
      "[mail-2] could not read the sign-in referrer",
      error instanceof Error ? error.name : "unknown",
    );
    return false;
  }
}

export async function adoptStoredLocalePreference(): Promise<SignInLocaleBootstrapResult> {
  const stored = readStoredLocalePreference();
  if (!stored) return "none";
  try {
    const current = await callAction<{ locale: string }>(
      "get-localization-preference",
      undefined,
      { method: "GET" },
    );
    if (current.locale !== "system") return "server-authoritative";
    await callAction("set-localization-preference", { locale: stored });
    return "pushed";
  } catch (error) {
    console.warn("[mail-2] could not save the sign-in language choice", error);
    return "failed";
  }
}

export async function adoptStoredLocalePreferenceWithin(
  timeoutMs: number,
): Promise<SignInLocaleBootstrapResult | "timed-out"> {
  if (!signInLocaleBootstrapNeeded()) return "none";
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      adoptStoredLocalePreference(),
      new Promise<"timed-out">((resolve) => {
        timer = setTimeout(() => resolve("timed-out"), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
