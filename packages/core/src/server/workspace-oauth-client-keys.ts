import type { GenericWorkspaceOAuthProvider } from "./workspace-provider-oauth.js";

type ClientKeyPairs = ReadonlyArray<readonly [string, string]>;

const GOOGLE: ClientKeyPairs = [["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]];

function own(prefix: string): ClientKeyPairs {
  return [[`${prefix}_CLIENT_ID`, `${prefix}_CLIENT_SECRET`]];
}

/** Each workspace OAuth provider's client id and secret names, tried in order. */
export const WORKSPACE_OAUTH_CLIENT_KEY_PAIRS: Readonly<
  Record<GenericWorkspaceOAuthProvider, ClientKeyPairs>
> = {
  figma: own("FIGMA"),
  gmail: GOOGLE,
  google_calendar: GOOGLE,
  google_docs: GOOGLE,
  google_drive: GOOGLE,
  bigquery: GOOGLE,
  google_sheets: GOOGLE,
  google_slides: GOOGLE,
  github: [
    ["GITHUB_INTEGRATION_CLIENT_ID", "GITHUB_INTEGRATION_CLIENT_SECRET"],
    ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"],
  ],
  hubspot: [
    ["HUBSPOT_INTEGRATION_CLIENT_ID", "HUBSPOT_INTEGRATION_CLIENT_SECRET"],
    ["HUBSPOT_CLIENT_ID", "HUBSPOT_CLIENT_SECRET"],
  ],
  salesforce: [
    [
      "SALESFORCE_INTEGRATION_CLIENT_ID",
      "SALESFORCE_INTEGRATION_CLIENT_SECRET",
    ],
    ["SALESFORCE_CLIENT_ID", "SALESFORCE_CLIENT_SECRET"],
    ["SALESFORCE_CONSUMER_KEY", "SALESFORCE_CONSUMER_SECRET"],
  ],
  jira: own("JIRA"),
  sentry: own("SENTRY"),
  notion: own("NOTION"),
  sigma: own("SIGMA"),
  slack: own("SLACK"),
  zoom: own("ZOOM"),
};
