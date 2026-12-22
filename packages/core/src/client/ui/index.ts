export {
  buildErrorReportTemplate,
  buildGitHubIssueUrl,
  type ErrorReportDebugItem,
  type ErrorReportTemplateOptions,
} from "../error-reporting.js";
export { getClientSurface, type ClientSurface } from "../client-surface.js";
export {
  applyEmbeddedThemeUpdate,
  buildEmbeddedThemeUpdate,
  EMBEDDED_THEME_CHANGE_EVENT,
  EMBEDDED_THEME_UPDATE_MESSAGE,
  URL_COLOR_SCHEME_PARAM,
  getThemeInitScript,
  getUrlColorSchemeOverride,
  isTrustedEmbeddedThemeMessage,
  parseEmbeddedThemeUpdate,
  themeInitScript,
  themeStorageKeyForApp,
  type EmbeddedThemeUpdate,
  type NormalizedEmbeddedThemeUpdate,
  type ResolvedTheme,
  type ThemePreference,
} from "../theme.js";
export {
  APPEARANCE_PRESETS,
  applyAppearance,
  getStoredAppearance,
  useAppearance,
  useAppearanceSync,
  type AppearancePresetId,
} from "../appearance.js";
export {
  resolveThemeFamilyConfig,
  resolveThemeFamilyPreference,
  type ResolvedThemeFamilyConfig,
  type ThemeFamilyConfig,
} from "../../appearance/theme-family.js";
export {
  applyThemeFamily,
  readStoredThemeFamily,
  THEME_FAMILY_CHANGE_EVENT,
  useThemeFamily,
  type StoredThemeFamily,
  type ThemeFamily,
  type ThemeFamilyApplyResult,
  type ThemeFamilyHook,
  type ThemeFamilyStorageStatus,
} from "../theme-family.js";
