// Offscreen previews share the regular pool. Only visible frames may use
// the extra slots. Keep source loading and parsing in step with admission.
export const OVERVIEW_LIVE_SCREEN_BUDGET = 32;
export const OVERVIEW_STATIC_PREVIEW_BUDGET = 64;
export const OVERVIEW_VISIBLE_PREVIEW_LIMIT = 128;
export const OVERVIEW_SOURCE_LIMIT =
  OVERVIEW_LIVE_SCREEN_BUDGET + OVERVIEW_VISIBLE_PREVIEW_LIMIT;
