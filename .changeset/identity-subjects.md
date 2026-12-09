---
"@agent-native/core": patch
---

Key user-scoped secrets by a random per-user `subject_id` instead of the user's email, so a new account that later holds an old address starts with no secrets. A data migration gives every existing user a subject and moves their email-keyed secrets onto it. Email changes move the subject, and leaving the whole workspace deletes it with the user's secrets.
