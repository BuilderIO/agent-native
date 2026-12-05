import type { CSSProperties } from "react";

import { IconButton as BaseIconButton } from "../ui/base-ui/button.js";
import {
  Dialog as BaseDialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
  DialogTrigger,
} from "../ui/base-ui/dialog.js";
import { Switch as BaseSwitch } from "../ui/base-ui/switch.js";
import {
  Tooltip as BaseTooltip,
  TooltipPopup,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/base-ui/tooltip.js";
import type {
  DesignSystemComponents,
  DesignSystemEmphasis,
  DesignSystemIntent,
  DialogProps,
} from "./types.js";

type IconButtonColor = "accent" | "gray" | "danger";

function iconButtonLook(
  intent: DesignSystemIntent = "neutral",
  emphasis: DesignSystemEmphasis = "ghost",
): { variant: "solid" | "soft" | "outline" | "ghost"; color: IconButtonColor } {
  const color: IconButtonColor =
    intent === "danger" ? "danger" : intent === "primary" ? "accent" : "gray";
  if (emphasis === "ghost") return { variant: "ghost", color };
  if (emphasis === "outline") return { variant: "outline", color };
  return { variant: intent === "neutral" ? "soft" : "solid", color };
}

const DIALOG_WIDTHS: Record<NonNullable<DialogProps["size"]>, CSSProperties> = {
  small: { maxWidth: "24rem" },
  medium: { maxWidth: "32rem" },
  large: { maxWidth: "42rem" },
  viewport: {
    width: "calc(100vw - 3rem)",
    maxWidth: "96rem",
    height: "90dvh",
    maxHeight: "90dvh",
  },
  fullscreen: {
    width: "100vw",
    maxWidth: "none",
    height: "100dvh",
    maxHeight: "none",
  },
};

const AgentKitBaseUiIconButton: DesignSystemComponents["IconButton"] = ({
  label,
  icon,
  intent,
  emphasis,
  size,
  pending,
  disabled,
  type = "button",
  onPress,
  onClick,
  elementRef,
  ...props
}) => (
  <BaseIconButton
    {...props}
    {...iconButtonLook(intent, emphasis)}
    ref={elementRef ?? null}
    type={type}
    size={size === "compact" ? "sm" : "md"}
    {...(pending === undefined ? {} : { loading: pending })}
    {...(disabled === undefined ? {} : { disabled })}
    aria-label={label}
    data-size={size}
    onClick={(event) => {
      onPress?.(event);
      onClick?.(event);
    }}
  >
    {icon}
  </BaseIconButton>
);

const AgentKitBaseUiTooltip: DesignSystemComponents["Tooltip"] = ({
  trigger,
  content,
  open,
  defaultOpen,
  onOpenChange,
  delayMs,
  disabled,
  portalContainer,
  placement = "top",
  align = "center",
  collisionPadding,
  className,
  style,
}) => {
  if (disabled) return trigger;
  return (
    <TooltipProvider {...(delayMs === undefined ? {} : { delay: delayMs })}>
      <BaseTooltip
        {...(open === undefined ? {} : { open })}
        {...(defaultOpen === undefined ? {} : { defaultOpen })}
        onOpenChange={(next) => onOpenChange?.(next)}
      >
        <TooltipTrigger render={trigger} />
        <TooltipPopup
          container={portalContainer as HTMLElement | null | undefined}
          side={placement}
          align={align}
          collisionPadding={collisionPadding}
          {...(className === undefined ? {} : { className })}
          {...(style === undefined ? {} : { style })}
        >
          {content}
        </TooltipPopup>
      </BaseTooltip>
    </TooltipProvider>
  );
};

const AgentKitBaseUiDialog: DesignSystemComponents["Dialog"] = ({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  headerAction,
  trigger,
  size = "medium",
  dismissible = true,
  hideClose,
  closeLabel,
  closeDisabled,
  initialFocusRef,
  restoreFocusRef,
  portalContainer,
  className,
  style,
}) => (
  <BaseDialog
    open={open}
    onOpenChange={(next, details) => {
      if (
        !next &&
        !dismissible &&
        (details.reason === "escape-key" || details.reason === "outside-press")
      ) {
        details.cancel();
        return;
      }
      onOpenChange(next);
    }}
  >
    {trigger ? <DialogTrigger render={trigger} /> : null}
    <DialogPopup
      {...(portalContainer === undefined
        ? {}
        : { container: portalContainer as HTMLElement | null })}
      showClose={!(hideClose || !dismissible)}
      {...(closeDisabled === undefined ? {} : { closeDisabled })}
      {...(closeLabel === undefined ? {} : { closeLabel })}
      {...(description ? {} : { "aria-describedby": undefined })}
      {...(initialFocusRef ? { initialFocus: initialFocusRef } : {})}
      {...(restoreFocusRef ? { finalFocus: restoreFocusRef } : {})}
      style={{ ...DIALOG_WIDTHS[size], ...style }}
      {...(className === undefined ? {} : { className })}
      data-size={size}
    >
      <DialogHeader
        {...(headerAction
          ? {
              style: {
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.75rem",
              } satisfies CSSProperties,
            }
          : {})}
      >
        <DialogTitle>{title}</DialogTitle>
        {headerAction}
        {description ? (
          <DialogDescription>{description}</DialogDescription>
        ) : null}
      </DialogHeader>
      {children}
      {footer ? <DialogFooter>{footer}</DialogFooter> : null}
    </DialogPopup>
  </BaseDialog>
);

const AgentKitBaseUiSwitch: DesignSystemComponents["Switch"] = ({
  checked,
  onChange,
  label,
  description,
  inputRef,
  className,
  style,
  ...props
}) => (
  <label className="flex items-start gap-2">
    <BaseSwitch
      {...props}
      ref={inputRef ?? null}
      checked={checked}
      onCheckedChange={onChange}
      {...(className === undefined ? {} : { className })}
      {...(style === undefined ? {} : { style })}
    />
    {label || description ? (
      <span className="grid gap-0.5">
        {label ? <span className="text-sm">{label}</span> : null}
        {description ? (
          <span className="text-xs text-muted-foreground">{description}</span>
        ) : null}
      </span>
    ) : null}
  </label>
);

export const agentKitBaseUiComponents: Partial<DesignSystemComponents> = {
  IconButton: AgentKitBaseUiIconButton,
  Tooltip: AgentKitBaseUiTooltip,
  Dialog: AgentKitBaseUiDialog,
  Switch: AgentKitBaseUiSwitch,
};
