# Mailspring source

Mailspring in the Store is an unofficial build of the open-source [Mailspring](https://github.com/Foundry376/Mailspring)
mail client. It is not made, endorsed or supported by its authors. "Mailspring" is the name of that project and
is used here only to say which program this is.

Mailspring and its sync engine are licensed under the GNU General Public License version 3 (the `LICENSE` file in
this folder). The reviewed patch and the extensions in this folder are licensed the same way, as modified
versions of Mailspring.

- Upstream app: https://github.com/Foundry376/Mailspring
- Pinned revision: `4de23b01338843c07615238d12de1931ff54680c` (1.26.2)
- Upstream sync engine, Mailspring-Sync: https://github.com/Foundry376/Mailspring-Sync
- Pinned engine revision: `5396658b17cf45ec5ab14a62c51527ea894f2c5e`. The engine is the prebuilt binary the pinned
  app downloads for that revision. Agent-Native checks its sha256 and its macOS code signature before opening it.
  Its source is at the revision above. The libraries it vendors keep their own licenses.
- Changes: `001-standalone.patch` in this folder, and the `keyboard-triage`, `mailspring-smart-followups`, `mailspring-check-recipients` and `mailspring-split-inbox` unified mod packages (`mod.json`, `README.md`, `changes.patch`, `assets/`), whose extension trees Agent-Native materializes into your Mailspring profile only while each mod is on.

Agent-Native does not ship a Mailspring binary. Get fetches the pinned revision, checks the patch against a
recorded sha256, applies it, builds on your Mac and keeps the editable source on your disk. Everything needed to
rebuild what runs is this folder plus the pinned upstream revisions. This repository and its issue tracker are the
contact for a source request.

## What the patch changes

- Removes Mailspring's own Google and Microsoft sign-in identities and its client secret. Gmail and Microsoft 365
  sign-in need OAuth client IDs that this build does not have, so only the environment variables `MS_GMAIL_CLIENT_ID`,
  `MS_GMAIL_CLIENT_SECRET` and `MS_O365_CLIENT_ID` can turn them on, and the Store sets none. IMAP and SMTP sign-in
  work without any.
- Starts at the account chooser and skips the paid-plan upsell.
- Turns off crash reporting (the crash uploader and its dump folder) and the in-app update feed.
- Adding an account checks IMAP and SMTP sign-in only. Upstream's default check also sends a real "Mailspring SMTP
  Test Email" to the account's own address.
- Never registers Mailspring as a login item or as the `mailspring:` link handler on macOS. Upstream does both on
  first run, under the shared `Electron` identity.
- Hides the "running in dev mode" notice. The Store runs the source build in dev mode on purpose because it compiles
  from source on your Mac.

## Read-only mail assistant

Off by default. When you turn it on, each launch starts the built-in local MCP server on a fresh loopback port with a
new token and read-only access. Agent-Native's server holds the token, sends it only to a listener owned by the Mailspring
process it started, and allows only the selected-threads tool added by the standalone patch. The tool reads the current
selection in the main window and applies Mailspring’s account and folder restrictions.
