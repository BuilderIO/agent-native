import * as Select from "@radix-ui/react-select";
import { IconCheck, IconChevronDown } from "@tabler/icons-react";
import { createContext, useContext, useId, useState, type Ref } from "react";

import {
  defineDesignSystem,
  defaultDesignSystemComponents,
  type ActionButtonProps,
  type CheckboxProps,
  type DialogProps,
  type PickerProps,
  type DesignSystemKey,
  type SkeletonProps,
  type SwitchProps,
  type TextAreaProps,
  type TextFieldProps,
} from "../../design-system/index";
import { ToolkitProvider } from "../../provider";
import { Button } from "../../ui/base-ui/button";
import { Card } from "../../ui/base-ui/card";
import { Checkbox } from "../../ui/base-ui/checkbox";
import {
  Dialog,
  DialogPopup,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../../ui/base-ui/dialog";
import { Heading } from "../../ui/base-ui/heading";
import { Input, InputSlot } from "../../ui/base-ui/input";
import { OverlayScope } from "../../ui/base-ui/overlay-scope";
import { Skeleton } from "../../ui/base-ui/skeleton";
import { Switch } from "../../ui/base-ui/switch";
import { Text } from "../../ui/base-ui/text";
import { TextArea } from "../../ui/base-ui/text-area";
import {
  HouseSettingsSections,
  flattenSettingsRows,
  type SettingsSectionsProps,
  type SettingsSectionDefinition,
} from "../settings/rows/index";

function joinIds(...ids: Array<string | undefined>) {
  const joined = ids.filter(Boolean).join(" ");
  return joined || undefined;
}

function Action({
  onPress,
  onClick,
  elementRef,
  intent,
  emphasis,
  size: _size,
  pending,
  leadingIcon,
  trailingIcon,
  inset: _inset,
  ...props
}: ActionButtonProps) {
  return (
    <Button
      {...props}
      ref={elementRef}
      size="md"
      color={
        intent === "danger"
          ? "danger"
          : intent === "neutral"
            ? "gray"
            : "accent"
      }
      variant={
        emphasis === "outline"
          ? "outline"
          : emphasis === "ghost"
            ? "ghost"
            : "solid"
      }
      loading={pending ?? false}
      onClick={(event) => {
        onPress?.(event);
        onClick?.(event);
      }}
    >
      {leadingIcon}
      {props.children}
      {trailingIcon}
    </Button>
  );
}

function Toggle({
  onChange,
  inputRef,
  label,
  description,
  ...props
}: SwitchProps) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const labelId = label ? `${id}-label` : undefined;
  const descriptionId = description ? `${id}-description` : undefined;
  return (
    <span className="house-control">
      <Switch
        {...props}
        id={id}
        nativeButton
        render={<button type="button" />}
        ref={inputRef}
        aria-labelledby={
          props["aria-labelledby"] ??
          (props["aria-label"] ? undefined : labelId)
        }
        aria-describedby={joinIds(props["aria-describedby"], descriptionId)}
        onCheckedChange={onChange}
      />
      {label || description ? (
        <label className="field" htmlFor={id}>
          {label ? (
            <span className="field-label" id={labelId}>
              {label}
            </span>
          ) : null}
          {description ? (
            <span className="field-description" id={descriptionId}>
              {description}
            </span>
          ) : null}
        </label>
      ) : null}
    </span>
  );
}

function Check({
  onChange,
  inputRef,
  label,
  description,
  invalid,
  ...props
}: CheckboxProps) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const labelId = label ? `${id}-label` : undefined;
  const descriptionId = description ? `${id}-description` : undefined;
  return (
    <span className="house-control">
      <Checkbox
        {...props}
        id={id}
        ref={inputRef}
        nativeButton
        render={<button type="button" />}
        aria-labelledby={
          props["aria-labelledby"] ??
          (props["aria-label"] ? undefined : labelId)
        }
        aria-describedby={joinIds(props["aria-describedby"], descriptionId)}
        aria-invalid={invalid}
        onCheckedChange={onChange}
      />
      {label || description ? (
        <label className="field" htmlFor={id}>
          {label ? (
            <span className="field-label" id={labelId}>
              {label}
            </span>
          ) : null}
          {description ? (
            <span className="field-description" id={descriptionId}>
              {description}
            </span>
          ) : null}
        </label>
      ) : null}
    </span>
  );
}

