---
"@agent-native/core": patch
---

Google Sheets requests now use only the caller's own Sheets connection, so one member's connection no longer writes other members' exports into their Drive. Providers marked `ownerBoundOAuth` in the connection catalog (Google Sheets and BigQuery) resolve another member's OAuth connection for nobody but its owner, even when it is shared with the organization. Every other provider still allows a shared single-user OAuth connection.
