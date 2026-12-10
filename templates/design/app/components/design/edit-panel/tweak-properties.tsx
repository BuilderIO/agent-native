import { Field, FieldLabel } from "@agent-native/toolkit/ui/base-ui/field";
import {
  InspectorGrid,
  InspectorSelectPopup,
} from "@agent-native/toolkit/ui/base-ui/inspector";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/base-ui/select";
import { Switch } from "@agent-native/toolkit/ui/base-ui/switch";
import type { TweakDefinition } from "@shared/api";

import { ScrubInput } from "../inspector";
import { ColorInput } from "./panel-primitives";

type TweakValue = string | number | boolean;
type TweakChange = (id: string, value: TweakValue) => void;

const SOLID_ONLY_PAINT_TYPES = ["solid" as const];

function isColorTweak(tweak: TweakDefinition) {
  return tweak.type === "color-swatch" || tweak.type === "color-swatches";
}

function stepPrecision(step: number | undefined) {
  if (!step || Number.isInteger(step)) return 0;
  const decimals = String(step).split(".")[1]?.length ?? 0;
  return Math.min(decimals, 4);
}

function numericTweakValue(tweak: TweakDefinition, value: TweakValue) {
  const parsed = typeof value === "number" ? value : Number(value);
  if (Number.isFinite(parsed)) return parsed;
  const fallback = Number(tweak.defaultValue);
  return Number.isFinite(fallback) ? fallback : (tweak.min ?? 0);
}

function TweakLabel({ label }: { label: string }) {
  return (
    <p className="type-body-small min-w-0 truncate text-fg-muted" title={label}>
      {label}
    </p>
  );
}

function TweakScrubField({
  tweak,
  value,
  onChange,
}: {
  tweak: TweakDefinition;
  value: TweakValue;
  onChange: TweakChange;
}) {
  const unit =
    tweak.unit ??
    (tweak.cssVar?.toLowerCase().includes("radius") ? "px" : undefined);
  return (
    <ScrubInput
      label={tweak.label}
      ariaLabel={tweak.label}
      tooltipLabel={tweak.label}
      value={numericTweakValue(tweak, value)}
      onChange={(next) => onChange(tweak.id, next)}
      min={tweak.min ?? 0}
      max={tweak.max ?? 100}
      step={tweak.step ?? 1}
      {...(unit ? { unit } : {})}
      precision={stepPrecision(tweak.step)}
      className="w-full min-w-0"
    />
  );
}

/** Up to two numeric tweaks laid out like Appearance's Opacity / Corner radius. */
function TweakSliderPair({
  tweaks,
  values,
  onChange,
}: {
  tweaks: [TweakDefinition] | [TweakDefinition, TweakDefinition];
  values: Record<string, TweakValue>;
  onChange: TweakChange;
}) {
  const [left, right] = tweaks;
  const valueOf = (tweak: TweakDefinition) =>
    values[tweak.id] ?? tweak.defaultValue;
  return (
    <InspectorGrid className="items-center" data-tweak-row="slider">
      <div className="min-w-0">
        <TweakLabel label={left.label} />
      </div>
      <div className="col-span-2 min-w-0">
        {right ? <TweakLabel label={right.label} /> : null}
      </div>
      <div className="min-w-0">
        <TweakScrubField
          tweak={left}
          value={valueOf(left)}
          onChange={onChange}
        />
      </div>
      <div className="col-span-2 min-w-0">
        {right ? (
          <TweakScrubField
            tweak={right}
            value={valueOf(right)}
            onChange={onChange}
          />
        ) : null}
      </div>
    </InspectorGrid>
  );
}

function TweakColorRow({
  tweak,
  value,
  onChange,
}: {
  tweak: TweakDefinition;
  value: TweakValue;
  onChange: TweakChange;
}) {
  return (
    <InspectorGrid className="items-center" data-tweak-row="color">
      <div className="col-span-3 min-w-0">
        <TweakLabel label={tweak.label} />
      </div>
      <div className="col-span-2 min-w-0">
        <ColorInput
          label={tweak.label}
          value={String(value)}
          onChange={(next) => onChange(tweak.id, next)}
          supportedPaintTypes={SOLID_ONLY_PAINT_TYPES}
        />
      </div>
    </InspectorGrid>
  );
}

