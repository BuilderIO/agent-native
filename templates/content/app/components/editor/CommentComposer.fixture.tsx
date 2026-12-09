import type { ComponentProps } from "react";

import { TooltipProvider } from "@/components/ui/tooltip";

import { CommentComposer } from "./CommentComposer";

export function TestCommentComposer(
  props: ComponentProps<typeof CommentComposer>,
) {
  return (
    <TooltipProvider>
      <CommentComposer {...props} />
    </TooltipProvider>
  );
}
