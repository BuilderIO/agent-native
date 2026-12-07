import { useAgentKitControls } from "../../../design-system/context.js";
import { Skeleton as BaseUiSkeleton } from "../../../ui/base-ui/skeleton.js";
import { Spinner as BaseUiSpinner } from "../../../ui/base-ui/spinner.js";
import { Skeleton as LegacySkeleton } from "../../../ui/skeleton.js";
import { Spinner as LegacySpinner } from "../../../ui/spinner.js";

const BASE_UI_ATTRIBUTES = { "data-agentkit-controls": "base-ui" } as const;
const NO_ATTRIBUTES = {} as const;

/** Spread on an AgentKit root so CSS can key off the opt-in; absent in the default mode. */
export function useAgentKitControlsAttributes():
  | typeof BASE_UI_ATTRIBUTES
  | typeof NO_ATTRIBUTES {
  return useAgentKitControls() === "base-ui"
    ? BASE_UI_ATTRIBUTES
    : NO_ATTRIBUTES;
}

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  if (useAgentKitControls() !== "base-ui") {
    return <LegacySkeleton className={className} {...props} />;
  }
  return <BaseUiSkeleton className={className} {...props} />;
}

export function Spinner(props: React.ComponentProps<typeof LegacySpinner>) {
  if (useAgentKitControls() !== "base-ui") return <LegacySpinner {...props} />;
  const { className, ...rest } = props;
  const label = rest["aria-label"];
  return (
    <BaseUiSpinner
      {...(className === undefined ? {} : { className })}
      {...(label === undefined ? {} : { label })}
    />
  );
}

export { toast } from "../../shared/toast.js";
