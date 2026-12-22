import { forwardRef, useMemo, type ComponentType, type Ref } from "react";

import { useAgentKitControls, useDesignSystemComponent } from "./context.js";
import { DesignSystemErrorBoundary } from "./error-boundary.js";
import type { DesignSystemComponentName } from "./types.js";

export function createComponent<Props extends object>(
  name: DesignSystemComponentName,
  DefaultComponent: ComponentType<Props>,
  optedInComponent?: ComponentType<Props>,
) {
  function DesignSystemComponent(props: Props) {
    const CustomComponent = useDesignSystemComponent(name) as
      | ComponentType<Props>
      | undefined;
    const optedIn = useAgentKitControls() === "base-ui";
    const Fallback = (optedIn && optedInComponent) || DefaultComponent;
    const fallback = <Fallback {...props} />;
    if (
      !CustomComponent ||
      CustomComponent === DefaultComponent ||
      CustomComponent === DesignSystemComponent
    ) {
      return fallback;
    }
    return (
      <DesignSystemErrorBoundary component={name} fallback={fallback}>
        <CustomComponent {...props} />
      </DesignSystemErrorBoundary>
    );
  }
  DesignSystemComponent.displayName = `DesignSystem.${name}`;
  return DesignSystemComponent;
}

function mergeElementRefs<Element>(
  refs: readonly (Ref<Element> | undefined)[],
): Ref<Element> {
  return (node: Element | null) => {
    for (const ref of refs) {
      if (typeof ref === "function") ref(node);
      else if (ref) (ref as { current: Element | null }).current = node;
    }
  };
}

export function createRefForwardingComponent<
  Props extends { elementRef?: Ref<Element> },
  Element,
>(
  name: DesignSystemComponentName,
  DefaultComponent: ComponentType<Props>,
  optedInComponent?: ComponentType<Props>,
) {
  const DesignSystemComponent = forwardRef<Element, Props>((props, ref) => {
    const CustomComponent = useDesignSystemComponent(name) as
      | ComponentType<Props>
      | undefined;
    const optedIn = useAgentKitControls() === "base-ui";
    const Fallback = (optedIn && optedInComponent) || DefaultComponent;
    const elementRef = useMemo(
      () => mergeElementRefs([ref, props.elementRef]),
      [ref, props.elementRef],
    );
    const mergedProps = { ...props, elementRef } as Props;
    const fallback = <Fallback {...mergedProps} />;
    if (
      !CustomComponent ||
      CustomComponent === DefaultComponent ||
      (CustomComponent as unknown) === DesignSystemComponent
    ) {
      return fallback;
    }
    return (
      <DesignSystemErrorBoundary component={name} fallback={fallback}>
        <CustomComponent {...mergedProps} />
      </DesignSystemErrorBoundary>
    );
  });
  DesignSystemComponent.displayName = `DesignSystem.${name}`;
  return DesignSystemComponent;
}
