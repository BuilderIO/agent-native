import {
  createProviderApiRuntime,
  listProviderApiIdsForTemplateUse,
  type ProviderApiDocsOptions,
  type ProviderApiId,
  type ProviderApiMethod,
  type ProviderApiRequestArgs,
} from "@agent-native/core/provider-api";
import { getCredentialContext } from "@agent-native/core/server";

export const MAIL_APP_ID = "mail";
export const MAIL_PROVIDER_API_IDS = listProviderApiIdsForTemplateUse(
  "mail",
) as [ProviderApiId, ...ProviderApiId[]];
export type MailProviderApiId = ProviderApiId;
export type { ProviderApiMethod, ProviderApiRequestArgs };

const runtime = createProviderApiRuntime({
  appId: MAIL_APP_ID,
  providerIds: MAIL_PROVIDER_API_IDS,
  localCredentialSource: `${MAIL_APP_ID}_local`,
  getCredentialContext: () => {
    const ctx = getCredentialContext();
    if (!ctx) {
      throw new Error(
        "Mail provider API requests require an authenticated request context.",
      );
    }
    return ctx;
  },
});

export function getMailProviderApiRuntime() {
  return runtime;
}

export function listProviderApiCatalog(provider?: MailProviderApiId) {
  return runtime.listCatalog(provider);
}

export function fetchProviderApiDocs(
  options: ProviderApiDocsOptions & { provider: MailProviderApiId },
) {
  return runtime.fetchDocs(options);
}

export function executeProviderApiRequest(args: ProviderApiRequestArgs) {
  return runtime.executeRequest(args);
}
