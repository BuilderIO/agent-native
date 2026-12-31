import { useT } from "@agent-native/core/client/i18n";
import { useCallback } from "react";

const METHOD_KEYS: Record<string, string> = {
  oauth: "agentChat.credentials.method.oauth",
  "api-key": "agentChat.credentials.method.apiKey",
  pat: "agentChat.credentials.method.pat",
  "bot-token": "agentChat.credentials.method.botToken",
  basic: "agentChat.credentials.method.basic",
  "service-account": "agentChat.credentials.method.serviceAccount",
  "client-credentials": "agentChat.credentials.method.clientCredentials",
  "oauth-client": "agentChat.credentials.method.oauthClient",
  none: "agentChat.credentials.method.none",
};

export interface CredentialLabelSource {
  provider?: string;
  providerLabel?: string;
  method?: string;
  secretScope?: string;
}

/** "your HubSpot OAuth", "the organization's Stripe API key". */
export function useCredentialLabel(): (
  source: CredentialLabelSource,
) => string {
  const t = useT();
  return useCallback(
    (source) => {
      const provider = source.providerLabel ?? source.provider ?? "";
      const methodKey = source.method ? METHOD_KEYS[source.method] : undefined;
      const credential = methodKey
        ? t("agentChat.credentials.providerMethod", {
            provider,
            method: t(methodKey),
          }).trim()
        : provider;
      if (source.secretScope === "user") {
        return t("agentChat.credentials.ownedByUser", { credential });
      }
      if (source.secretScope === "org") {
        return t("agentChat.credentials.ownedByOrg", { credential });
      }
      return credential;
    },
    [t],
  );
}

export function credentialMethodLabelKey(method: string): string | undefined {
  return METHOD_KEYS[method];
}
