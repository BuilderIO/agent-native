import { useEffect, useRef, useState, type ReactNode } from "react";

import { Popover, PopoverAnchor, PopoverContent } from "../ui/popover";
import { development, releaseSummary } from "./store-development";
import { ChangesLine, chartPeak, hasChanges } from "./store-development-chart";
import { Grade } from "./store-grade";
import type { GradedProduct } from "./store-grade-table";
import { Mark } from "./store-photo-report";
import type { FeatureGrid } from "./store-photo-report-data";
import { gradeColumns } from "./store-scoring";

// i18n-ignore: English comparison guides.
const copy = {
  can: "What {{app}} can do",
  releases: "{{app}} had ",
  changes:
    "Changes to its public code each month, on the same scale for every app here.",
  features: "Features",
  development: "Development",
  go: {
    Features: "See the features table",
    Development: "See active development",
  } as Partial<Record<string, string>>,
};
// Features, Performance, Compatibility, Development. User feedback has its own bar.
const order = [0, 2, 1, 4];

/**
 * A grade that links to its section. Hover or Tab shows the preview, a click
 * goes there. On touch the first tap shows it and the second goes.
 */
function GradeLink({
  label,
  href,
  name,
  cell,
  preview,
}: {
  label: string;
  href: string;
  name: string;
  cell: { value: number };
  preview?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLAnchorElement>(null);
  const touch = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = () => {
    clearTimeout(timer.current);
    setOpen(Boolean(preview));
  };
  // Passing over a grade on the way elsewhere opens nothing.
  const hover = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(show, 120);
  };
  // The delay leaves time to reach the preview with the mouse.
  const hide = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 120);
  };
  const mouse = {
    onPointerEnter: (event: React.PointerEvent) =>
      event.pointerType === "mouse" && hover(),
    onPointerLeave: (event: React.PointerEvent) =>
      event.pointerType === "mouse" && hide(),
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <a
          ref={anchor}
          href={href}
          className="block rounded no-underline!"
          {...mouse}
          onPointerDown={(event) => {
            touch.current = event.pointerType !== "mouse";
          }}
          onFocus={(event) => {
            if (!touch.current && event.currentTarget.matches(":focus-visible"))
              show();
          }}
          onBlur={hide}
          onClick={(event) => {
            if (touch.current && preview && !open) {
              event.preventDefault();
              show();
            } else setOpen(false);
            touch.current = false;
          }}
        >
          <span className="sr-only">{name} </span>
          <span className="block text-sm text-[var(--b-text-secondary)]">
            {label}
          </span>
          <span className="mt-1 flex min-h-7 items-center">
            <Grade value={cell.value} />
          </span>
        </a>
      </PopoverAnchor>
      {preview && (
        <PopoverContent
          side="top"
          align="start"
          collisionPadding={16}
          aria-hidden
          className="w-[min(348px,calc(100vw-32px))] p-4"
          {...mouse}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (anchor.current?.contains(event.target as Node))
              event.preventDefault();
          }}
        >
          {preview}
          <a
            href={href}
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="mt-3 inline-block text-sm underline! underline-offset-4"
          >
            {copy.go[label]}
          </a>
        </PopoverContent>
      )}
    </Popover>
  );
}

function FeaturePreview({
  grid,
  name,
  icons,
}: {
  grid: FeatureGrid;
  name: string;
  icons: Map<string, ReactNode>;
}) {
  // The original alone, or an app beside the page's first pick.
  const own = grid.apps.indexOf(name);
  const columns = own > 1 ? [1, own] : [own];
  return (
    <>
      <p className="m-0 mb-2 font-medium">
        {copy.can.replace("{{app}}", name)}
      </p>
      <table className="my-0 w-full text-sm text-[var(--b-text-secondary)]">
        <thead>
          <tr>
            <td />
            {columns.map((i) => (
              <th key={i} scope="col" className="w-10 pb-1.5">
                <span className="flex justify-center [&_img]:size-5!">
                  {icons.get(grid.apps[i] ?? "")}
                </span>
                <span className="sr-only">{grid.apps[i]}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.rows.map((row) => (
            <tr key={row.id}>
              <th scope="row" className="py-1 text-start font-normal">
                {row.name}
              </th>
              {columns.map((i) => (
                <td key={i} className="py-1 text-center">
                  <Mark status={row.values[i] ?? "unknown"} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function DevelopmentPreview({
  name,
  names,
}: {
  name: string;
  names: string[];
}) {
  const item = development(name);
  if (!item) return null;
  const peak = chartPeak(
    names.flatMap((n) => development(n) ?? []).filter(hasChanges),
  );
  return (
    <>
      <p className="m-0 font-medium">
        {copy.releases.replace("{{app}}", name) + releaseSummary(item)}
      </p>
      {hasChanges(item) && (
        <>
          <div className="mt-3">
            <ChangesLine item={item} peak={peak} />
          </div>
          <p className="m-0 mt-2 text-sm text-[var(--b-text-secondary)]">
            {[copy.changes, item.changes.scope].filter(Boolean).join(" ")}
          </p>
        </>
      )}
    </>
  );
}

/** The grades we have for one app. A missing one is left out. */
export function PreviewGrades({
  product,
  products,
  grid,
}: {
  product: GradedProduct;
  products: GradedProduct[];
  grid?: FeatureGrid | undefined;
}) {
  const icons = new Map(products.map(({ name, icon }) => [name, icon]));
  const cells = order.flatMap((i) => {
    const cell = product.cells[i];
    return cell?.value == null
      ? []
      : [{ ...cell, value: cell.value, label: gradeColumns[i + 1] ?? "" }];
  });
  if (!cells.length) return null;
  return (
    <div className="flex gap-6">
      {cells.map((cell) => (
        <GradeLink
          key={cell.label}
          label={cell.label}
          href={"#" + cell.href}
          name={product.name}
          cell={cell}
          preview={
            cell.label === copy.features &&
            grid?.apps.includes(product.name) ? (
              <FeaturePreview grid={grid} name={product.name} icons={icons} />
            ) : cell.label === copy.development ? (
              <DevelopmentPreview
                name={product.name}
                names={products.map((p) => p.name)}
              />
            ) : undefined
          }
        />
      ))}
    </div>
  );
}
