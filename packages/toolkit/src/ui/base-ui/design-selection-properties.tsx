import { Toolbar as BaseToolbar } from "@base-ui/react/toolbar";
import {
  AlignBottomIcon,
  AlignCenterHorizontallyIcon,
  AlignCenterVerticallyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  AlignTopIcon,
  AngleIcon,
  BoxModelIcon,
  ChevronDownIcon,
  CodeIcon,
  Component1Icon,
  CornerTopLeftIcon,
  CornersIcon,
  DotsHorizontalIcon,
  EyeClosedIcon,
  EyeOpenIcon,
  FrameIcon,
  GridIcon,
  LockClosedIcon,
  MinusIcon,
  OpacityIcon,
  PlusIcon,
  ResetIcon,
  SpaceEvenlyHorizontallyIcon,
  ViewGridIcon,
} from "@radix-ui/react-icons";
import {
  IconArrowForwardUp,
  IconFlipHorizontal,
  IconFlipVertical,
  IconRotateClockwise,
} from "@tabler/icons-react";
import * as React from "react";

import { Button, IconButton } from "./button.js";
import {
  DesignPropertyInspector,
  DesignPropertySection as Section,
  DesignSelectionHeader,
} from "./design-property-inspector.js";
import { requireItem } from "./indexed-item.js";
import { InspectorGrid, InspectorSelectPopup } from "./inspector.js";
import {
  AutoLayoutControls,
  LayoutDimensions,
  PropertyNumber,
  createLayoutResize,
  resizeLayout,
  canLockAspectRatio,
  canResizeWithAspectRatio,
  type AutoLayoutValue,
  type PropertyEdit,
  type LayoutResize,
  type LayoutSizeLimits,
} from "./layout-properties.js";
import type { LayoutDimensionsValue } from "./layout-properties.js";
import {
  Menu,
  MenuTrigger,
  MenuPopup,
  MenuItem,
  MenuSeparator,
} from "./menu.js";
import {
  createPaintStackEdit,
  PaintEditor,
  type Paint,
  type PaintToken,
  type PaintEditorLabels,
} from "./paint-editor.js";
import {
  Popover,
  PopoverTrigger,
  PopoverPopup,
  PopoverTitle,
} from "./popover.js";
import {
  PropertyTokenField,
  useTokenBinding,
  resolvePropertyToken,
  type PropertyToken,
} from "./property-token.js";
import { Select, SelectTrigger, SelectValue, SelectItem } from "./select.js";
import { Text } from "./text.js";
import { Toggle } from "./toggle.js";
export interface DesignLayerGeometry extends LayoutDimensionsValue {
  x: number;
  y: number;
  rotation: number;
  opacity: number;
  radius: number;
  radiusToken?: string;
  flipX: boolean;
  flipY: boolean;
  stroke: number;
  shadow: number;
  state: "Default" | "Hover" | "Focus";
  blend: "normal" | "multiply" | "screen";
  auto: AutoLayoutValue | null;
  paints: readonly Paint[] | null;
}
export interface DesignLayerIdentity {
  id: string;
  name: string;
  /** Sibling coordinates are comparable only within this shared parent. */
  parentId?: string | null;
  kind: string;
  container?: boolean;
}
type LayerGeometry = DesignLayerGeometry;

type NumericProperty =
  | "x"
  | "y"
  | "rotation"
  | "opacity"
  | "radius"
  | "stroke"
  | "shadow";
function commonValue<T>(
  layers: readonly LayerGeometry[],
  read: (layer: LayerGeometry) => T,
) {
  const first = read(requireItem(layers, 0));
  for (let i = 1; i < layers.length; i++) {
    if (!Object.is(first, read(requireItem(layers, i)))) return null;
  }
  return first;
}
const numberValues = {
  x: (layer) => layer.x,
  y: (layer) => layer.y,
  rotation: (layer) => layer.rotation,
  opacity: (layer) => layer.opacity,
  radius: (layer) => layer.radius,
  stroke: (layer) => layer.stroke,
  shadow: (layer) => layer.shadow,
} satisfies Record<NumericProperty, (layer: LayerGeometry) => number>;
function setNumber(key: NumericProperty) {
  return <G extends LayerGeometry>(layer: G, value: number): G => ({
    ...layer,
    [key]: value,
    ...(key === "radius" && layer.radiusToken !== undefined
      ? { radiusToken: undefined }
      : {}),
  });
}
const numberPrefixes = {
  x: "X",
  y: "Y",
  rotation: <AngleIcon />,
  opacity: <GridIcon />,
  radius: <CornerTopLeftIcon />,
  stroke: "px",
  shadow: "px",
} satisfies Record<NumericProperty, React.ReactNode>;

