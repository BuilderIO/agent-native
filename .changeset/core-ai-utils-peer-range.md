---
"@agent-native/core": patch
---

Core's optional `@builder.io/ai-utils` peer now accepts any version from 0.84.0 up. Before, `^0.84.0` matched only 0.84.x, so npm refused to install core next to current ai-utils releases.
