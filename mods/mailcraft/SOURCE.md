# MailCraft source

The MailCraft web editor built with this base patch is a modified build of the
open-source [MailCraft](https://github.com/UCSLabs/mailcraft) mail client
(`v0.19.0`, commit `04be4d35179ec6f015729dfd952b5d5ad43f08c3`).

MailCraft is dual-licensed under the MIT License or the Apache License, Version
2.0 (`MIT OR Apache-2.0`). The local patch in this folder is licensed under
`MIT OR Apache-2.0` as well, retaining upstream `LICENSE-MIT`, `LICENSE-APACHE`,
`NOTICE`, `ATTRIBUTION.md`, and the `craft-fonts` notices.

- Upstream app: https://github.com/UCSLabs/mailcraft
- Pinned release: `v0.19.0`
- Pinned revision: `04be4d35179ec6f015729dfd952b5d5ad43f08c3`
- Base patches: `001-save-mailbox-web.patch`, `002-account-identity.patch`

## What `001-save-mailbox-web.patch` changes

- Routes both `file.save` (**Save Mailbox**) and `file.saveAs` (**Save Mailbox
  As**) without a `path` directly through the browser download handler when
  `services.download` is available (even when `services.persist` is also set
  for browser storage), without changing native or script `file.saveAs`
  behavior when `services.download` is absent.
- Saves every changed open compose draft to Drafts before exporting so recent
  edits, recipients, and attachments are included in the `.mailcraft` file; if
  saving any open draft fails, stops before download and shows a fixed status
  sentence.
- Checks the same open limits enforced by `read_mailbox` in the web edition
  (`250,000` items and `1 GiB` parsed/serialized bytes) before starting a
  download, refusing oversized mailboxes with a fixed sentence, and hands the
  serialized `.mailcraft` bytes directly to `services.download` without
  base64 encoding or decoding.
- Never marks the mailbox clean (`session.dirty` stays set) and never claims
  the file was saved or downloaded when the browser save dialog result is
  unknown; reports only a neutral handoff sentence on handoff and fixed static
  sentences on failure in `crates/ui-egui/src/files.rs` and
  `crates/ui-egui/src/backstage.rs` so mail subjects, bodies, and personal
  paths never appear in status messages.
- Adds unit tests (`crates/ui-egui/src/files/save_mailbox_tests.rs`) covering
  open-draft saving (text, recipients, attachment bytes), full mailbox
  round-trip (messages, drafts, attachments, folders, contacts, rules,
  calendar events and tasks), item and byte open-limit enforcement before
  download, draft-save failure and download failure status handling without
  content/path leakage, and unchanged native/script `file.saveAs` refusal
  without `path`.

## What `002-account-identity.patch` changes

Add Account leaves the sender name empty unless the new account supplies one.
The account card then shows the email address and takes avatar initials from
its local part. A typed or provider-supplied name still takes precedence.
