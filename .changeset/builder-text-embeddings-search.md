---
"@agent-native/core": minor
---

Meaning search embeds with Builder's text model, `builder-text-embedding` (OpenAI `text-embedding-3-small` at 1,024 dimensions), instead of its multimodal Voyage model, when an organization uses Builder's gateway. `createBuilderTextEmbeddingFamily()` makes that family, and `readEmbeddingFamilyAvailability`, `availableEmbeddingFamilies` and `resolveDefaultEmbeddingFamily` take `{ textOnly: true }` to pick it; without it they still return the multimodal family, so callers that embed images are unchanged. The text model's similarity floor is 0.22, measured on the question-search eval's invented pages, and it indexes up to 20 calls a minute per key, on a budget of its own, where the multimodal model allows 2. Its vectors don't match the multimodal model's, so an app's pages need embedding again: add another `semanticSearchMigration()`, as Content does here. The gateway must serve `builder-text-embedding` (BuilderIO/ai-services#7315) before this ships.