function Field({
  onChange,
  inputRef,
  label,
  description,
  errorMessage,
  invalid,
  leadingContent,
  trailingContent,
  ...props
}: TextFieldProps) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const labelId = label ? id + "-label" : undefined;
  const descriptionId = description ? id + "-description" : undefined;
  const errorId = errorMessage ? id + "-error" : undefined;
  return (
    <label className="field house-field" htmlFor={id}>
      {label ? (
        <span className="field-label" id={labelId}>
          {label}
        </span>
      ) : null}
      <Input
        {...props}
        ref={inputRef}
        id={id}
        aria-labelledby={
          props["aria-labelledby"] ??
          (props["aria-label"] ? undefined : labelId)
        }
        aria-describedby={joinIds(
          props["aria-describedby"],
          descriptionId,
          errorId,
        )}
        aria-invalid={invalid}
        onValueChange={onChange}
      >
        {leadingContent ? (
          <InputSlot side="left">{leadingContent}</InputSlot>
        ) : null}
        {trailingContent ? (
          <InputSlot side="right">{trailingContent}</InputSlot>
        ) : null}
      </Input>
      {description ? (
        <span className="field-description" id={descriptionId}>
          {description}
        </span>
      ) : null}
      {errorMessage ? (
        <span className="field-error" id={errorId} role="alert">
          {errorMessage}
        </span>
      ) : null}
    </label>
  );
}

function Area({
  onChange,
  textAreaRef,
  label,
  description,
  errorMessage,
  invalid,
  ...props
}: TextAreaProps) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const labelId = label ? id + "-label" : undefined;
  const descriptionId = description ? id + "-description" : undefined;
  const errorId = errorMessage ? id + "-error" : undefined;
  return (
    <label className="field house-field" htmlFor={id}>
      {label ? (
        <span className="field-label" id={labelId}>
          {label}
        </span>
      ) : null}
      <TextArea
        {...props}
        ref={textAreaRef}
        id={id}
        aria-labelledby={
          props["aria-labelledby"] ??
          (props["aria-label"] ? undefined : labelId)
        }
        aria-describedby={joinIds(
          props["aria-describedby"],
          descriptionId,
          errorId,
        )}
        aria-invalid={invalid}
        onValueChange={onChange}
      />
      {description ? (
        <span className="field-description" id={descriptionId}>
          {description}
        </span>
      ) : null}
      {errorMessage ? (
        <span className="field-error" id={errorId} role="alert">
          {errorMessage}
        </span>
      ) : null}
    </label>
  );
}

function Placeholder({ width, height, shape, ...props }: SkeletonProps) {
  return (
    <Skeleton
      {...props}
      style={{
        ...props.style,
        width,
        height,
        borderRadius: shape === "circle" ? "50%" : undefined,
      }}
    />
  );
}

const ContainerContext = createContext<HTMLDivElement | null>(null);

