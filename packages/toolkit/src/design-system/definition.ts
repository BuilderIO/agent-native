import type { PartSet } from "./parts.js";
import type { DesignSystemPrimitiveOverrides } from "./primitives.js";
import type { DesignSystemTheme } from "./theme.js";
import type { DesignSystemComponents } from "./types.js";

export interface DesignSystemDefinition {
  name?: string;
  components?: Partial<DesignSystemComponents>;
  /** Markup for model-drawn parts; without one, toolkit's own draw them. */
  parts?: PartSet;
  /** Base UI primitives this design system draws its own way, by export name. */
  primitives?: DesignSystemPrimitiveOverrides | undefined;
  theme?: DesignSystemTheme;
  /** `controls: "base-ui"` draws AgentKit's tooltips, icon buttons, dialogs, skeletons and spinners with Base UI parts. Absent, AgentKit is unchanged. */
  agentKit?: DesignSystemAgentKit;
}

export interface DesignSystemAgentKit {
  controls: "base-ui";
}

type KnownKeysOnly<Definition> = {
  readonly [Key in Exclude<
    keyof Definition,
    keyof DesignSystemDefinition
  >]: never;
};

export function defineDesignSystem<
  const Definition extends DesignSystemDefinition,
>(definition: Definition & KnownKeysOnly<Definition>): Definition {
  return definition;
}
