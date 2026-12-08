---
"@agent-native/core": patch
---

The Twitter/X provider in the provider API catalog calls TwitterAPI.io (`https://api.twitterapi.io`) again, sending `TWITTER_BEARER_TOKEN` in its `X-API-Key` header, since the Analytics data source now saves a TwitterAPI.io API key under that name. Key placeholders for `TWITTER_BEARER_TOKEN` now go only to `https://api.twitterapi.io`, not X's own API.