const SelectionNumber = React.memo(function SelectionNumber({
  property,
  edit,
  ...props
}: Omit<React.ComponentProps<typeof PropertyNumber>, "onEdit" | "prefix"> & {
  property: NumericProperty;
  edit: (
    event: PropertyEdit<number>,
    update: ReturnType<typeof setNumber>,
  ) => void;
}) {
  return (
    <PropertyNumber
      {...props}
      prefix={numberPrefixes[property]}
      onEdit={(event) => edit(event, setNumber(property))}
    />
  );
});
function RadiusField<G extends LayerGeometry>({
  current,
  tokens,
  label,
  copy,
  apply,
  children,
}: {
  current: readonly G[];
  tokens: readonly PropertyToken<number>[];
  label: string;
  copy: typeof english;
  apply: (update: (layer: G) => G) => void;
  children: React.ReactNode;
}) {
  const id = commonValue(current, (layer) => layer.radiusToken);
  const detach = () =>
    apply((layer) => ({
      ...layer,
      radiusToken: undefined,
      radius: resolvePropertyToken(
        {
          ...(layer.radiusToken === undefined
            ? {}
            : { token: layer.radiusToken }),
          value: layer.radius,
        },
        tokens,
      ),
    }));
  const binding = useTokenBinding(
    {
      ...(id == null ? {} : { token: id }),
      value: requireItem(current, 0).radius,
    },
    tokens,
    (next) => {
      if (next.token === undefined) detach();
      else
        apply((layer) => ({
          ...layer,
          radiusToken: next.token,
          radius: next.value,
        }));
    },
  );
  return (
    <PropertyTokenField
      binding={binding}
      prefix={<CornerTopLeftIcon />}
      {...(id === null ? { mixed: { label: copy.mixed, detach } } : {})}
      label={copy.tokenLabel(label)}
      missingLabel={copy.missingToken}
      detachLabel={copy.detach}
      format={(n) => n + "px"}
    >
      {children}
    </PropertyTokenField>
  );
}

function applyResize<G extends LayerGeometry>(
  layer: G,
  resize: ReturnType<typeof createLayoutResize>,
) {
  return resize(layer);
}
function patchAutoLayout(defaults: AutoLayoutValue) {
  return <G extends LayerGeometry>(
    layer: G,
    patch: Partial<AutoLayoutValue>,
  ): G => ({
    ...layer,
    auto: { ...(layer.auto ?? defaults), ...patch },
  });
}
function applyPaintUpdate<G extends LayerGeometry>(
  layer: G,
  update: ReturnType<typeof createPaintStackEdit>,
): G {
  return { ...layer, paints: update(layer.paints ?? undefined) };
}

const english = {
  mixed: "Mixed",
  undo: "Undo",
  redo: "Redo",
  selectionActions: "Selection actions",
  widthPresets: "Width presets",
  heightPresets: "Height presets",
  component: "Component",
  componentDetails: "Component details",
  viewCode: "View code",
  previewState: "Preview state",
  rotate: "Rotate 90 degrees",
  flipHorizontal: "Flip horizontal",
  flipVertical: "Flip vertical",
  position: "Position",
  autoLayout: "Auto layout",
  verticalAlignment: "Vertical alignment",
  horizontalAlignment: "Horizontal alignment",
  alignTop: "Align top",
  alignMiddle: "Align middle",
  alignBottom: "Align bottom",
  alignLeft: "Align left",
  alignCenter: "Align center",
  alignRight: "Align right",
  positionDetails: "Position details",
  rotation: "Rotation",
  layout: "Layout",
  appearance: "Appearance",
  visible: "Layer visible",
  blendMode: "Blend mode",
  opacity: "Opacity",
  radius: "Corner radius",
  corners: "Corners",
  radiusSettings: "Corner radius settings",
  allCorners: "All corners",
  fillStyles: "Fill styles",
  strokeWidth: "Stroke width",
  shadowBlur: "Shadow blur",
  coordinates: "Parent-relative coordinates",
  detach: "Detach",
  missingToken: "Unavailable token",
  fill: "Fill",
  mixedFills: "Mixed fills",
  useFirstFill: "Use first fill",
  stroke: "Stroke",
  effects: "Effects",
  strokeStyles: "Stroke styles",
  effectStyles: "Effects styles",
  removeStroke: "Remove stroke",
  addStroke: "Add stroke",
  removeEffects: "Remove effects",
  addEffects: "Add effects",
  locked: (count: number) => count + " locked",
  tokenLabel: (label: string) => label + " token",
};

