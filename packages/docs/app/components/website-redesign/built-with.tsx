import { useT } from "@agent-native/core/client/i18n";

import { apps, firstPartyNames } from "../store-site/store-content";
import { AppRow } from "../store-site/store-tiles";
import { GridInner, PageSection } from "./page-grid";
import { SectionIntro } from "./section-intro";

const ownApps = apps.filter(({ id }) => Object.hasOwn(firstPartyNames, id));

export function BuiltWith() {
  const t = useT();
  return (
    <PageSection>
      <SectionIntro title={t("homepage.builtWith.title")}>
        {t("homepage.builtWith.body")}
      </SectionIntro>
      <GridInner className="-mt-[var(--spacing-6)] px-[var(--spacing-8)] pb-[var(--spacing-16)] mobile:px-[var(--spacing-4)] mobile:pb-[var(--spacing-12)]">
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 mobile:grid-cols-1">
          {ownApps.map((app) => (
            <AppRow key={app.id} app={app} />
          ))}
        </div>
      </GridInner>
    </PageSection>
  );
}
