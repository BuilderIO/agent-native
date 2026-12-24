import { GridInner, PageSection } from "../website-redesign/page-grid";
import { reviews } from "./guides";
import { reviewsDirectory } from "./reviews-directory";
import { appClip } from "./store-app-clips";
import { appScreenshots, storeApps } from "./store-content";
import { appIcon } from "./store-even-icon";
import { StoreDisclaimer } from "./store-parts";
import { reviewLinkLabel } from "./store-review-data";
import { useStorePath } from "./store-site-flag";
import { AppIcon, FeatureCard, smallerCopies } from "./store-tiles";

const title =
  "m-0 text-balance text-[clamp(2rem,4vw,3.75rem)] leading-[1.06] font-medium tracking-[-0.04em] [overflow-wrap:anywhere]";
const intro =
  "m-0 text-pretty text-lg leading-relaxed text-[var(--b-text-secondary)]";

/** Every published review, on the same cards as the Apps and Mods listings. */
export function StoreReviewsPage() {
  const path = useStorePath();
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges">
        <GridInner className="flex flex-col gap-10 px-[var(--b-hero-px)] py-[var(--spacing-12)] md:gap-14">
          <div className="flex flex-col gap-4">
            <h1 className={title}>{reviewsDirectory.title}</h1>
            <p className={intro}>{reviewsDirectory.description}</p>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            {reviews.map((review, index) => {
              const listed = storeApps.find((entry) => entry.id === review.id);
              const clip = listed ? appClip(listed) : undefined;
              const slide = review.slides.at(0);
              const shot =
                review.pairs?.windows[0] ??
                review.window ??
                (listed && !slide ? appScreenshots(listed).at(0) : undefined);
              return (
                <FeatureCard
                  key={review.id}
                  to={path(review.path)}
                  name={review.name}
                  summary={review.choice}
                  action={reviewLinkLabel(review.name)}
                  image={
                    clip?.poster ??
                    shot?.src ??
                    slide?.src ??
                    (listed ? appIcon(listed) : "")
                  }
                  video={clip}
                  {...(shot && { dimensions: shot })}
                  srcSet={
                    clip ? smallerCopies(clip.poster, clip.width) : undefined
                  }
                  eager={index < 2}
                  badge={
                    listed ? <AppIcon app={listed} size={36} /> : undefined
                  }
                />
              );
            })}
          </div>
          <StoreDisclaimer />
        </GridInner>
      </PageSection>
    </div>
  );
}
