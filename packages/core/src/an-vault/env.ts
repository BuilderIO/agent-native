export const AN_VAULT_ENV = {
  url: "AGENT_NATIVE_VAULT_URL",
  workspaceId: "AGENT_NATIVE_VAULT_WORKSPACE_ID",
  appId: "AGENT_NATIVE_VAULT_APP_ID",
  appKey: "AGENT_NATIVE_VAULT_APP_KEY",
  enrollmentCode: "AGENT_NATIVE_VAULT_ENROLLMENT_CODE",
  enrollToken: "AGENT_NATIVE_VAULT_ENROLL_TOKEN",
  branch: "AGENT_NATIVE_VAULT_BRANCH",
} as const;

/** `dispatch` → `__DISPATCH`, `my-app` → `__MY_APP`: the suffix of one app's credential vars. */
export function anVaultEnvSuffix(frameworkAppId: string): string {
  return `__${frameworkAppId.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`;
}

/** The env var names of one app's credential, as its runtime reads them. */
export function anVaultStaticEnvNames(frameworkAppId: string) {
  const suffix = anVaultEnvSuffix(frameworkAppId);
  return {
    workspaceId: `${AN_VAULT_ENV.workspaceId}${suffix}`,
    appId: `${AN_VAULT_ENV.appId}${suffix}`,
    appKey: `${AN_VAULT_ENV.appKey}${suffix}`,
    enrollmentCode: `${AN_VAULT_ENV.enrollmentCode}${suffix}`,
  };
}