function Choice<Value extends DesignSystemKey>(props: PickerProps<Value>) {
  const container = useContext(ContainerContext);
  const {
    options,
    value,
    onChange,
    disabled,
    id,
    label,
    description,
    errorMessage,
  } = props;
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const labelId = label ? controlId + "-label" : undefined;
  const descriptionId = description ? controlId + "-description" : undefined;
  const errorId = errorMessage ? controlId + "-error" : undefined;
  const portalContainer = props.portalContainer ?? container;
  const selected = options.find((option) => option.value === value);
  if (props.mode === "combobox")
    return <defaultDesignSystemComponents.Picker {...props} />;
  return (
    <label className="field house-field" htmlFor={controlId}>
      {label ? (
        <span className="field-label" id={labelId}>
          {label}
        </span>
      ) : null}
      <Select.Root
        value={value === null ? "" : String(value)}
        onValueChange={(next) => {
          const option = options.find((item) => String(item.value) === next);
          if (option) onChange(option.value);
        }}
        disabled={disabled ?? false}
        required={props.required ?? false}
        {...(props.open === undefined ? {} : { open: props.open })}
        {...(props.onOpenChange === undefined
          ? {}
          : { onOpenChange: props.onOpenChange })}
      >
        <Select.Trigger
          {...(props.pickerRef
            ? { ref: props.pickerRef as Ref<HTMLButtonElement> }
            : {})}
          id={controlId}
          className="select-trigger"
          data-size="md"
          data-variant="surface"
          disabled={disabled}
          aria-label={props["aria-label"]}
          aria-labelledby={
            props["aria-labelledby"] ??
            (props["aria-label"] ? undefined : labelId)
          }
          aria-describedby={joinIds(
            props["aria-describedby"],
            descriptionId,
            errorId,
          )}
          aria-invalid={props.invalid}
        >
          {selected?.icon}
          <Select.Value
            className="select-value"
            placeholder={props.placeholder}
          >
            {selected?.label || props["aria-label"]}
          </Select.Value>
          <Select.Icon className="select-icon" aria-hidden>
            <IconChevronDown />
          </Select.Icon>
        </Select.Trigger>
        {portalContainer ? (
          <Select.Portal container={portalContainer}>
            <Select.Content
              className="select-popup"
              data-size="md"
              data-variant="solid"
              position="popper"
              sideOffset={4}
              style={{ minWidth: "var(--radix-select-trigger-width)" }}
            >
              <Select.Viewport className="select-list">
                {props.loading
                  ? props.loadingContent
                  : options.map((option) => (
                      <Select.Item
                        key={option.value}
                        value={String(option.value)}
                        className="select-item"
                        data-selected={option.value === value ? "" : undefined}
                        disabled={option.disabled ?? false}
                      >
                        <Select.ItemIndicator className="select-item-indicator">
                          <IconCheck />
                        </Select.ItemIndicator>
                        {option.icon}
                        <Select.ItemText className="select-item-text">
                          {option.label}
                        </Select.ItemText>
                      </Select.Item>
                    ))}
                {options.length === 0 ? props.emptyContent : null}
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        ) : null}
      </Select.Root>
      {description ? (
        <span className="field-description" id={descriptionId}>
          {description}
        </span>
      ) : null}
      {errorMessage ? (
        <span className="field-error" id={errorId} role="alert">
          {errorMessage}
        </span>
      ) : null}
    </label>
  );
}

function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  headerAction,
  size,
  hideClose,
  closeLabel,
  closeDisabled,
  dismissible,
  portalContainer,
  initialFocusRef,
  restoreFocusRef,
  style,
  className,
}: DialogProps) {
  const sizeStyle =
    size === "fullscreen"
      ? {
          width: "100vw",
          maxWidth: "100vw",
          height: "100vh",
          maxHeight: "100vh",
          borderRadius: 0,
        }
      : size === "viewport"
        ? {
            width: "calc(100vw - 32px)",
            maxWidth: "calc(100vw - 32px)",
            height: "calc(100vh - 32px)",
            maxHeight: "calc(100vh - 32px)",
          }
        : {
            maxWidth: "calc(100vw - 32px)",
            width: size === "large" ? 720 : size === "small" ? 440 : 560,
          };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (dismissible !== false || next) onOpenChange(next);
      }}
    >
      <DialogPopup
        className={className}
        container={
          typeof HTMLElement !== "undefined" &&
          portalContainer instanceof HTMLElement
            ? portalContainer
            : undefined
        }
        style={{
          ...sizeStyle,
          ...style,
        }}
        initialFocus={initialFocusRef}
        finalFocus={restoreFocusRef}
        showClose={!hideClose && dismissible !== false}
        closeLabel={closeLabel ?? "Close"}
        closeDisabled={closeDisabled ?? false}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? (
            <DialogDescription>{description}</DialogDescription>
          ) : null}
          {headerAction}
        </DialogHeader>
        {children}
        {footer ? <DialogFooter>{footer}</DialogFooter> : null}
      </DialogPopup>
    </Dialog>
  );
}

