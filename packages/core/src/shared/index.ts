export { parseAgentChatReferences } from "./agent-chat-references.js";
export {
  agentChat,
  type AgentChatMessage,
  type AgentChatCallOptions,
  type AgentChatResponse,
} from "./agent-chat.js";
export {
  appendAgentChatContextToMessage,
  splitAgentChatContextFromMessage,
  stripAgentChatContextFromMessage,
  type AgentChatMessageParts,
} from "./agent-chat-context.js";
export {
  AGENT_SELECTION_CONTEXT_KEY_PREFIX,
  AGENT_SELECTION_STATE_KEY,
  agentSelectionContextKey,
  formatAgentSelectionPreamble,
  isAgentSelectionContextKey,
  parseAgentSelectionContextKey,
  type AgentSelectionReference,
  type AgentSelectionState,
  type AgentSelectionStateItem,
} from "./agent-selection.js";
export { agentEnv, type EnvVar } from "./agent-env.js";
export {
  ATTACHMENT_ONLY_MESSAGE,
  isAttachmentOnlyMessage,
} from "./attachment-only-message.js";
export {
  ACTION_BROWSER_PERSIST_ALLOW,
  ACTION_BROWSER_PERSIST_HEADER,
} from "./action-browser-persist.js";
export {
  APP_STATUS,
  DEFAULT_APP_STATUS,
  getAppStatus,
  type AppStatus,
} from "./app-status.js";
export {
  extractOAuthStateAppId,
  extractOAuthStateProvider,
} from "./oauth-state.js";
export { isGoogleProfileImageUrl } from "./google-profile-image.js";
export {
  SIGN_IN_CONTINUATION_MAX_LENGTH,
  SIGN_IN_CONTINUATION_PARAM,
  SIGN_IN_ENTRY_PATH,
  SIGN_IN_LEGACY_ENTRY_PATH,
  SIGN_IN_LEGACY_RETURN_PARAM,
  decodeContinuation,
  encodeContinuation,
  normalizeAppPath,
  signInJourney,
  signInJourneyInlineScript,
  type SignInJourney,
  type SignInJourneyInput,
} from "./sign-in-journey.js";
export { truncate } from "./truncate.js";
export { backgroundAgentTurnIdForReceipt } from "./background-agent-session.js";
export {
  composerSourceRequestSchema,
  composerSourceListSchema,
  composerSourceReferenceSchema,
  composerSourceResultSchema,
  composerWebsiteUrlSchema,
  type ComposerSourceRequest,
  type ComposerSourceResult,
} from "./composer-source.js";
export {
  LINK_SUMMARY_APPS,
  LINK_SUMMARY_KINDS,
  LINK_SUMMARY_MAX_LINKS,
  LINK_SUMMARY_TITLE_CHARS,
  LINK_SUMMARY_URL_CHARS,
  UNAVAILABLE_LINK_SUMMARY,
  linkSummaryAvailableSchema,
  linkSummaryItemFromPath,
  linkSummaryItemFromUrl,
  linkSummaryRequestSchema,
  linkSummaryResultSchema,
  linkSummarySchema,
  linkSummaryUnavailableSchema,
  parseLinkSummaryUrl,
  pathBelowAppBase,
  type LinkSummary,
  type LinkSummaryApp,
  type LinkSummaryItem,
  type LinkSummaryKind,
  type LinkSummaryRequest,
  type LinkSummaryResult,
} from "./link-summary.js";
export {
  ANALYTICS_CAPTURE_CHART_TYPES,
  ANALYTICS_CAPTURE_MAX_COLORS,
  ANALYTICS_CAPTURE_MAX_COLUMNS,
  ANALYTICS_CAPTURE_MAX_EVENTS,
  ANALYTICS_CAPTURE_MAX_ROWS,
  ANALYTICS_CAPTURE_MAX_TABLE_ROWS,
  ANALYTICS_CAPTURE_MAX_TIME_RANGE_DAYS,
  ANALYTICS_CAPTURE_PANEL_TYPES,
  ANALYTICS_CAPTURE_SOURCES,
  ANALYTICS_PANEL_ROWS_MAX_CELL_TEXT,
  ANALYTICS_PANEL_ROWS_MAX_COLUMNS,
  ANALYTICS_PANEL_ROWS_MAX_OFFSET,
  ANALYTICS_PANEL_ROWS_MAX_PAGE,
  analyticsCaptureCellSchema,
  analyticsCaptureChartConfigSchema,
  analyticsCaptureEventSchema,
  analyticsCaptureRecords,
  analyticsPanelCaptureRequestSchema,
  analyticsPanelCaptureSchema,
  analyticsPanelRowCellSchema,
  analyticsPanelRowsRequestSchema,
  analyticsPanelRowsSchema,
  analyticsPanelStatusRequestSchema,
  analyticsPanelStatusSchema,
  parseAnalyticsPanelLink,
  type AnalyticsCaptureCell,
  type AnalyticsPanelRowCell,
  type AnalyticsCaptureChartConfig,
  type AnalyticsCaptureChartType,
  type AnalyticsCaptureEvent,
  type AnalyticsCapturePanelType,
  type AnalyticsCaptureSource,
  type AnalyticsPanelCapture,
  type AnalyticsPanelCaptureRequest,
  type AnalyticsPanelRows,
  type AnalyticsPanelRowsRequest,
  type AnalyticsPanelStatus,
  type AnalyticsPanelStatusRequest,
} from "./analytics-panel-capture.js";
export {
  DESIGN_SCREEN_CAPTURE_MAX_IMAGE_BYTES,
  DESIGN_SCREEN_CAPTURE_MAX_WIDTH,
  DESIGN_SCREEN_CAPTURE_MIN_WIDTH,
  designScreenCaptureRequestSchema,
  designScreenCaptureSchema,
  designScreenSourceSchema,
  designScreenStatusRequestSchema,
  designScreenStatusSchema,
  designScreenUrl,
  parseDesignScreenLink,
  type DesignScreenCapture,
  type DesignScreenCaptureRequest,
  type DesignScreenLink,
  type DesignScreenSource,
  type DesignScreenStatus,
  type DesignScreenStatusRequest,
} from "./design-screen-capture.js";
export {
  checkEmbedAudience,
  isWiderVisibility,
  type EmbedAudienceCheck,
  type EmbedAudienceReason,
  type EmbedAudienceVerdict,
  type EmbedVisibility,
} from "./embed-audience.js";
export {
  EMBED_COPY_REFRESH_INTERVAL_MS,
  isEmbedCopyDue,
} from "./embed-refresh.js";
export {
  MAX_USER_REGEX_INPUT_LENGTH,
  MAX_USER_REGEX_LENGTH,
  analyzeRegexSource,
  compileUserRegex,
  testUserRegex,
  type RegexSafetyVerdict,
  type UserRegexCompileResult,
  type UserRegexTestResult,
} from "./bounded-regex.js";
export {
  isHumanReadableDocumentTitle,
  normalizeDocumentTitle,
} from "./document-title.js";
export {
  parseBase64DataUrl,
  parseDataUrl,
  type ParsedBase64DataUrl,
  type ParsedDataUrl,
} from "./data-url.js";
export { stripInlineAttachmentPayloads } from "./attachments.js";
export {
  assignFirstRunBuilderCreditsV2,
  FIRST_RUN_BUILDER_CREDITS_V2_EXPERIMENT_ID,
  FIRST_RUN_BUILDER_CREDITS_V2_FLAG_KEY,
  FIRST_RUN_BUILDER_CREDITS_V2_VARIANTS,
  type FirstRunBuilderCreditsV2Assignment,
  type FirstRunBuilderCreditsV2RequestAssignment,
  type FirstRunBuilderCreditsV2Variant,
} from "./first-run-builder-credits-experiment.js";
export { stripInlineBytes, type InlineBytesPolicy } from "./inline-bytes.js";
export {
  DEFAULT_REASONING_EFFORT,
  REASONING_EFFORTS,
  getReasoningEffortOptionsForModel,
  isReasoningEffort,
  isUnsetReasoningEffort,
  reasoningEffortLabel,
  resolveReasoningEffortSelection,
  type ReasoningEffort,
} from "./reasoning-effort.js";
export { injectDocumentMarkup } from "./html-document.js";
export {
  formatAgentDesignSystemContext,
  loadAgentDesignSystemContext,
  type AgentDesignSystemContext,
  type AgentDesignSystemContextAvailable,
  type AgentDesignSystemContextUnavailable,
  type AgentDesignSystemPurpose,
} from "./design-system-agent-context.js";
export {
  formatHtmlStyleSummary,
  summarizeHtmlStyles,
  type HtmlStyleFragment,
  type HtmlStyleSummary,
  type HtmlStyleValue,
} from "./html-style-summary.js";
export { withBuilderUtmTrackingParams } from "./builder-link-tracking.js";
export {
  BETA_FORCE_QUERY_PARAM,
  BETA_FORCE_SESSION_STORAGE_KEY,
  BETA_LANE_REDIRECT_QUERY_PARAM,
  BETA_LANE_RETURN_STORAGE_KEY,
  BETA_LANE_RETURNED_STORAGE_KEY,
  BETA_REDIRECT_DURATION_MS,
  BETA_REDIRECT_STORAGE_KEY,
  BETA_REDIRECT_SIGN_OUT_STORAGE_KEY,
  BETA_OPT_OUT_DURATION_MS,
  BETA_OPT_OUT_QUERY_PARAM,
  BETA_OPT_OUT_STORAGE_KEY,
  buildAutomaticBetaRedirectUrl,
  ENVIRONMENT_BETA_HOSTS,
  resolveEnvironmentTargets,
  type EnvironmentBadgeTargets,
} from "./environment-lanes.js";
export {
  SSR_HTML_CONTENT_TYPE,
  SSR_MAX_AGE_HEADER,
  SSR_QUERY_CACHE_KEY_HEADER,
  type SsrHtmlContentTypeOptions,
  withSsrHtmlContentType,
} from "./cache-control.js";
export {
  SURFACE_HIDDEN_FLAG,
  SURFACE_VISIBILITY_EVENT,
  addSurfaceVisibilityListener,
  buildSurfaceVisibilityScript,
  isHostSurfaceHidden,
  isSurfaceHidden,
} from "./surface-visibility.js";
export {
  AGENT_NATIVE_DOCS_ORIGIN,
  docsUrl,
  type DocsUrlOptions,
} from "./docs-url.js";
export {
  buildRuntimeConfigPrompt,
  formatRuntimeConfigReport,
  getRuntimeConfigReport,
  parseRuntimeConfigReport,
  runtimeConfigRequirementsFromSearchParams,
  type RuntimeConfigEnvironment,
  type RuntimeConfigIssue,
  type RuntimeConfigIssueCode,
  type RuntimeConfigIssueSeverity,
  type RuntimeConfigPhase,
  type RuntimeConfigReport,
  type RuntimeConfigRequirements,
} from "./runtime-config.js";
export {
  llmConnectionTrackingProperties,
  normalizeLlmConnection,
  type LlmConnectionStatus,
} from "./llm-connection.js";
export {
  AGENT_NATIVE_ACTION_EVENTS,
  AGENT_NATIVE_LIFECYCLE_EVENTS,
  LEGACY_TRACKING_EVENT_NAME_ALIASES,
  canonicalTrackingEvent,
  normalizeTrackingDimension,
  withCanonicalTrackingProperties,
  type AgentNativeActionEventName,
  type AgentNativeLifecycleEventName,
} from "./analytics-events.js";
export {
  BUILDER_CONNECT_PROVIDER,
  BUILDER_CONNECT_PROVIDER_LABEL,
  connectRequiredResult,
  normalizeConnectRequiredResult,
  type ConnectRequiredCard,
  type ConnectRequiredResult,
} from "./connect-required.js";
export {
  DISPATCH_WORKSPACE_ROOT_REDIRECTS,
  RESERVED_WORKSPACE_APP_IDS,
  assertValidWorkspaceAppId,
  getWorkspaceAppIdValidationError,
  isValidWorkspaceAppIdFormat,
  normalizeWorkspaceAppId,
} from "./workspace-app-id.js";
export {
  DEFAULT_WORKSPACE_APP_AUDIENCE,
  DEFAULT_WORKSPACE_APP_HOME_PATH,
  WORKSPACE_APP_AUDIENCES,
  normalizeWorkspaceAppAudience,
  normalizeWorkspaceAppHomePath,
  normalizeWorkspaceAppPathList,
  workspaceAppAudienceFromEnv,
  workspaceAppAudienceFromPackageJson,
  workspaceAppRouteAccessFromEnv,
  workspaceAppRouteAccessFromPackageJson,
  type WorkspaceAppRouteAccess,
  type WorkspaceAppRouteAccessFromConfig,
  type WorkspaceAppAudience,
} from "./workspace-app-audience.js";
export {
  AGENT_NATIVE_OPEN_PATH,
  AGENT_SIDEBAR_QUERY_PARAM,
  AGENT_SIDEBAR_QUERY_VALUE_CLOSED,
  AGENT_SIDEBAR_QUERY_VALUE_OPEN,
  AGENT_THREAD_QUERY_PARAM,
  isAgentNativeOpenDeepLink,
  withCollapsedAgentSidebarParam,
} from "./agent-sidebar-url.js";
export {
  buildChatFirstAppCreationPrompt,
  titleFromChatFirstAppPrompt,
  type ChatFirstAppCreationPromptInput,
  type ChatFirstAppCreationResource,
  type ChatFirstAppCreationVaultAccessMode,
} from "./chat-first-app-creation.js";
export {
  isAutozQaEmail,
  isQaTestEmail,
  isTestIdentityEmail,
  legacyStoredTestIdentityEmailSql,
  testIdentityEmailSql,
} from "./qa-test-email.js";
export {
  SYNTHETIC_TRAFFIC_BETA_E2E,
  SYNTHETIC_TRAFFIC_HEADER,
  isSyntheticTrafficValue,
} from "./test-traffic.js";
export {
  NATIVE_AUTH_COPY,
  resolveNativeAuthCopy,
  type NativeAuthCopy,
} from "./auth-copy.js";
export {
  createPollEngine,
  type PollEngineOptions,
  type PollEngineHandle,
} from "./poll-engine.js";
export {
  AGENT_NATIVE_DEFAULT_SOCIAL_IMAGE,
  AGENT_NATIVE_DEFAULT_SOCIAL_IMAGE_TYPE,
  AGENT_NATIVE_SOCIAL_IMAGE_CACHE_BUSTER,
  AGENT_NATIVE_SOCIAL_IMAGE_ALT,
  AGENT_NATIVE_SOCIAL_IMAGE_HEIGHT,
  AGENT_NATIVE_SOCIAL_IMAGE_PATH,
  AGENT_NATIVE_SOCIAL_IMAGE_TYPE,
  AGENT_NATIVE_SOCIAL_IMAGE_WIDTH,
  buildResourceSocialMeta,
  defaultSocialImageMeta,
  withAgentNativeSocialImageCacheBuster,
  withDefaultSocialImage,
  type SocialMetaDescriptor,
} from "./social-meta.js";
export {
  EMBED_MODE_QUERY_PARAM,
  EMBED_SESSION_COOKIE,
  EMBED_START_PATH,
  EMBED_TOKEN_QUERY_PARAM,
} from "./embed-auth.js";
export {
  AGENT_ACCESS_PARAM,
  DEFAULT_AGENT_ACCESS_TTL_SECONDS,
  appendAgentAccessParam,
  buildAgentAccessApiUrl,
  buildAgentAccessUrl,
  normalizeAgentAccessBasePath,
  normalizeAgentAccessOrigin,
  scopedAgentAccessResourceId,
  toAgentAccessUrl,
  type AgentAccessApiUrlOptions,
  type AgentAccessResourceScope,
  type AgentAccessUrlOptions,
} from "./agent-access.js";
export {
  AGENT_READABLE_RESOURCE_PAYLOAD_TYPE,
  AGENT_READABLE_RESOURCE_SCRIPT_TYPE,
  buildAgentReadableResourceDiscovery,
  renderAgentReadableResourceDiscoveryScript,
  safeJsonForHtml,
  type AgentReadableResourceDiscovery,
  type BuildAgentReadableResourceDiscoveryOptions,
} from "./agent-readable-resource.js";
export {
  applyTargetedReplace,
  describeCandidateKinds,
  editRemovedTextMessage,
  findEditThatRemovedText,
  findTargetedMatches,
  type TargetedAmbiguousMatch,
  type TargetedCandidate,
  type TargetedMatch,
  type TargetedMatchFailure,
  type TargetedMatchesResult,
  type TargetedReplaceResult,
  type TargetedTextEditOptions,
} from "./targeted-text-edit.js";
export {
  DIAGNOSTIC_SNIPPET_CLOSE,
  DIAGNOSTIC_SNIPPET_OPEN,
  stripDiagnosticSnippets,
  wrapDiagnosticSnippet,
} from "./diagnostic-snippet.js";
export {
  AGENT_PROFILE_DESCRIPTION_MAX_LENGTH,
  AGENT_PROFILE_WHEN_TO_USE_MAX_ITEMS,
  AGENT_PROFILE_WHEN_TO_USE_MAX_LENGTH,
  parseAgentProfileMetadata,
  type AgentProfileMetadata,
} from "./agent-profile.js";
export { agentNativeMcpInstructions } from "./agent-mcp-metadata.js";
