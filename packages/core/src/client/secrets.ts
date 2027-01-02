import { agentNativePath } from "./api-path.js";

export type SecretSource = "personal" | "workspace" | "vault";

export interface SecretStatus {
  key: string;
  label: string;
  description?: string;
  docsUrl?: string;
  scope: "user" | "workspace" | "org";
  kind: "api-key" | "oauth";
  required: boolean;
  /**
   * "set" = a value is in effect; "unset" = not configured; "invalid" = the
   * provider rejected the value in effect, which is still rendered like a set
   * one so it can be rotated or removed; "unknown" = the credential store
   * could not be read; "unreadable" = a value is saved but this deployment
   * can't decrypt it.
   */
  status: "set" | "unset" | "invalid" | "unknown" | "unreadable";
  /** How the credential authenticates, e.g. "oauth" or "api-key". */
  method?: string;
  /** Whose value is in effect: the caller's own, or the organization's. */
  secretScope?: "user" | "org";
  /** When the provider last rejected the value in effect (ms). */
  rejectedAt?: number;
  source?: SecretSource;
  managedHere?: boolean;
  overrides?: "vault" | "workspace";
  /** The value `overrides` names is the active organization's own. */
  orgChoosable?: true;
  /**
   * Saved personally, but the organization's value answers instead: by the
   * caller's choice, or because the organization restricts personal keys.
   */
  personalUnused?: "choice" | "policy";
  last4?: string;
  updatedAt?: number;
  oauthProvider?: string;
  oauthConnectUrl?: string;
  error?: string;
}

export async function listRegisteredSecrets(
  options: {
    signal?: AbortSignal;
  } = {},
): Promise<SecretStatus[]> {
  const response = await fetch(agentNativePath("/_agent-native/secrets"), {
    credentials: "same-origin",
    ...(options.signal ? { signal: options.signal } : {}),
  });
  if (!response.ok) {
    throw new Error(`Failed to load secrets (${response.status})`);
  }
  const secrets: unknown = await response.json();
  if (!Array.isArray(secrets)) {
    throw new Error("Invalid registered secrets response");
  }
  return secrets as SecretStatus[];
}
