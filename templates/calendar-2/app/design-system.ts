import {
  defineDesignSystem,
  type DesignSystemDefinition,
} from "@agent-native/toolkit/design-system/definition";
import {
  AGENT_NATIVE_PART_SET,
  definePartSet,
} from "@agent-native/toolkit/design-system/parts";

export const designSystem = defineDesignSystem({
  name: "house",
  parts: definePartSet({ ...AGENT_NATIVE_PART_SET, name: "house" }),
});

export function useAppDesignSystem(): DesignSystemDefinition {
  return designSystem;
}
