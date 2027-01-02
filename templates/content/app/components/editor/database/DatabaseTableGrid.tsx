import {
  DATABASE_TABLE_GUTTER_WIDTH,
  databaseFrozenColumnIds,
  databaseTableColumnIds,
} from "@shared/database-table-columns";
import {
  createContext,
  createElement,
  useContext,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";

import { cn } from "@/lib/utils";

export const DatabaseTableColumnOrder = createContext<readonly string[]>([]);

export type DatabaseTableLayoutValue = {
  frozenThroughColumnId: string | null | undefined;
  viewportWidth: number | undefined;
  gutterWidth?: number | undefined;
};

export const DatabaseTableLayout = createContext<DatabaseTableLayoutValue>({
  frozenThroughColumnId: undefined,
  viewportWidth: undefined,
});

export function DatabaseTableGrid({
  as = "div",
  propertyIds,
  widths,
  className,
  selectionCell,
  gutterWidth: gutterWidthProp,
  nameCell,
  propertyCells,
  actions,
  actionWidth = 36,
  sizedToColumns = false,
  positionedCells = false,
  ...props
}: HTMLAttributes<HTMLElement> & {
  ref?: Ref<HTMLElement>;
  as?: "div" | "button";
  type?: "button";
  disabled?: boolean;
  propertyIds: string[];
  widths: Record<string, number>;
  selectionCell?: ReactNode;
  gutterWidth?: number;
  nameCell: ReactNode;
  propertyCells: ReactNode[];
  actions?: ReactNode;
  actionWidth?: number;
  sizedToColumns?: boolean;
  positionedCells?: boolean;
}) {
  const Cell = as === "button" ? "span" : "div";
  const order = databaseTableColumnIds(
    propertyIds,
    useContext(DatabaseTableColumnOrder),
  );
  const layout = useContext(DatabaseTableLayout);
  const { frozenThroughColumnId, viewportWidth } = layout;
  const gutterWidth =
    gutterWidthProp ?? layout.gutterWidth ?? DATABASE_TABLE_GUTTER_WIDTH;
  const frozenColumnIds = new Set(
    databaseFrozenColumnIds({ frozenThroughColumnId }, order, {
      widths,
      viewportWidth,
      gutterWidth,
    }),
  );
  const cells = new Map(
    propertyIds.map((id, index) => [id, propertyCells[index]]),
  );
  let stickyLeft = gutterWidth;
  const tracks = [
    `${gutterWidth}px`,
    ...order.map((id) => `${widths[id]}px`),
    ...(actions ? [`${actionWidth}px`] : []),
  ];
  return createElement(
    as,
    {
      ...props,
      className: cn("bg-background", className),
      style: {
        ...props.style,
        gridTemplateColumns: tracks.join(" "),
        ...(sizedToColumns
          ? {
              width: `${tracks.reduce((sum, track) => sum + parseFloat(track), 0)}px`,
              minWidth: "100%",
            }
          : {}),
      },
    },
    <Cell
      key="selection-gutter"
      data-table-selection-gutter=""
      className={cn(
        "sticky start-0 z-20 flex min-w-0 items-center justify-start border-r border-border/35 bg-inherit",
        gutterWidth === 0 && "overflow-hidden border-r-0",
      )}
    >
      {selectionCell}
    </Cell>,
    ...order.map((id, index) => {
      const frozen = frozenColumnIds.has(id);
      const freezeBoundary = frozen && !frozenColumnIds.has(order[index + 1]);
      const left = stickyLeft;
      stickyLeft += widths[id];
      return (
        <Cell
          key={id}
          data-table-column={id}
          data-table-frozen={frozen ? "" : undefined}
          data-table-freeze-boundary={freezeBoundary ? "" : undefined}
          className={cn(
            "grid min-w-0 items-center border-r border-border/35",
            frozen && "sticky z-10 bg-inherit",
            positionedCells && !frozen && "relative",
            freezeBoundary && "border-r border-border/60",
          )}
          style={frozen ? { insetInlineStart: left } : undefined}
        >
          {id === "name" ? nameCell : cells.get(id)}
        </Cell>
      );
    }),
    actions,
  );
}
