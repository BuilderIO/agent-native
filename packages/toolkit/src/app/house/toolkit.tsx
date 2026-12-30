import { forwardRef } from "react";

import {
  defineDesignSystem,
  type DesignSystemDefinition,
} from "../../design-system/index";
import { ToolkitProvider, type ToolkitProviderProps } from "../../provider";
import { Button, IconButton } from "../../ui/base-ui/button";
import { ButtonBase, type ButtonProps } from "../../ui/button";
import { HouseKitProvider } from "./index";

const variants = {
  default: "solid",
  destructive: "solid",
  outline: "outline",
  "outline-destructive": "outline",
  secondary: "soft",
  ghost: "ghost",
  "ghost-inset": "ghost",
} as const;

const HouseButton = forwardRef<HTMLButtonElement, ButtonProps>(
  function HouseButton(props, ref) {
    const { asChild, className, variant, size, intent, emphasis, ...rest } =
      props;
    if (
      asChild ||
      className ||
      variant === "link" ||
      size === "lg" ||
      size === "icon-lg"
    ) {
      return <ButtonBase {...props} ref={ref} />;
    }

    const Control = size?.startsWith("icon") ? IconButton : Button;
    const color =
      intent === "danger" ||
      variant === "destructive" ||
      variant === "outline-destructive"
        ? "danger"
        : intent === "primary" ||
            (!intent && (!variant || variant === "default"))
          ? "accent"
          : "gray";
    return (
      <Control
        {...rest}
        ref={ref}
        type={rest.type ?? "submit"}
        data-slot="button"
        size={size === "xs" || size === "icon-xs" ? "sm" : "md"}
        variant={
          emphasis === "ghost-inset"
            ? "ghost"
            : (emphasis ?? variants[variant ?? "default"])
        }
        color={color}
      />
    );
  },
);

export const houseComponents = { Button: HouseButton };
const house = defineDesignSystem({ name: "house" });

export function useHouseDesignSystem() {
  return house;
}

export function HouseToolkitProvider({
  appId,
  appTheme,
  components,
  designSystem,
  children,
}: ToolkitProviderProps & {
  appId: string;
  appTheme: string;
  designSystem: DesignSystemDefinition;
}) {
  return (
    <ToolkitProvider
      {...(designSystem.name === "house"
        ? { components: houseComponents }
        : components
          ? { components }
          : {})}
      designSystem={designSystem}
    >
      <HouseKitProvider appId={appId} appTheme={appTheme}>
        {children}
      </HouseKitProvider>
    </ToolkitProvider>
  );
}
