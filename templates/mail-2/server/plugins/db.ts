import { registerIdentityColumns } from "@agent-native/core/org";

import { ensureMail2Database } from "../lib/mail2-database.js";

registerIdentityColumns([
  {
    table: "mods",
    column: "author_email",
    emailChange: "rekey",
    offboard: "retain",
    orgScope: { column: "workspace_id" },
    reason:
      "The author owns private drafts and is accountable for store listings.",
  },
  {
    table: "mod_verifications",
    column: "reviewer_email",
    emailChange: "retain",
    offboard: "retain",
    reason: "The moderator is recorded for the version's security audit.",
  },
  {
    table: "mod_installs",
    column: "installer_email",
    emailChange: "rekey",
    offboard: "delete",
    orgScope: { column: "workspace_id" },
    reason: "Installations and mod data belong to the current user.",
  },
  {
    table: "mod_install_events",
    column: "installer_email",
    emailChange: "rekey",
    offboard: "delete",
    orgScope: { column: "workspace_id" },
    reason: "Install history belongs to the current user.",
  },
  {
    table: "mail2_sync_accounts",
    column: "owner_email",
    emailChange: "rekey",
    offboard: "delete",
    reason: "The member owns the cached mailbox metadata and its sync cursor.",
  },
  {
    table: "mail2_sync_accounts",
    column: "account_email",
    emailChange: "retain",
    offboard: "retain",
    reason: "The connected provider mailbox identity is not the app member.",
  },
  {
    table: "mail2_inbox_threads",
    column: "owner_email",
    emailChange: "rekey",
    offboard: "delete",
    reason:
      "Cached mailbox metadata is scoped to the member who authorized it.",
  },
  {
    table: "mail2_inbox_threads",
    column: "account_email",
    emailChange: "retain",
    offboard: "retain",
    reason: "The connected provider mailbox identity is not the app member.",
  },
  {
    table: "mail2_inbox_threads",
    column: "from_email",
    emailChange: "retain",
    offboard: "retain",
    reason: "The sender address comes from provider message metadata.",
  },
  {
    table: "mail2_thread_messages",
    column: "owner_email",
    emailChange: "rekey",
    offboard: "delete",
    reason:
      "Message metadata is cached for the member who authorized the inbox.",
  },
  {
    table: "mail2_thread_messages",
    column: "account_email",
    emailChange: "retain",
    offboard: "retain",
    reason: "The connected provider mailbox identity is not the app member.",
  },
  {
    table: "mail2_thread_messages",
    column: "from_email",
    emailChange: "retain",
    offboard: "retain",
    reason: "The sender address comes from provider message metadata.",
  },
  {
    table: "mail2_gmail_call_counts_by_owner",
    column: "owner_email",
    emailChange: "rekey",
    offboard: "delete",
    reason: "Gmail call counts belong to the member who made the calls.",
  },
  {
    table: "mail2_gmail_call_counts_by_owner",
    column: "account_email",
    emailChange: "retain",
    offboard: "retain",
    reason: "The connected provider mailbox identity is not the app member.",
  },
  {
    table: "mail2_gmail_outbox",
    column: "owner_email",
    emailChange: "rekey",
    offboard: "delete",
    reason: "Pending Gmail operations belong to the member who queued them.",
  },
  {
    table: "mail2_gmail_outbox",
    column: "account_email",
    emailChange: "retain",
    offboard: "retain",
    reason: "The connected provider mailbox identity is not the app member.",
  },
]);

export default ensureMail2Database;
