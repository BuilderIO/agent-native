import { useT } from "@agent-native/core/client/i18n";
import { McpResultView } from "@agent-native/core/client/mcp-result-view";
import {
  pageViewMediaLinks,
  parsePageView,
  type PageView,
} from "@shared/page-view";
import { publicReaderIcon } from "@shared/public-reader";
import { useMemo } from "react";
import type { HeadersArgs, MetaFunction } from "react-router";

import { pageViewBlockRegistry } from "@/blocks/pageViewBlockRegistry";
import { ContentErrorBoundaryBody } from "@/components/ContentErrorBoundary";
import {
  FormMediaLinksContext,
  formMediaLinks,
} from "@/components/editor/form-canvas/form-media-links";
import { MediaDownloadsContext } from "@/components/editor/media-downloads";
import { PublicReaderTitle } from "@/components/public-reader/PublicReader";
import { ReadOnlyMarkdownContent } from "@/components/public-reader/ReadOnlyMarkdownContent";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { messagesByLocale } from "@/i18n-data";

const ROBOTS = "noindex, nofollow";
const FRAME = "mx-auto w-full max-w-3xl px-6 py-8 sm:px-8";
const NO_PAGE_LINKS = {};

export function headers({ loaderHeaders, errorHeaders }: HeadersArgs) {
  const answer = new Headers(errorHeaders ?? loaderHeaders);
  answer.set("X-Robots-Tag", ROBOTS);
  return answer;
}

export const meta: MetaFunction = () => [
  { title: messagesByLocale["en-US"].root.metaTitle },
  { name: "robots", content: ROBOTS },
];

export function ErrorBoundary() {
  return <ContentErrorBoundaryBody />;
}

function PageViewReader({ page, cut }: { page: PageView; cut: boolean }) {
  const t = useT();
  const mediaLinks = useMemo(
    () => formMediaLinks(pageViewMediaLinks(page)),
    [page],
  );
  return (
    <article className={FRAME}>
      <PublicReaderTitle
        title={page.title}
        icon={publicReaderIcon(page.icon ?? null)}
      />
      <div className="content-public-reader-body mt-8">
        <MediaDownloadsContext.Provider value={false}>
          <FormMediaLinksContext.Provider value={mediaLinks}>
            <ReadOnlyMarkdownContent
              documentId={page.id}
              content={page.content}
              clipsAppUrl={null}
              pageLinks={NO_PAGE_LINKS}
              interactiveHtml={null}
              basePath=""
              registry={pageViewBlockRegistry}
            />
          </FormMediaLinksContext.Provider>
        </MediaDownloadsContext.Provider>
      </div>
      {cut ? (
        <p className="mt-8 text-sm text-muted-foreground">
          {t("publicDocument.restInContent")}
        </p>
      ) : null}
    </article>
  );
}

function PageViewLoading() {
  return (
    <div className={FRAME} aria-busy="true">
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="mt-8 h-4 w-full" />
      <Skeleton className="mt-3 h-4 w-5/6" />
    </div>
  );
}

export default function PageViewRoute() {
  const t = useT();
  return (
    <main className="bg-background text-foreground">
      <McpResultView
        parse={parsePageView}
        openButton={Button}
        loading={<PageViewLoading />}
        empty={
          <p className={`${FRAME} text-sm text-muted-foreground`}>
            {t("publicDocument.openToRead")}
          </p>
        }
      >
        {({ data, truncated }) => (
          <PageViewReader
            page={data}
            cut={truncated || data.contentPage?.nextOffset !== undefined}
          />
        )}
      </McpResultView>
    </main>
  );
}
