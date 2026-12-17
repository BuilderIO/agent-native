import { Link } from "@/components/ui/base-ui/link";
import * as Design from "@/components/ui/base-ui/tooltip";
import * as Original from "@/components/ui/tooltip";
import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from "react";

import { useIsHouseSkin } from "@/components/house/kit";

export function SettingsLink(
  props: Omit<ComponentPropsWithoutRef<"a">, "color">,
) {
  return useIsHouseSkin() ? <Link {...props} /> : <a {...props} />;
}

export function SettingsHint({
  children,
  content,
  className,
  side,
}: {
  children: ReactElement;
  content: ReactNode;
  className?: string;
  side?: "top";
}) {
  return useIsHouseSkin() ? (
    <Design.Tooltip>
      <Design.TooltipTrigger render={children} delay={0} />
      <Design.TooltipPopup
        data-app-theme="design"
        className={className}
        side={side ?? "top"}
      >
        {content}
      </Design.TooltipPopup>
    </Design.Tooltip>
  ) : (
    <Original.TooltipProvider delayDuration={0}>
      <Original.Tooltip>
        <Original.TooltipTrigger asChild>{children}</Original.TooltipTrigger>
        <Original.TooltipContent
          {...(side ? { side } : {})}
          className={className}
        >
          {content}
        </Original.TooltipContent>
      </Original.Tooltip>
    </Original.TooltipProvider>
  );
}
