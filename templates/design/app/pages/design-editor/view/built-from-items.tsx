import { useActionQuery } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { linkSummaryResultSchema } from "@agent-native/core/shared";
import { MenuItem, MenuLinkItem } from "@agent-native/toolkit/ui/base-ui/menu";
import { ExternalLinkIcon } from "@radix-ui/react-icons";
import type { DesignBrief } from "@shared/design-briefs";

function useBriefPages(
  briefs: readonly DesignBrief[],
  refetchOnMount: boolean | "always" = true,
) {
  const titles = useActionQuery(
    "read-brief-titles",
    { ids: briefs.map((brief) => brief.id) },
    {
      method: "GET",
      enabled: briefs.length > 0,
      staleTime: 5 * 60_000,
      retry: false,
      refetchOnMount,
    },
  );
  const read = titles.isError
    ? null
    : linkSummaryResultSchema.safeParse(titles.data);
  return briefs.map((brief, index) => {
    const summary = read?.success ? read.data.summaries[index] : undefined;
    return {
      brief,
      page: summary?.status === "available" ? summary : null,
    };
  });
}

export function BriefTitlesPrefetch({
  briefs,
}: {
  briefs: readonly DesignBrief[];
}) {
  useBriefPages(briefs);
  return null;
}

export function BuiltFromItems({ briefs }: { briefs: readonly DesignBrief[] }) {
  return useBriefPages(briefs, "always").map(({ brief, page }) => (
    <BuiltFromItem key={`${brief.source}:${brief.id}`} page={page} />
  ));
}

function BuiltFromItem({
  page,
}: {
  page: { title: string; url: string } | null;
}) {
  const t = useT();
  if (!page) {
    return (
      <MenuItem disabled>
        <span className="line-clamp-2 min-w-0 break-words">
          {t("designEditor.fileMenu.builtFromPage")}
        </span>
      </MenuItem>
    );
  }
  return (
    <MenuLinkItem
      href={page.url}
      target="_blank"
      rel="noopener noreferrer"
      trailing={<ExternalLinkIcon aria-hidden />}
    >
      <span className="line-clamp-2 min-w-0 break-words">
        {t("designEditor.fileMenu.builtFrom", { title: page.title })}
      </span>
    </MenuLinkItem>
  );
}
