---
"@agent-native/core": patch
"@agent-native/toolkit": patch
"@agent-native/dispatch": patch
---

Polish Dispatch identity, members and Usage surfaces:

- A sign-in through the identity authority replaces an email-derived placeholder name with the display name the authority sends, so profiles and member lists show "Dave Buster" instead of a raw email.
- Avatar initials share one helper that reads names by word ("Dave Buster" → "DB") and an email's local part without its `+tag` or domain.
- App roles can declare `orgAdminsHaveAccess`; Dispatch does, so an unassigned org owner or admin reads "Full access" instead of "Not assigned" in the members list, and the server policy comes from the same flag.
- The Dispatch sidebar Usage button opens Settings › Usage, the same page as the account menu. Credit amounts on the Admin › Metrics chart axis stay on one line ("0 credits", not "0credits").
- The Builder credit panel on Settings › Usage shows its skeleton only while the balance is loading, and a failed read shows Retry at once instead of a skeleton through three retries.
- New app describes access in plain words ("All saved keys", "2 keys and 1 resource pack") instead of "all keys · no resources", and its access step scrolls as one panel within the viewport instead of clipping resource cards.
- A Builder-managed Dispatch workspace's account menu no longer offers Create organization.
