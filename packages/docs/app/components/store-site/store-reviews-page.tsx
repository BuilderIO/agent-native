import { Fragment } from "react";

import { GridInner, PageSection } from "../website-redesign/page-grid";
import { reviews } from "./guides";
import { pictureCredit } from "./guides/picture-credits";
import type { AppGuide } from "./guides/types";
import { reviewCardCredits } from "./review-card-credits";
import { reviewCardPictures } from "./review-card-pictures";
import { reviewsDirectory } from "./reviews-directory";
import { appClip } from "./store-app-clips";
import { storeApps } from "./store-content";
import { CreditLine } from "./store-guide-parts";
import { StoreDisclaimer } from "./store-parts";
import { PictureCredit } from "./store-picture-credit";
import { reviewLinkLabel } from "./store-review-data";
import { useStorePath } from "./store-site-flag";
import { AppIcon, FeatureCard, smallerCopies } from "./store-tiles";

const title =
  "m-0 text-balance text-[clamp(2rem,4vw,3.75rem)] leading-[1.06] font-medium tracking-[-0.04em] [overflow-wrap:anywhere]";
const intro =
  "m-0 text-pretty text-lg leading-relaxed text-[var(--b-text-secondary)]";

function reviewCard(review: AppGuide) {
  const listed = storeApps.find((entry) => entry.id === review.id);
  const clip = listed ? appClip(listed) : undefined;
  const chosen = clip ? undefined : reviewCardPictures[review.id];
  const shot = chosen ?? review.pairs?.windows[0] ?? review.window;
  const image = clip?.poster ?? shot?.src ?? review.slides.at(0)?.src;
  return { listed, clip, chosen, shot, image };
}

function CardCredits() {
  const lines = reviews.flatMap((review) => {
    const { clip, chosen, image } = reviewCard(review);
    // A clip's credit is filed under its MP4 without the `?v=` version.
    const file = clip?.src.split("?")[0] ?? image;
    const plain = file?.replace(/\?.*$/, "");
    if (!file || !plain || chosen?.note) return [];
    const filed = !!pictureCredit(file);
    const own = clip
      ? undefined
      : review.slides.find((slide) => slide.src.replace(/\?.*$/, "") === plain)
          ?.credit;
    const { note, credits = own ? [own] : [] } = reviewCardCredits[plain] ?? {};
    if (!filed && !note && !credits.length) return [];
    return { name: review.name, file, filed, note, credits };
  });
  lines.sort((a, b) => a.name.localeCompare(b.name, "en"));
  return (
    <section className="text-sm leading-relaxed text-[var(--b-text-secondary)] [&_a]:underline! [&_a]:underline-offset-4">
      <h2 className="m-0 text-sm font-medium text-[var(--b-text-primary)]">
        {/* i18n-ignore: English-only directory until Stage 2. */}
        {"Credits and image notes"}
      </h2>
      {/* i18n-ignore: English-only directory until Stage 2. */}
      <p className="m-0 mt-1">{"Screenshots show sample data."}</p>
      <ul className="m-0 mt-3 list-none gap-10 p-0 md:columns-2">
        {lines.map(({ name, file, filed, note, credits }) => (
          <li
            key={name}
            className="mb-2 break-inside-avoid [overflow-wrap:anywhere]"
          >
            <span className="font-medium text-[var(--b-text-primary)]">
              {name}
            </span>{" "}
            {note} {filed && <PictureCredit src={file} />}
            {credits.map((credit, index) => (
              <Fragment key={credit.text}>
                {(filed || index > 0) && " · "}
                <CreditLine {...credit} />
              </Fragment>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}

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
              const { listed, clip, chosen, shot, image } = reviewCard(review);
              return (
                <FeatureCard
                  key={review.id}
                  to={path(review.path)}
                  name={review.name}
                  summary={review.choice}
                  action={reviewLinkLabel(review.name)}
                  image={image}
                  imageAlt={chosen?.alt}
                  note={chosen?.note}
                  icon={listed && <AppIcon app={listed} size={96} />}
                  video={clip}
                  {...(shot && { dimensions: shot })}
                  srcSet={
                    clip ? smallerCopies(clip.poster, clip.width) : undefined
                  }
                  eager={index < 2}
                  badge={
                    listed && image ? (
                      <AppIcon app={listed} size={36} />
                    ) : undefined
                  }
                />
              );
            })}
          </div>
          <CardCredits />
          <StoreDisclaimer />
        </GridInner>
      </PageSection>
    </div>
  );
}
