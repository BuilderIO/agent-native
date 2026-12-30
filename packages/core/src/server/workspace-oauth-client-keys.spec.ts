import { describe, expect, it } from "vitest";

import { WORKSPACE_OAUTH_CLIENT_KEY_PAIRS } from "./workspace-oauth-client-keys.js";
import { WORKSPACE_PROVIDER_OAUTH_PROVIDERS } from "./workspace-provider-oauth.js";

describe("workspace OAuth client key pairs", () => {
  it("names a client for every workspace OAuth provider", () => {
    expect(Object.keys(WORKSPACE_OAUTH_CLIENT_KEY_PAIRS).sort()).toEqual(
      [...WORKSPACE_PROVIDER_OAUTH_PROVIDERS].sort(),
    );
  });

  it("tries each provider's dedicated client before its general one", () => {
    expect(WORKSPACE_OAUTH_CLIENT_KEY_PAIRS).toEqual({
      figma: [["FIGMA_CLIENT_ID", "FIGMA_CLIENT_SECRET"]],
      gmail: [["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]],
      google_calendar: [["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]],
      google_docs: [["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]],
      google_drive: [["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]],
      bigquery: [["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]],
      google_sheets: [["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]],
      google_slides: [["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]],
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
      jira: [["JIRA_CLIENT_ID", "JIRA_CLIENT_SECRET"]],
      sentry: [["SENTRY_CLIENT_ID", "SENTRY_CLIENT_SECRET"]],
      notion: [["NOTION_CLIENT_ID", "NOTION_CLIENT_SECRET"]],
      sigma: [["SIGMA_CLIENT_ID", "SIGMA_CLIENT_SECRET"]],
      slack: [["SLACK_CLIENT_ID", "SLACK_CLIENT_SECRET"]],
      zoom: [["ZOOM_CLIENT_ID", "ZOOM_CLIENT_SECRET"]],
    });
  });
});
