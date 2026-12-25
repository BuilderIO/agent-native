# MailCraft source

The MailCraft web editor built with this base patch is a modified build of the
open-source [MailCraft](https://github.com/UCSLabs/mailcraft) mail client
(`v0.17.1`, commit `6fb3439400eccf50ff2627dd4f4383fc1e433c46`).

MailCraft is dual-licensed under the MIT License or the Apache License, Version
2.0 (`MIT OR Apache-2.0`). The local patch in this folder is licensed under
`MIT OR Apache-2.0` as well, retaining upstream `LICENSE-MIT`, `LICENSE-APACHE`,
`NOTICE`, `ATTRIBUTION.md`, and the `craft-fonts` notices.

- Upstream app: https://github.com/UCSLabs/mailcraft
- Pinned release: `v0.17.1`
- Pinned revision: `6fb3439400eccf50ff2627dd4f4383fc1e433c46`
- Base patch: `001-save-mailbox-web.patch`

## What `001-save-mailbox-web.patch` changes

- Allows `file.saveAs` (`Save Mailbox As`) to run without a `path` parameter in
  the web edition by returning one self-contained `.mailcraft` file's bytes as
  base64 `data` (`copy: true`) without marking the mailbox clean.
- Routes `file.save` (`Save Mailbox`) in the web edition through the normal
  browser download path when `services.download` is available (even when
  `services.persist` is also set for browser localStorage), so both **Save
  Mailbox** and **Save Mailbox As** trigger Desktop's native save dialog.
- Surfaces download and command errors in the status bar instead of silently
  discarding them (`crates/ui-egui/src/backstage.rs` and
  `crates/ui-egui/src/files.rs`), keeps `session.dirty` set on cancelled or
  failed saves, and never writes mail contents into error or status messages.
- Adds unit tests (`crates/ui-egui/src/files/save_mailbox_tests.rs`) verifying
  that both `file.save` and `file.saveAs` produce a `.mailcraft` download that
  reopens in MailCraft with the exact same messages, that failed/cancelled web
  saves stay dirty and report the error without leaking mail content, and that
  both existing Store mods (`mailcraft-split-inbox`, `mailcraft-check-audience`)
  apply cleanly on top and reverse cleanly.