type Dimensions = React.ComponentProps<typeof LayoutDimensions>;
type Flow = React.ComponentProps<typeof AutoLayoutControls>;
export type DesignSelectionLabels = Partial<typeof english> & {
  dimensions?: Dimensions["labels"];
  prefixes?: Dimensions["prefixes"];
  flow?: Flow["labels"];
  grid?: Flow["gridLabels"];
  getCellLabel?: Flow["getCellLabel"];
  paint?: Partial<PaintEditorLabels>;
  states?: Partial<Record<DesignLayerGeometry["state"], string>>;
  blends?: Partial<Record<DesignLayerGeometry["blend"], string>>;
};

const limits = { min: 1, max: 20000 };
export interface DesignSelectionPropertiesProps<
  Geometry extends DesignLayerGeometry = DesignLayerGeometry,
> {
  /** Override or hide one of the standard sections while preserving its position. */
  sections?: React.ComponentProps<typeof DesignPropertyInspector>["sections"];
  sizeLimits?: LayoutSizeLimits;
  exportSection?: React.ReactNode;
  renderCode?: (geometry: Geometry) => React.ReactNode;
  collaboration?: React.ReactNode;
  instanceControl?: React.ReactNode;
  /** Trailing action beside the position fields, such as a ConstraintPicker. */
  renderPositionAction?: (selection: {
    layers: readonly DesignLayerIdentity[];
    current: readonly Geometry[];
    readOnly: boolean;
  }) => React.ReactNode;
  className?: string;
  ariaLabel?: string;
  /** Localize inspector labels without changing stored state or blend identifiers. */
  labels?: DesignSelectionLabels;
  locale?: Dimensions["locale"];
  /** Extra application sections follow the standard property groups. */
  children?: React.ReactNode;
  layers: readonly DesignLayerIdentity[];
  current: readonly Geometry[];
  title: string;
  visible: boolean | "mixed";
  /** Include descendants of locked ancestors when the host supports nested layers. */
  lockedLayerIds?: ReadonlySet<string>;
  setVisible: (v: boolean) => void;
  apply: (update: (original: Geometry) => Geometry) => void;
  edit: <T>(
    e: PropertyEdit<T>,
    update: (original: Geometry, value: T) => Geometry,
  ) => void;
  paints: readonly Paint[] | null;
  firstFill: readonly Paint[];
  tokens: readonly PaintToken[];
  radiusTokens?: readonly PropertyToken<number>[];
  automatic: AutoLayoutValue;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
}
function Action({
  label,
  children,
  ...props
}: { label: string; children: React.ReactNode } & React.ComponentProps<
  typeof IconButton
>) {
  return (
    <IconButton
      variant="ghost"
      color="gray"
      aria-label={label}
      title={label}
      {...props}
    >
      {children}
    </IconButton>
  );
}
function FlyoutContents({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode | (() => React.ReactNode);
}) {
  return (
    <>
      <PopoverTitle>{label}</PopoverTitle>
      {typeof children === "function" ? children() : children}
    </>
  );
}
function Flyout({
  label,
  trigger,
  children,
}: {
  label: string;
  trigger: React.ReactElement;
  children: React.ComponentProps<typeof FlyoutContents>["children"];
}) {
  return (
    <Popover>
      <PopoverTrigger render={trigger} />
      <PopoverPopup
        className="design-property-inspector-property-popup"
        align="end"
      >
        <FlyoutContents label={label}>{children}</FlyoutContents>
      </PopoverPopup>
    </Popover>
  );
}
function Choice<T extends string | number>({
  label,
  value,
  values,
  mixed,
  format = String,
  onChange,
}: {
  label: string;
  value: T | null;
  values: readonly T[];
  mixed: string;
  format?: (value: T) => string;
  onChange: (next: T) => void;
}) {
  return (
    <Select
      aria-label={label}
      value={value}
      onValueChange={(v) => {
        if (v !== null) onChange(v);
      }}
    >
      <SelectTrigger>
        <SelectValue placeholder={mixed}>
          {value === null ? undefined : format(value)}
        </SelectValue>
      </SelectTrigger>
      <InspectorSelectPopup>
        {values.map((v) => (
          <SelectItem key={v} value={v}>
            {format(v)}
          </SelectItem>
        ))}
      </InspectorSelectPopup>
    </Select>
  );
}
function HistoryMenu({
  copy,
  undo,
  redo,
  canUndo,
  canRedo,
}: {
  copy: typeof english;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}) {
  return (
    <Menu>
      <MenuTrigger
        render={
          <Action label={copy.selectionActions}>
            <DotsHorizontalIcon />
          </Action>
        }
      />
      <MenuPopup>
        <MenuItem disabled={!canUndo} onClick={undo}>
          {copy.undo}
        </MenuItem>
        <MenuItem disabled={!canRedo} onClick={redo}>
          {copy.redo}
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
}
function CodePreview<Geometry extends DesignLayerGeometry>({
  geometry,
  renderCode,
}: {
  geometry: Geometry;
  renderCode?: DesignSelectionPropertiesProps<Geometry>["renderCode"];
}) {
  return renderCode ? (
    <>{renderCode(geometry)}</>
  ) : (
    <pre>{JSON.stringify(geometry, null, 2)}</pre>
  );
}
/** A controlled design inspector with standard geometry, appearance and paint sections.
 * @import import { DesignSelectionProperties } from "@agent-native/toolkit/ui/base-ui/design-property-inspector";
 */
export function DesignSelectionProperties<
  Geometry extends DesignLayerGeometry,
>({
  collaboration,
  exportSection,
  renderCode,
  sections,
  sizeLimits = limits,
  instanceControl,
  renderPositionAction,
  className,
  ariaLabel = "Layer properties",
  labels,
  locale,
  children,
  layers: selectedLayers,
  current: selectedGeometry,
  lockedLayerIds,
  title,
  visible,
  setVisible,
  apply,
  edit,
  paints,
  firstFill,
  tokens,
  radiusTokens,
  automatic,
  canUndo,
  canRedo,
  undo,
  redo,
}: DesignSelectionPropertiesProps<Geometry>) {
  const copy = { ...english, ...labels };
  if (selectedLayers.length !== selectedGeometry.length)
    throw new Error("Expected one property record per selected layer.");
  const selectionIds = React.useMemo(
    () => JSON.stringify(selectedLayers.map((layer) => layer.id)),
    [selectedLayers],
  );
  const paintGesture = React.useRef<{
    selectionKey: string;
    source: readonly Paint[];
  } | null>(null);
  const eligible = React.useMemo(() => {
    if (
      !lockedLayerIds?.size ||
      !selectedLayers.some((layer) => lockedLayerIds.has(layer.id))
    )
      return null;
    const indices: number[] = [];
    for (const [index, layer] of selectedLayers.entries()) {
      if (!lockedLayerIds.has(layer.id)) indices.push(index);
    }
    return indices;
  }, [selectedLayers, lockedLayerIds]);
  const selectionKey = React.useMemo(
    () =>
      eligible === null
        ? selectionIds
        : selectionIds + ":" + eligible.join(","),
    [selectionIds, eligible],
  );
  const lockedCount = eligible ? selectedLayers.length - eligible.length : 0;
  const readOnly = lockedCount > 0 && lockedCount === selectedLayers.length;
  const layers = React.useMemo(
    () =>
      eligible?.length
        ? eligible.map((i) => requireItem(selectedLayers, i))
        : selectedLayers,
    [eligible, selectedLayers],
  );
  const current = React.useMemo(
    () =>
      eligible?.length
        ? eligible.map((i) => requireItem(selectedGeometry, i))
        : selectedGeometry,
    [eligible, selectedGeometry],
  );
  const hasDefaultPosition = !sections || !Object.hasOwn(sections, "position");
  const canAlign = React.useMemo(() => {
    if (!hasDefaultPosition || readOnly || layers.length < 2) return false;
    const parent = layers[0]?.parentId;
    return (
      parent !== undefined && layers.every((layer) => layer.parentId === parent)
    );
  }, [layers, hasDefaultPosition, readOnly]);
  const editDimensions = React.useCallback(
    (event: PropertyEdit<LayoutResize>) =>
      edit(
        event.phase === "cancel"
          ? event
          : {
              phase: event.phase,
              value: createLayoutResize(event.value, sizeLimits),
            },
        applyResize,
      ),
    [edit, sizeLimits],
  );
  const dimensionMenus = React.useMemo(() => {
    const dimensionMenu = (axis: "width" | "height") => (
      <Menu>
        <MenuTrigger
          render={
            <Action
              size="sm"
              label={axis === "width" ? copy.widthPresets : copy.heightPresets}
            >
              <ChevronDownIcon />
            </Action>
          }
        />
        <MenuPopup align="end" className="design-property-inspector-presets">
          {[0.5, 1.5, 2].map((scale) => (
            <MenuItem
              key={scale}
              onClick={() =>
                apply((o) =>
                  resizeLayout(o, { axis, value: o[axis] * scale }, sizeLimits),
                )
              }
            >
              {scale * 100}%
            </MenuItem>
          ))}
        </MenuPopup>
      </Menu>
    );
    return { width: dimensionMenu("width"), height: dimensionMenu("height") };
  }, [apply, sizeLimits, copy.widthPresets, copy.heightPresets]);
  if (!layers.length)
    return (
      <DesignPropertyInspector
        className={className}
        aria-label={ariaLabel}
        collaboration={collaboration}
      >
        {children}
      </DesignPropertyInspector>
    );
  const selection = requireItem(layers, 0),
    g = requireItem(current, 0),
    single = selectedLayers.length === 1;
  const frame = single && selection.container;
  const action = (
    label: string,
    icon: React.ReactNode,
    fn: () => void,
    disabled = false,
  ) => (
    <Action label={label} onClick={fn} disabled={disabled}>
      {icon}
    </Action>
  );
  const tool = (
    label: string,
    icon: React.ReactNode,
    checked: boolean | "mixed",
    fn: (v: boolean) => void,
  ) => (
    <Toggle
      color="gray"
      aria-label={label}
      title={label}
      pressed={checked === true}
      aria-pressed={checked}
      onPressedChange={fn}
    >
      {icon}
    </Toggle>
  );
  const inspection = single
    ? selection.kind === "text"
      ? "span"
      : "div"
    : title;
  const history = (
    <>
      {(canUndo || !single) && action(copy.undo, <ResetIcon />, undo, !canUndo)}
      {(canRedo || !single) &&
        action(copy.redo, <IconArrowForwardUp />, redo, !canRedo)}
    </>
  );
  const selectedHeader = (
    <DesignSelectionHeader
      actions={
        <div className="design-property-inspector-property-actions">
          {history}
          {single && (
            <Flyout
              label={copy.component}
              trigger={
                <Action label={copy.componentDetails}>
                  <Component1Icon />
                </Action>
              }
            >
              <p>{title}</p>
              <p>{selection.kind}</p>
            </Flyout>
          )}
          <Flyout
            label={copy.viewCode}
            trigger={
              <Action label={copy.viewCode}>
                <CodeIcon />
              </Action>
            }
          >
            <CodePreview geometry={g} renderCode={renderCode} />
          </Flyout>
        </div>
      }
    >
      <Text render={<strong />} textStyle="label-large">
        <FrameIcon />
        {inspection}
        {lockedCount > 0 && (
          <span
            role="img"
            title={copy.locked(lockedCount)}
            aria-label={copy.locked(lockedCount)}
          >
            <LockClosedIcon aria-hidden />
          </span>
        )}
      </Text>
    </DesignSelectionHeader>
  );
  const instance = single && (
    <div className="design-property-inspector-instance">
      <div className="design-property-inspector-instance-heading">
        <Text textStyle="label">
          <Component1Icon />
          {title}
        </Text>
        <HistoryMenu copy={copy} {...{ undo, redo, canUndo, canRedo }} />
      </div>
      {instanceControl}
      <Choice
        label={copy.previewState}
        value={g.state}
        values={["Default", "Hover", "Focus"] as const}
        mixed={copy.mixed}
        format={(state) => labels?.states?.[state] ?? state}
        onChange={(v) =>
          apply((o) => ({ ...o, state: v as LayerGeometry["state"] }))
        }
      />
    </div>
  );
  const num = (
    label: string,
    key: NumericProperty,
    unit?: string,
    min?: number,
    max?: number,
  ) => {
    const field = (
      <SelectionNumber
        label={label}
        locale={locale}
        property={key}
        unit={unit}
        min={min}
        max={max}
        value={commonValue(current, numberValues[key])}
        placeholder={copy.mixed}
        edit={edit}
      />
    );
    return key === "radius" && radiusTokens ? (
      <RadiusField
        copy={copy}
        current={current}
        tokens={radiusTokens}
        label={label}
        apply={apply}
      >
        {field}
      </RadiusField>
    ) : (
      field
    );
  };
  function alignSelection(axis: number, index: number) {
    const key = axis ? "y" : "x",
      size = axis ? "height" : "width";
    let min = Infinity;
    let max = -Infinity;
    for (const layer of current) {
      const point = layer[key] + (index * layer[size]) / 2;
      min = Math.min(min, point);
      max = Math.max(max, point);
    }
    if (min === max) return;
    const anchor = index === 0 ? min : index === 2 ? max : (min + max) / 2;
    apply((layer) => {
      const position = anchor - (index * layer[size]) / 2;
      return position === layer[key] ? layer : { ...layer, [key]: position };
    });
  }
  function renderPosition() {
    const transform = (
      <div className="design-property-inspector-transform">
        {action(copy.rotate, <IconRotateClockwise />, () =>
          apply((o) => ({ ...o, rotation: (o.rotation + 90) % 360 })),
        )}
        {tool(
          copy.flipHorizontal,
          <IconFlipHorizontal />,
          commonValue(current, (layer) => layer.flipX) ?? "mixed",
          (v) => apply((o) => ({ ...o, flipX: v })),
        )}
        {tool(
          copy.flipVertical,
          <IconFlipVertical />,
          commonValue(current, (layer) => layer.flipY) ?? "mixed",
          (v) => apply((o) => ({ ...o, flipY: v })),
        )}
      </div>
    );
    const groups = [
      [AlignLeftIcon, AlignCenterHorizontallyIcon, AlignRightIcon],
      [AlignTopIcon, AlignCenterVerticallyIcon, AlignBottomIcon],
    ];
    const positionAction = renderPositionAction?.({
      layers,
      current,
      readOnly,
    });
    return (
      <Section
        title={copy.position}
        actions={
          <div className="design-property-inspector-property-actions">
            {frame &&
              tool(
                copy.autoLayout,
                <SpaceEvenlyHorizontallyIcon />,
                !!g.auto,
                (v) => apply((o) => ({ ...o, auto: v ? automatic : null })),
              )}
          </div>
        }
      >
        <InspectorGrid className="design-property-inspector-position-pair">
          {groups.map((icons, axis) => (
            <BaseToolbar.Root
              className="segmented-control"
              key={axis}
              aria-label={
                axis ? copy.verticalAlignment : copy.horizontalAlignment
              }
              disabled={!canAlign}
            >
              {icons.map((Glyph, i) => (
                <BaseToolbar.Button
                  className="segmented-control-item"
                  focusableWhenDisabled={false}
                  key={i}
                  onClick={() => alignSelection(axis, i)}
                  aria-label={
                    (axis
                      ? [copy.alignTop, copy.alignMiddle, copy.alignBottom]
                      : [copy.alignLeft, copy.alignCenter, copy.alignRight])[i]
                  }
                >
                  <Glyph />
                </BaseToolbar.Button>
              ))}
            </BaseToolbar.Root>
          ))}
        </InspectorGrid>
        <InspectorGrid>
          {num("X", "x")}
          {num("Y", "y")}
          {positionAction === undefined ? (
            <Flyout
              label={copy.position}
              trigger={
                <Action label={copy.positionDetails}>
                  <BoxModelIcon />
                </Action>
              }
            >
              {() => (
                <>
                  <p>{copy.coordinates}</p>
                  <code>
                    X {commonValue(current, (layer) => layer.x) ?? copy.mixed} ·
                    Y {commonValue(current, (layer) => layer.y) ?? copy.mixed}
                  </code>
                </>
              )}
            </Flyout>
          ) : (
            positionAction
          )}
        </InspectorGrid>
        <InspectorGrid className="design-property-inspector-position-pair">
          {num(copy.rotation, "rotation", "degree")}
          {transform}
        </InspectorGrid>
      </Section>
    );
  }
  const renderLayout = () => {
    let width: number | null = g.width;
    let height: number | null = g.height;
    let hasLocked = false;
    let hasUnlocked = false;
    let cannotAddLock = false;
    let incompatibleLock = false;
    for (const layer of current) {
      if (!Object.is(layer.width, width)) width = null;
      if (!Object.is(layer.height, height)) height = null;
      if (layer.aspectRatio !== null) {
        hasLocked = true;
        if (
          !incompatibleLock &&
          !canResizeWithAspectRatio(layer.aspectRatio, sizeLimits)
        )
          incompatibleLock = true;
      } else {
        hasUnlocked = true;
        if (
          !cannotAddLock &&
          !canLockAspectRatio(layer.width, layer.height, sizeLimits)
        )
          cannotAddLock = true;
      }
      if (width === null && height === null && hasUnlocked && incompatibleLock)
        break;
    }
    return (
      <Section title={copy.layout} className="design-property-inspector-layout">
        <LayoutDimensions
          labels={{ mixed: copy.mixed, ...labels?.dimensions }}
          prefixes={labels?.prefixes}
          locale={locale}
          {...(incompatibleLock ? {} : { suffixes: dimensionMenus })}
          dimensionsReadOnly={incompatibleLock}
          width={width}
          height={height}
          locked={hasLocked && hasUnlocked ? "mixed" : hasLocked}
          lockDisabled={!hasLocked && cannotAddLock}
          limits={sizeLimits}
          onLockChange={(on) => {
            const lock = on && !incompatibleLock && !cannotAddLock;
            apply((o) => {
              const aspectRatio = lock
                ? (o.aspectRatio ?? o.width / o.height)
                : null;
              return o.aspectRatio === aspectRatio ? o : { ...o, aspectRatio };
            });
          }}
          onEdit={editDimensions}
        />
        {frame && g.auto && (
          <AutoLayoutControls
            locale={locale}
            labels={labels?.flow}
            gridLabels={labels?.grid}
            getCellLabel={labels?.getCellLabel}
            value={g.auto}
            onEdit={(e) => edit(e, patchAutoLayout(automatic))}
          />
        )}
      </Section>
    );
  };
  const renderAppearance = () => (
    <Section
      title={copy.appearance}
      actions={
        <div className="design-property-inspector-property-actions">
          {tool(
            copy.visible,
            visible ? <EyeOpenIcon /> : <EyeClosedIcon />,
            visible,
            setVisible,
          )}
          <Flyout
            label={copy.blendMode}
            trigger={
              <Action label={copy.blendMode}>
                <OpacityIcon />
              </Action>
            }
          >
            {() => (
              <Choice
                label={copy.blendMode}
                value={commonValue(current, (layer) => layer.blend)}
                values={["normal", "multiply", "screen"] as const}
                mixed={copy.mixed}
                format={(mode) => labels?.blends?.[mode] ?? mode}
                onChange={(v) =>
                  apply((o) => ({ ...o, blend: v as LayerGeometry["blend"] }))
                }
              />
            )}
          </Flyout>
        </div>
      }
    >
      <InspectorGrid>
        {num(copy.opacity, "opacity", "percent", 0, 100)}
        {num(copy.radius, "radius", undefined, 0)}
        <Flyout
          label={copy.corners}
          trigger={
            <Action label={copy.radiusSettings}>
              <CornersIcon />
            </Action>
          }
        >
          {() => num(copy.allCorners, "radius", undefined, 0)}
        </Flyout>
      </InspectorGrid>
    </Section>
  );
  const firstColor =
    paints?.[0]?.kind === "solid" ? paints[0].color : undefined;
  const renderFill = () =>
    paints !== null ? (
      <PaintEditor
        locale={locale}
        labels={{
          fill: copy.fill,
          detachToken: copy.detach,
          missingToken: copy.missingToken,
          ...labels?.paint,
        }}
        singleFillRemove
        headerActions={
          (tokens.length > 0 || firstColor?.token !== undefined) && (
            <Menu>
              <MenuTrigger
                render={
                  <Action label={copy.fillStyles}>
                    <ViewGridIcon />
                  </Action>
                }
              />
              <MenuPopup>
                {firstColor?.token !== undefined && (
                  <>
                    <MenuItem
                      onClick={(event) => {
                        const swatch =
                          event.currentTarget.querySelector<HTMLElement>(
                            ".property-token-swatch",
                          );
                        const color =
                          swatch &&
                          swatch.ownerDocument.defaultView?.getComputedStyle(
                            swatch,
                          ).backgroundColor;
                        const first = paints.at(0);
                        if (first?.kind !== "solid") return;
                        const next = [
                          {
                            ...first,
                            color: {
                              value:
                                color ||
                                resolvePropertyToken(firstColor, tokens),
                            },
                          },
                          ...paints.slice(1),
                        ];
                        const update = createPaintStackEdit(paints, next);
                        apply((layer) => applyPaintUpdate(layer, update));
                      }}
                    >
                      {copy.detach}
                      <span
                        aria-hidden
                        className="property-token-swatch"
                        style={{
                          backgroundColor: resolvePropertyToken(
                            firstColor,
                            tokens,
                          ),
                        }}
                      />
                    </MenuItem>
                    {tokens.length > 0 && <MenuSeparator />}
                  </>
                )}
                {tokens.map((token) => (
                  <MenuItem
                    key={token.id}
                    onClick={() => {
                      const next: readonly Paint[] = [
                        {
                          id: paints[0]?.id ?? crypto.randomUUID(),
                          kind: "solid",
                          color: { token: token.id, value: token.value },
                          visible: paints[0]?.visible ?? true,
                          opacity: paints[0]?.opacity ?? 100,
                        },
                        ...paints.slice(1),
                      ];
                      const update = createPaintStackEdit(paints, next);
                      apply((layer) => applyPaintUpdate(layer, update));
                    }}
                  >
                    {token.label}
                  </MenuItem>
                ))}
              </MenuPopup>
            </Menu>
          )
        }
        value={paints}
        tokens={tokens}
        onEdit={(event) => {
          if (event.phase === "cancel") {
            paintGesture.current = null;
            edit(event, (layer) => layer);
            return;
          }
          const { phase, value: next } = event;
          const gesture = paintGesture.current;
          const source =
            gesture?.selectionKey === selectionKey ? gesture.source : paints;
          paintGesture.current =
            phase === "preview" ? { selectionKey, source } : null;
          edit(
            { phase, value: createPaintStackEdit(source, next) },
            applyPaintUpdate,
          );
        }}
      />
    ) : (
      <Section title="Fill">
        <div className="design-property-inspector-mixed-paints">
          {copy.mixedFills}
          <Button
            variant="surface"
            color="gray"
            onClick={() => apply((o) => ({ ...o, paints: firstFill }))}
          >
            {copy.useFirstFill}
          </Button>
        </div>
      </Section>
    );
  const propertyStyle = (
    key: "stroke" | "shadow",
    presets: readonly number[],
  ) => {
    const enabled = current.some((o) => o[key] > 0);
    return (
      <Section
        title={key === "stroke" ? copy.stroke : copy.effects}
        actions={
          <div className="design-property-inspector-property-actions">
            <Menu>
              <MenuTrigger
                render={
                  <Action
                    label={
                      key === "stroke" ? copy.strokeStyles : copy.effectStyles
                    }
                  >
                    <ViewGridIcon />
                  </Action>
                }
              />
              <MenuPopup>
                {presets.map((v) => (
                  <MenuItem
                    key={v}
                    onClick={() => apply((o) => ({ ...o, [key]: v }))}
                  >
                    {v}px
                  </MenuItem>
                ))}
              </MenuPopup>
            </Menu>
            {action(
              key === "stroke"
                ? enabled
                  ? copy.removeStroke
                  : copy.addStroke
                : enabled
                  ? copy.removeEffects
                  : copy.addEffects,
              enabled ? <MinusIcon /> : <PlusIcon />,
              () => apply((o) => ({ ...o, [key]: enabled ? 0 : presets[0] })),
            )}
          </div>
        }
      >
        {enabled ? (
          <InspectorGrid>
            {num(
              key === "stroke" ? copy.strokeWidth : copy.shadowBlur,
              key,
              undefined,
              0,
              100,
            )}
          </InspectorGrid>
        ) : null}
      </Section>
    );
  };
  function section(
    name: keyof NonNullable<typeof sections>,
    fallback: () => React.ReactNode,
  ) {
    return sections && Object.hasOwn(sections, name)
      ? sections[name]
      : fallback();
  }
  return (
    <DesignPropertyInspector
      className={className}
      aria-label={ariaLabel}
      collaboration={collaboration}
      selection={selectedHeader}
      selectionKey={selectionKey}
      readOnly={readOnly}
      component={instance}
      sections={{
        export: exportSection,
        ...sections,
        position: section("position", renderPosition),
        layout: section("layout", renderLayout),
        appearance: section("appearance", renderAppearance),
        fill: section("fill", renderFill),
        stroke: section("stroke", () => propertyStyle("stroke", [1, 2, 4])),
        effects: section("effects", () => propertyStyle("shadow", [4, 12, 24])),
      }}
    >
      {children}
    </DesignPropertyInspector>
  );
}
