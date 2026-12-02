export type OnboardingMethodBadge = "recommended" | "beta" | "free" | "soon";

export interface OnboardingFormField {
  key: string;
  label: string;
  placeholder?: string;
  secret?: boolean;
}

export interface OnboardingMethodBase {
  id: string;
  label: string;
  labelKey?: string;
  description?: string;
  descriptionKey?: string;
  badge?: OnboardingMethodBadge;
  primary?: boolean;
  disabled?: boolean;
  disabledLabel?: string;
}

export type OnboardingMethod =
  | (OnboardingMethodBase & {
      kind: "link";
      payload: { url: string; external?: boolean };
    })
  | (OnboardingMethodBase & {
      kind: "form";
      payload: {
        fields: OnboardingFormField[];
        writeScope?: "user" | "workspace" | "app";
        saveTo?: "env-vars" | "scoped-secrets";
        secretDescription?: string;
      };
    })
  | (OnboardingMethodBase & {
      kind: "builder-cli-auth";
      payload: {
        scope: "llm" | "browser" | "image-generation";
      };
    })
  | (OnboardingMethodBase & {
      kind: "agent-task";
      payload: { prompt: string };
    })
  | (OnboardingMethodBase & {
      /**
       * Renders the shared S3-compatible storage form
       * (`StorageSettingsForm`), which saves through `manage-file-storage`.
       */
      kind: "file-storage";
    });

/** The checklist a step belongs to when it does not name one: credential and connection setup. */
export const DEFAULT_ONBOARDING_CHECKLIST = "setup";

export interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  order: number;
  required?: boolean;
  /**
   * Named checklist the step belongs to. The setup checklist (the default)
   * and a progress checklist such as `getting-started` never share rows:
   * each is served only when asked for by name.
   */
  checklist?: string;
  /** In-app path a progress row opens so the user can complete the step. */
  href?: string;
  /** Progress steps that need no setup form pass an empty list. */
  methods: OnboardingMethod[];
  isAvailable?: (
    context?: OnboardingResolveContext,
  ) => boolean | Promise<boolean>;
  isComplete: (
    context?: OnboardingResolveContext,
  ) => boolean | Promise<boolean>;
}

export interface OnboardingResolveContext {
  sessionId: string;
  userEmail?: string;
  orgId?: string | null;
}

export interface OnboardingStepStatus {
  id: string;
  title: string;
  description: string;
  order: number;
  required: boolean;
  complete: boolean;
  href?: string;
  methods: OnboardingMethod[];
}

/** Services whose provider is picked per service (`manage-service-providers`). */
export type WorkspaceProviderServiceId = "voice" | "images" | "embeddings";

/** Services Builder.io provides with no bring-your-own path. */
export type WorkspaceBuilderOnlyServiceId =
  | "design-system-intelligence"
  | "background-agents"
  | "browser-automation";

/** Services Builder.io includes that also support bring-your-own keys. */
export type WorkspaceBuilderIncludedServiceId = "web-search";

/** A service every app in a workspace shares (`WORKSPACE_SERVICES`). */
export type WorkspaceServiceId =
  | "model"
  | "storage"
  | WorkspaceProviderServiceId
  | WorkspaceBuilderOnlyServiceId
  | WorkspaceBuilderIncludedServiceId;

export interface OnboardingCapability {
  id: string;
  label: string;
  required: boolean;
  suggested?: boolean;
  builderIncluded: boolean;
  keySummary: string;
  why: string;
  /** The shared workspace service this capability stands for. */
  service?: WorkspaceServiceId;
  /** Only Builder.io provides it; there is no bring-your-own path. */
  builderOnly?: boolean;
  /** Already satisfied by the provider used to sign in to this workspace. */
  satisfiedBySignIn?: boolean;
  labelKey?: string;
  keySummaryKey?: string;
  whyKey?: string;
}

export interface OnboardingAppProfile {
  firstRunCreditsExperiment?: "v1" | "v2";
  appId: string;
  appName: string;
  capabilities: OnboardingCapability[];
}

export interface OnboardingSummary {
  steps: OnboardingStepStatus[];
  dismissed: boolean;
  profile: OnboardingAppProfile;
}
