import { createElement, type CSSProperties } from "react";

import {
  Button as BaseButton,
  IconButton as BaseIconButton,
} from "../ui/base-ui/button.js";
import { Card } from "../ui/base-ui/card.js";
import {
  Dialog as BaseDialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
  DialogTrigger,
} from "../ui/base-ui/dialog.js";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "../ui/base-ui/field.js";
import { Input, InputSlot } from "../ui/base-ui/input.js";
import {
  Menu as BaseMenu,
  MenuCheckboxItem,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuSubmenuPopup,
  MenuSubmenuRoot,
  MenuSubmenuTrigger,
  MenuTrigger,
} from "../ui/base-ui/menu.js";
import { Switch as BaseSwitch } from "../ui/base-ui/switch.js";
import {
  Tooltip as BaseTooltip,
  TooltipPopup,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/base-ui/tooltip.js";
import { cn } from "../utils.js";
import {
  createComponent,
  createRefForwardingComponent,
} from "./component-factory.js";
import type {
  ActionButtonProps,
  DesignSystemComponents,
  DesignSystemEmphasis,
  DesignSystemIntent,
  DesignSystemSize,
  DialogProps,
  IconButtonProps,
  MenuItem as MenuItemModel,
  MenuProps,
} from "./types.js";

type IconButtonColor = "accent" | "gray" | "danger";

function buttonLook(
  intent: DesignSystemIntent = "neutral",
  emphasis: DesignSystemEmphasis = "solid",
): { variant: "solid" | "soft" | "outline" | "ghost"; color: IconButtonColor } {
  const color: IconButtonColor =
    intent === "danger" ? "danger" : intent === "primary" ? "accent" : "gray";
  if (emphasis === "ghost") return { variant: "ghost", color };
  if (emphasis === "outline") return { variant: "outline", color };
  return { variant: intent === "neutral" ? "soft" : "solid", color };
}

function buttonSize(size?: DesignSystemSize) {
  return size === "compact" ? "sm" : size === "large" ? "lg" : "md";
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

const AgentKitBaseUiActionButton: DesignSystemComponents["ActionButton"] = ({
  children,
  intent,
  emphasis,
  inset,
  size,
  pending,
  disabled,
  type = "button",
  leadingIcon,
  trailingIcon,
  onPress,
  onClick,
  elementRef,
  className,
  ...props
}) => (
  <BaseButton
    {...props}
    {...buttonLook(intent, emphasis)}
    ref={elementRef ?? null}
    type={type}
    size={buttonSize(size)}
    loading={pending === true}
    disabled={disabled === true}
    className={cn(
      inset && emphasis === "ghost" && "focus-visible:-outline-offset-2",
      className,
    )}
    onClick={(event) => {
      onPress?.(event);
      onClick?.(event);
    }}
  >
    {leadingIcon}
    {children}
    {trailingIcon}
  </BaseButton>
);

const AgentKitBaseUiIconButton: DesignSystemComponents["IconButton"] = ({
  label,
  icon,
  intent,
  emphasis = "ghost",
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
    {...buttonLook(intent, emphasis)}
    ref={elementRef ?? null}
    type={type}
    size={buttonSize(size)}
    {...(pending === undefined ? {} : { loading: pending })}
    {...(disabled === undefined ? {} : { disabled })}
    aria-label={label}
    onClick={(event) => {
      onPress?.(event);
      onClick?.(event);
    }}
  >
    {icon}
  </BaseIconButton>
);

const AgentKitBaseUiTextField: DesignSystemComponents["TextField"] = ({
  value,
  onChange,
  label,
  description,
  errorMessage,
  invalid,
  inputRef,
  leadingContent,
  trailingContent,
  className,
  style,
  disabled,
  name,
  ...props
}) => (
  <Field
    className={className}
    style={style}
    name={name}
    disabled={disabled}
    invalid={invalid || Boolean(errorMessage)}
  >
    {label ? <FieldLabel>{label}</FieldLabel> : null}
    <Input
      {...props}
      ref={inputRef ?? null}
      value={value}
      onValueChange={onChange}
    >
      {leadingContent ? (
        <InputSlot side="left">{leadingContent}</InputSlot>
      ) : null}
      {trailingContent ? (
        <InputSlot side="right">{trailingContent}</InputSlot>
      ) : null}
    </Input>
    {description ? <FieldDescription>{description}</FieldDescription> : null}
    {errorMessage ? <FieldError match={true}>{errorMessage}</FieldError> : null}
  </Field>
);

const SURFACE_PADDING = {
  none: 0,
  compact: undefined,
  default: "var(--space-4)",
  spacious: "var(--space-6)",
} as const;

const SURFACE_SHADOW = {
  none: undefined,
  low: "var(--shadow-1)",
  medium: "var(--shadow-2)",
} as const;

const AgentKitBaseUiSurface: DesignSystemComponents["Surface"] = ({
  as = "div",
  elevation = "low",
  padding = "default",
  interactive,
  onPress,
  style,
  ...props
}) => (
  <Card
    {...props}
    render={as === "div" ? undefined : createElement(as)}
    style={{
      padding: SURFACE_PADDING[padding],
      boxShadow: SURFACE_SHADOW[elevation],
      ...style,
    }}
    role={interactive ? "button" : undefined}
    tabIndex={interactive ? 0 : undefined}
    onClick={(event) => onPress?.(event)}
    onKeyDown={(event) => {
      if (!interactive || (event.key !== "Enter" && event.key !== " ")) return;
      event.preventDefault();
      onPress?.(event);
    }}
  />
);

function AgentKitMenuItems({
  items,
  onAction,
  closeOnAction,
}: {
  items: readonly MenuItemModel[];
  onAction: MenuProps["onAction"];
  closeOnAction: boolean;
}) {
  return items.map((item) => {
    const color = item.intent === "danger" ? "danger" : undefined;
    const properties = {
      disabled: item.disabled,
      closeOnClick: closeOnAction,
      onClick: () => onAction(item.id),
      trailing: item.shortcut,
    };
    if (item.children?.length) {
      return (
        <MenuSubmenuRoot key={item.id}>
          <MenuSubmenuTrigger disabled={item.disabled} leading={item.icon}>
            {item.label}
          </MenuSubmenuTrigger>
          <MenuSubmenuPopup>
            <AgentKitMenuItems
              items={item.children}
              onAction={onAction}
              closeOnAction={closeOnAction}
            />
          </MenuSubmenuPopup>
        </MenuSubmenuRoot>
      );
    }
    if (item.selected !== undefined) {
      return (
        <MenuCheckboxItem
          key={item.id}
          {...properties}
          checked={item.selected}
          data-color={color}
        >
          {item.icon}
          {item.label}
        </MenuCheckboxItem>
      );
    }
    return (
      <MenuItem
        key={item.id}
        {...properties}
        {...(color ? { color } : {})}
        leading={item.icon}
      >
        {item.label}
      </MenuItem>
    );
  });
}

const AgentKitBaseUiMenu: DesignSystemComponents["Menu"] = ({
  trigger,
  items,
  sections,
  open,
  defaultOpen,
  onOpenChange,
  onAction,
  portalContainer,
  placement = "bottom",
  align = "start",
  collisionPadding,
  className,
  style,
  closeOnAction = true,
}) => (
  <BaseMenu open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
    <MenuTrigger render={trigger} />
    <MenuPopup
      container={portalContainer as HTMLElement | null | undefined}
      side={placement}
      align={align}
      collisionPadding={collisionPadding}
      className={className}
      style={style}
    >
      {sections ? (
        sections.map((section, index) => (
          <MenuGroup key={section.id}>
            {index > 0 ? <MenuSeparator /> : null}
            {section.label ? (
              <MenuGroupLabel>{section.label}</MenuGroupLabel>
            ) : null}
            <AgentKitMenuItems
              items={section.items}
              onAction={onAction}
              closeOnAction={closeOnAction}
            />
          </MenuGroup>
        ))
      ) : items ? (
        <AgentKitMenuItems
          items={items}
          onAction={onAction}
          closeOnAction={closeOnAction}
        />
      ) : null}
    </MenuPopup>
  </BaseMenu>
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

export const ActionButton = createRefForwardingComponent<
  ActionButtonProps,
  HTMLButtonElement
>("ActionButton", AgentKitBaseUiActionButton);
export const IconButton = createRefForwardingComponent<
  IconButtonProps,
  HTMLButtonElement
>("IconButton", AgentKitBaseUiIconButton);
export const Dialog = createComponent("Dialog", AgentKitBaseUiDialog);
export const Menu = createComponent("Menu", AgentKitBaseUiMenu);
export const Surface = createComponent("Surface", AgentKitBaseUiSurface);
export const TextField = createComponent("TextField", AgentKitBaseUiTextField);
export const Tooltip = createComponent("Tooltip", AgentKitBaseUiTooltip);