const designSystem = defineDesignSystem({
  name: "house",
  components: {
    ActionButton: Action,
    Switch: Toggle,
    Checkbox: Check,
    TextField: Field,
    TextArea: Area,
    Picker: Choice,
    Dialog: Modal,
    Skeleton: Placeholder,
  },
});

const NestedSettingsContext = createContext(false);

function Section({
  section,
  nested,
}: {
  section: SettingsSectionDefinition;
  nested: boolean;
}) {
  const { label, description, headingId, ...content } = section;
  return (
    <section
      className={
        section.rows.every((row) => row.kind === "custom")
          ? "house-section house-custom-section"
          : "house-section"
      }
      id={headingId}
    >
      {label || description ? (
        <header className="house-section-heading">
          {label ? (
            <Heading as="h2" textStyle="label">
              {label}
            </Heading>
          ) : null}
          {description ? (
            <Text as="p" textStyle="body-small" className="house-description">
              {description}
            </Text>
          ) : null}
        </header>
      ) : null}
      {nested ? (
        <HouseSettingsSections sections={[content]} />
      ) : (
        <Card>
          <HouseSettingsSections sections={[content]} />
        </Card>
      )}
    </section>
  );
}

export function SettingsSections(props: SettingsSectionsProps) {
  const nested = useContext(NestedSettingsContext);
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  return (
    <div
      className={nested ? "house-nested-settings" : undefined}
      data-house-settings=""
      data-look="house"
      data-app-theme="agent-native"
      ref={setContainer}
      onClick={(event) => {
        const target = event.target;
        if (
          event.defaultPrevented ||
          !(target instanceof Element) ||
          target.closest("a, button, input, label, select, textarea")
        )
          return;
        const row = target.closest(
          '[data-row-kind="toggle"], [data-row-kind="checkbox"]',
        );
        if (
          !row ||
          row.closest("[data-house-settings]") !== event.currentTarget
        )
          return;
        const label = flattenSettingsRows(props.sections).find(
          (definition) => definition.id === row.getAttribute("data-rid"),
        )?.label;
        if (label && target.textContent === label) {
          row
            .querySelector<HTMLButtonElement>(
              '[role="switch"], [role="checkbox"]',
            )
            ?.click();
        }
      }}
    >
      <ToolkitProvider designSystem={designSystem}>
        <ContainerContext.Provider value={container}>
          <OverlayScope container={container}>
            <NestedSettingsContext.Provider value={true}>
              <div className="house-sections">
                {props.title || props.description ? (
                  <header className="house-section-heading">
                    {props.title ? (
                      <Heading as="h1" textStyle="title-small">
                        {props.title}
                      </Heading>
                    ) : null}
                    {props.description ? (
                      <Text
                        as="p"
                        id={props.descriptionId}
                        textStyle="body"
                        className="house-description"
                      >
                        {props.description}
                      </Text>
                    ) : null}
                  </header>
                ) : null}
                {props.sections.map((section) => (
                  <Section key={section.id} section={section} nested={nested} />
                ))}
              </div>
            </NestedSettingsContext.Provider>
          </OverlayScope>
        </ContainerContext.Provider>
      </ToolkitProvider>
    </div>
  );
}
