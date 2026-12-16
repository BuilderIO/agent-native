import { verifiedCacheOwner } from "./mail-connection-cache.js";

export const LAST_VERIFIED_SCOPE_STORAGE_KEY =
  "mail-2:last-verified-cache-scope";
const GENERATION_STAMP_STORAGE_KEY = "mail-2:last-verified-cache-generation";
const SIGN_OUT_GENERATION_STORAGE_KEY = "mail2.sign-out-generation";

export interface ProvisionalMailViewer {
  userId: string;
  orgId: string;
}

function currentSignOutGeneration(): string {
  return window.localStorage.getItem(SIGN_OUT_GENERATION_STORAGE_KEY) ?? "0";
}

export function bumpSignOutGeneration(): void {
  try {
    window.sessionStorage.removeItem(GENERATION_STAMP_STORAGE_KEY);
  } catch (error) {
    // coercion-ok: sign-out must continue when storage is blocked.
    console.warn("[mail-2] could not clear verified generation stamp", error);
  }
  try {
    window.localStorage.setItem(
      SIGN_OUT_GENERATION_STORAGE_KEY,
      `${Date.now()}:${Math.random().toString(36).slice(2)}`,
    );
  } catch (error) {
    // coercion-ok: sign-out must continue when storage is blocked.
    console.warn("[mail-2] could not bump sign-out generation", error);
  }
}

export function stampVerifiedGeneration(): void {
  try {
    window.sessionStorage.setItem(
      GENERATION_STAMP_STORAGE_KEY,
      currentSignOutGeneration(),
    );
  } catch (error) {
    // coercion-ok: an unstamped tab fails closed and waits for the session.
    console.warn("[mail-2] could not stamp verified generation", error);
  }
}

export function readProvisionalMailViewer(): ProvisionalMailViewer | null {
  try {
    const owner = verifiedCacheOwner();
    if (!owner) return null;
    const raw = window.sessionStorage.getItem(LAST_VERIFIED_SCOPE_STORAGE_KEY);
    if (raw === null) return null;
    const scope: unknown = JSON.parse(raw);
    if (!Array.isArray(scope) || scope.length !== 2) return null;
    const [userId, orgId] = scope;
    if (
      typeof userId !== "string" ||
      typeof orgId !== "string" ||
      userId.trim() !== owner ||
      !orgId.trim()
    )
      return null;
    if (
      window.sessionStorage.getItem(GENERATION_STAMP_STORAGE_KEY) !==
      currentSignOutGeneration()
    )
      return null;
    return { userId: owner, orgId: orgId.trim() };
  } catch {
    // coercion-ok: unreadable storage fails closed.
    return null;
  }
}
