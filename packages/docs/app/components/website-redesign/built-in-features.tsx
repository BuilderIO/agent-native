import { useT } from "@agent-native/core/client/i18n";

import { BuilderImage } from "../builder-image";
import { FeatureCell, FeatureGrid } from "./feature-grid";
import { GridInner, PageSection } from "./page-grid";
import { SectionIntro } from "./section-intro";

interface Pillar {
  id: string;
  darkImage?: string;
  lightImage?: string;
}

const PILLARS: Pillar[] = [
  {
    id: "screens",
    darkImage:
      "https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2Fa06ad4fe59284a74a990a1f7002eece4",
    lightImage:
      "https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F9bcf96ce33d84249ab3b1615e713d38e",
  },
  {
    id: "agentChat",
    darkImage:
      "https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F3f97027653004b2da9ac0a7ddbe2e01b",
    lightImage:
      "https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F78ea47b65fa840b4b40a65c9ccc443f6",
  },
  {
    id: "sharedState",
    darkImage:
      "https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F4d4986fc4c2447d0b39260aa65df823a",
    lightImage:
      "https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2Ff291129737ef48c9a77badc32c1d9df8",
  },
  { id: "sharedSql" },
  { id: "skillsMemory" },
  { id: "automations" },
  { id: "agentTeams" },
  { id: "auth" },
  { id: "sharing" },
];

/* The drawings are hidden below three columns, so a tall illustrated cell never
   sits beside a short one. */
function PillarArt({ pillar }: { pillar: Pillar }) {
  if (!pillar.darkImage || !pillar.lightImage) return null;
  const image = {
    alt: "",
    crossOrigin: "anonymous",
    sizes: "(max-width: 1300px) 33vw, 433px",
    loading: "lazy",
    decoding: "async",
  } as const;
  return (
    <div className="relative mt-[var(--spacing-8)] w-full max-w-[433px] mobile:hidden">
      <BuilderImage
        {...image}
        className="theme-img-dark relative block aspect-[104/75] w-full object-cover"
        src={pillar.darkImage}
      />
      <BuilderImage
        {...image}
        className="theme-img-light absolute inset-0 block h-full w-full object-cover"
        src={pillar.lightImage}
      />
    </div>
  );
}

export function BuiltInFeatures() {
  const t = useT();

  return (
    <PageSection>
      <SectionIntro title={t("homepage.builtIn.title")}>
        {t("homepage.builtIn.body")}
      </SectionIntro>

      <GridInner>
        <FeatureGrid>
          {PILLARS.map((pillar) => (
            <FeatureCell
              key={pillar.id}
              art={<PillarArt pillar={pillar} />}
              title={t(`homepage.builtIn.pillars.${pillar.id}.title`)}
              body={t(`homepage.builtIn.pillars.${pillar.id}.body`)}
            />
          ))}
        </FeatureGrid>
      </GridInner>
    </PageSection>
  );
}
