import { IconPlus, IconSparkles, IconX } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { Button, IconButton } from "../ui/base-ui/button.js";
import { cn } from "../utils.js";

interface ComposerContextBannerBaseProps {
  /** Localized name for the banner's content. */
  ariaLabel: string;
  children: ReactNode;
  /** Localized label for the action that opens or adds context. */
  addContextLabel: string;
  onAddContext: () => void;
  /** Optional decorative icon displayed after the add-context label. */
  addContextIcon?: ReactNode;
  icon?: ReactNode;
  className?: string;
}

export type ComposerContextBannerProps = ComposerContextBannerBaseProps &
  (
    | { dismissLabel?: never; onDismiss?: never }
    | { dismissLabel: string; onDismiss: () => void }
  );

/** Shared informational banner that hosts can place in `composerContextBannerSlot`. */
export function ComposerContextBanner({
  ariaLabel,
  children,
  addContextLabel,
  onAddContext,
  addContextIcon,
  dismissLabel,
  onDismiss,
  icon,
  className,
}: ComposerContextBannerProps) {
  return (
    <aside
      aria-label={ariaLabel}
      data-agent-composer-slot="context-banner"
      className={cn(
        "agent-composer-context-banner mx-auto mb-2 flex w-full max-w-3xl items-center gap-1.5 rounded-lg border border-line bg-surface-canvas px-2.5 py-2 text-xs text-fg-muted",
        className,
      )}
    >
      <span className="shrink-0 text-fg-brand">
        {icon ?? <IconSparkles aria-hidden="true" className="size-4" />}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
      <Button
        className="shrink-0"
        onClick={onAddContext}
        size="sm"
        type="button"
        variant="outline"
      >
        {addContextLabel}
        <span aria-hidden="true">
          {addContextIcon ?? <IconPlus aria-hidden="true" />}
        </span>
      </Button>
      {onDismiss ? (
        <IconButton
          aria-label={dismissLabel}
          className="shrink-0"
          onClick={onDismiss}
          size="sm"
          type="button"
          variant="ghost"
        >
          <IconX aria-hidden="true" />
        </IconButton>
      ) : null}
    </aside>
  );
}