function TweakSelectRow({
  tweak,
  value,
  onChange,
}: {
  tweak: TweakDefinition;
  value: TweakValue;
  onChange: TweakChange;
}) {
  return (
    <InspectorGrid className="items-center" data-tweak-row="segment">
      <div className="col-span-3 min-w-0">
        <TweakLabel label={tweak.label} />
      </div>
      <div className="col-span-2 min-w-0">
        <Select
          aria-label={tweak.label}
          value={String(value)}
          onValueChange={(next) => {
            if (next !== null) onChange(tweak.id, next);
          }}
        >
          <SelectTrigger className="w-full min-w-0">
            <SelectValue />
          </SelectTrigger>
          <InspectorSelectPopup>
            {(tweak.options ?? []).map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </InspectorSelectPopup>
        </Select>
      </div>
    </InspectorGrid>
  );
}

function TweakToggleRow({
  tweak,
  value,
  onChange,
}: {
  tweak: TweakDefinition;
  value: TweakValue;
  onChange: TweakChange;
}) {
  const switchId = `design-tweak-${tweak.id}`;
  return (
    <Field className="contents">
      <InspectorGrid className="items-center" data-tweak-row="toggle">
        <div className="col-span-2 flex h-6 min-w-0 items-center">
          <FieldLabel
            htmlFor={switchId}
            className="type-body-small min-w-0 truncate text-fg-muted"
            title={tweak.label}
          >
            {tweak.label}
          </FieldLabel>
        </div>
        <div className="flex min-w-0 items-center justify-center">
          <Switch
            id={switchId}
            aria-label={tweak.label}
            checked={value === true || value === "true"}
            onCheckedChange={(checked) => onChange(tweak.id, checked)}
          />
        </div>
      </InspectorGrid>
    </Field>
  );
}

type TweakRow =
  | {
      kind: "slider";
      tweaks: [TweakDefinition] | [TweakDefinition, TweakDefinition];
    }
  | { kind: "single"; tweak: TweakDefinition };

/** Consecutive numeric tweaks share a row two at a time, like X / Y. */
export function groupTweakRows(tweaks: TweakDefinition[]): TweakRow[] {
  const rows: TweakRow[] = [];
  let openPair: TweakDefinition | null = null;
  for (const tweak of tweaks) {
    if (tweak.type !== "slider") {
      openPair = null;
      rows.push({ kind: "single", tweak });
    } else if (openPair) {
      rows[rows.length - 1] = { kind: "slider", tweaks: [openPair, tweak] };
      openPair = null;
    } else {
      openPair = tweak;
      rows.push({ kind: "slider", tweaks: [tweak] });
    }
  }
  return rows;
}

export function TweakProperties({
  tweaks,
  values,
  onChange,
}: {
  tweaks: TweakDefinition[];
  values: Record<string, TweakValue>;
  onChange: TweakChange;
}) {
  return groupTweakRows(tweaks).map((row) => {
    if (row.kind === "slider") {
      return (
        <TweakSliderPair
          key={row.tweaks.map((tweak) => tweak.id).join("|")}
          tweaks={row.tweaks}
          values={values}
          onChange={onChange}
        />
      );
    }
    const { tweak } = row;
    const value = values[tweak.id] ?? tweak.defaultValue;
    if (isColorTweak(tweak)) {
      return (
        <TweakColorRow
          key={tweak.id}
          tweak={tweak}
          value={value}
          onChange={onChange}
        />
      );
    }
    if (tweak.type === "toggle") {
      return (
        <TweakToggleRow
          key={tweak.id}
          tweak={tweak}
          value={value}
          onChange={onChange}
        />
      );
    }
    return (
      <TweakSelectRow
        key={tweak.id}
        tweak={tweak}
        value={value}
        onChange={onChange}
      />
    );
  });
}
