# Check audience

Highlight recipients added since the previous reply alongside external and lookalike checks on Reply All.

- Click **Check audience** in the Reply All compose bar before sending.
- MailCraft compares your current **To**, **Cc**, and **Bcc** lines against the previous message in the thread while surfacing external domains and lookalike addresses.
- Remove any unexpected recipient in one click from the inline strip, use **Undo remove** to restore it, or click **Close** / press **Esc** to dismiss the audit strip.

## Source and verification

Apply `changes.patch` to the pinned MailCraft `v0.17.1` revision (`6fb3439400eccf50ff2627dd4f4383fc1e433c46`). Open a multi-message thread, click **Reply All**, add a new external recipient or open a reply that added one, click **Check audience**, confirm added, external, and lookalike recipients are highlighted cleanly with one-click remove and undo, and press **Esc** to restore the stock compose bar.
