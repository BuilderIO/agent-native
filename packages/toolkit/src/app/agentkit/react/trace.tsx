import { IconChevronRight } from "@tabler/icons-react";
import {
  createContext,
  useContext,
  useId,
  useLayoutEffect,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";

import { Button } from "../../../ui/base-ui/button.js";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "../../../ui/base-ui/collapsible.js";
import { useDeferredDisclosureContent } from "./disclosure-content.js";

/** Omitted status is finished work. */
export type TraceStatus = "running" | "error" | "pending";

function classes(...names: Array<string | false | null | undefined>): string {
  return names.filter(Boolean).join(" ");
}

export function Trace({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="trace"
      className={classes("agentkit-trace", className)}
      {...props}
    />
  );
}

/** Status shows only as color and motion; the title must say it too. */
export function TraceLine({
  className,
  status,
  ...props
}: ComponentProps<"span"> & { status?: TraceStatus | undefined }) {
  return (
    <span
      data-slot="trace-line"
      // Not data-status: rows already carry the protocol status there.
      data-trace-status={status}
      className={classes("agentkit-trace-line", className)}
      {...props}
    />
  );
}

/** A fixed 1rem column, so titles align down the trace. */
export function TraceIcon({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="trace-icon"
      aria-hidden="true"
      className={classes("agentkit-disclosure-icon-slot", className)}
      {...props}
    />
  );
}

/** The accessible name of the step. Truncates; shimmers while running. */
export function TraceTitle({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="trace-title"
      className={classes("agentkit-trace-title", className)}
      {...props}
    />
  );
}

/** A duration or diff stat; never truncates. */
export function TraceDescription({
  className,
  ...props
}: ComponentProps<"span">) {
  return (
    <span
      data-slot="trace-description"
      className={classes("agentkit-trace-description", className)}
      {...props}
    />
  );
}

const TracePanelContext = createContext<{
  id: string;
  open: boolean;
  findable: boolean;
  setFindable: (findable: boolean) => void;
} | null>(null);

export type TraceCollapsibleOpenProps =
  | { open?: undefined; onOpenChange?: (open: boolean) => void }
  | { open: boolean; onOpenChange: (open: boolean) => void };

export function TraceCollapsible({
  className,
  ...props
}: Omit<ComponentProps<"div">, "onToggle"> &
  TraceCollapsibleOpenProps & { defaultOpen?: boolean | undefined }) {
  const id = useId();
  const [findable, setFindable] = useState(false);
  return (
    <Collapsible
      data-slot="trace-collapsible"
      className={classes("agentkit-trace-collapsible", className)}
      render={(element, { open }) => (
        <TracePanelContext.Provider value={{ id, open, findable, setFindable }}>
          <div {...element} data-state={open ? "open" : "closed"} />
        </TracePanelContext.Provider>
      )}
      {...props}
    />
  );
}

/** Wrap a `TraceLine`; adds the chevron. */
export function TraceCollapsibleTrigger({
  className,
  children,
  ...props
}: Omit<ComponentProps<"button">, "type">) {
  const panel = useContext(TracePanelContext);
  return (
    <CollapsibleTrigger
      data-slot="trace-collapsible-trigger"
      aria-controls={panel?.findable || panel?.open ? panel.id : undefined}
      data-expandable="true"
      className={classes("agentkit-disclosure-summary", className)}
      render={<Button type="button" size="md" variant="ghost" color="gray" />}
      {...props}
    >
      {children}
      <IconChevronRight
        aria-hidden="true"
        className="agentkit-icon agentkit-disclosure-chevron"
      />
    </CollapsibleTrigger>
  );
}

/** `keepMounted` hides closed content until found, so find-in-page opens it. */
export function TraceCollapsibleContent({
  keepMounted = false,
  className,
  children,
  ...props
}: Omit<ComponentProps<"div">, "id" | "hidden"> & { keepMounted?: boolean }) {
  const panel = useContext(TracePanelContext);
  const setFindable = panel?.setFindable;
  useLayoutEffect(() => {
    if (!keepMounted || !setFindable) return;
    setFindable(true);
    return () => setFindable(false);
  }, [keepMounted, setFindable]);
  return (
    <CollapsiblePanel
      id={panel?.id}
      data-slot="trace-collapsible-content"
      className={classes("agentkit-trace-content", className)}
      hiddenUntilFound={keepMounted}
      {...props}
    >
      <div className="agentkit-trace-content-inner">
        {keepMounted ? (
          <FindableTraceContent open={panel?.open ?? false}>
            {children}
          </FindableTraceContent>
        ) : (
          children
        )}
      </div>
    </CollapsiblePanel>
  );
}

function FindableTraceContent({
  children,
  open,
}: {
  children: ReactNode;
  open: boolean;
}) {
  const mounted = useDeferredDisclosureContent(open);
  return mounted ? children : null;
}
