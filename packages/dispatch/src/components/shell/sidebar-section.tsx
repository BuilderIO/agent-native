import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@agent-native/toolkit/ui/base-ui/collapsible";
import { IconChevronDown } from "@tabler/icons-react";
import { forwardRef, type ReactNode } from "react";

/**
 * A sidebar accordion: a small title that folds its list, and an optional
 * action at the end of the header.
 */
export const SidebarSection = forwardRef<
  HTMLElement,
  {
    id: string;
    title: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    action?: ReactNode;
    children: ReactNode;
  }
>(({ id, title, open, onOpenChange, action, children }, ref) => (
  <section
    ref={ref}
    className="dispatch-side-group"
    aria-label={title}
    data-dispatch-side-section={id}
  >
    <Collapsible open={open} onOpenChange={onOpenChange}>
      <div className="dispatch-side-sec">
        <CollapsibleTrigger className="dispatch-side-sec-title">
          {title}
          <IconChevronDown
            className="dispatch-side-chevron"
            aria-hidden="true"
          />
        </CollapsibleTrigger>
        {action ? (
          <span className="dispatch-side-sec-action">{action}</span>
        ) : null}
      </div>
      <CollapsiblePanel>{children}</CollapsiblePanel>
    </Collapsible>
  </section>
));
SidebarSection.displayName = "SidebarSection";

/** A workspace's fold inside Apps: chevron, name, and its app count. */
export function SidebarSubgroup({
  kind,
  title,
  tooltip,
  count,
  open,
  onOpenChange,
  action,
  children,
}: {
  kind: string;
  title: string;
  tooltip?: string | undefined;
  count?: number | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Collapsible
      open={open}
      onOpenChange={onOpenChange}
      data-dispatch-app-group={kind}
    >
      <div className="dispatch-side-wsrow">
        <CollapsibleTrigger className="dispatch-side-wst" title={tooltip}>
          <IconChevronDown
            className="dispatch-side-chevron"
            aria-hidden="true"
          />
          {title}
        </CollapsibleTrigger>
        <span
          className="dispatch-side-when"
          data-has-action={action ? "true" : undefined}
        >
          {count ? count : null}
        </span>
        {action ? (
          <span className="dispatch-side-wsrow-action">{action}</span>
        ) : null}
      </div>
      <CollapsiblePanel>{children}</CollapsiblePanel>
    </Collapsible>
  );
}
