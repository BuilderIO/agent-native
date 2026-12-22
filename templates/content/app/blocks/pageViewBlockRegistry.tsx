import {
  BlockRegistry,
  type BlockReadProps,
  type BlockSpec,
} from "@agent-native/core/blocks/server";

import { analyticsChartBlock } from "@/components/editor/analytics-chart/AnalyticsChartBlock";
import { clipEmbedBlock } from "@/components/editor/clip-embed/ClipEmbedBlock";
import {
  designScreenBlock,
  SavedDesignScreenRead,
} from "@/components/editor/design-screen/DesignScreenBlock";
import { contentFormBlock } from "@/components/editor/form-inline/ContentFormBlock";
import {
  linkCardBlock,
  SavedLinkCardRead,
} from "@/components/editor/link-card/LinkCardBlock";

function namedOnly<T>(spec: BlockSpec<T>): BlockSpec<T> {
  return {
    ...spec,
    Read: ({ title, summary }: BlockReadProps<T>) => (
      <div className="rounded-md border border-border px-3 py-2 text-base leading-7 text-muted-foreground">
        <span>{title?.trim() || spec.label}</span>
        {summary ? <p className="text-sm leading-6">{summary}</p> : null}
      </div>
    ),
  };
}

export const pageViewBlockRegistry = new BlockRegistry();

pageViewBlockRegistry.register(analyticsChartBlock);
pageViewBlockRegistry.register({ ...linkCardBlock, Read: SavedLinkCardRead });
pageViewBlockRegistry.register({
  ...designScreenBlock,
  Read: SavedDesignScreenRead,
});
pageViewBlockRegistry.register(namedOnly(clipEmbedBlock));
pageViewBlockRegistry.register(namedOnly(contentFormBlock));
