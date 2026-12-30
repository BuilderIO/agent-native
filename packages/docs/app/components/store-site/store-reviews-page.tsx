import { useT } from "@agent-native/core/client/i18n";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";

import type { ReviewScores } from "../../lib/store-report.server";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { reviews } from "./guides";
import { pictureCredit } from "./guides/picture-credits";
import type { AppGuide } from "./guides/types";
import { fullCredits } from "./guides/works";
import { reviewCardCredits } from "./review-card-credits";
import { reviewCardPictures } from "./review-card-pictures";
import { reviewsDirectory } from "./reviews-directory";
import { appClip } from "./store-app-clips";
import { CategoryFilter, categoryFrom } from "./store-category-filter";
import { storeApps } from "./store-content";
import { Grade } from "./store-grade";
import { StoreDisclaimer } from "./store-parts";
import { CreditLine, creditText, PictureCredit } from "./store-picture-credit";
import { useStorePath } from "./store-site-flag";
import { AppIcon, FeatureCard } from "./store-tiles";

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
    const { note, credits = [own ?? []].flat() } =
      reviewCardCredits[plain] ?? {};
    if (!filed && !note && !credits.length) return [];
    return { name: review.name, file, filed, note, credits };
  });
  lines.sort((a, b) => a.name.localeCompare(b.name, "en"));
  return (
    <section className="text-sm leading-relaxed text-[var(--b-text-secondary)]">
      <h2 className="m-0 text-sm font-medium text-[var(--b-text-primary)]">
        <a href={fullCredits} className="hover:underline!">
          {/* i18n-ignore: English-only directory until Stage 2. */}
          {"Credits and image notes"}
        </a>
      </h2>
      {/* i18n-ignore: English-only directory until Stage 2. */}
      <p className="m-0 mt-1">{"Screenshots show sample data."}</p>
      <ul
        className={"m-0 mt-3 list-none gap-10 p-0 md:columns-2 " + creditText}
      >
        {lines.map(({ name, file, filed, note, credits }) => (
          <li
            key={name}
            className="mb-2 break-inside-avoid [overflow-wrap:anywhere]"
          >
            <span className="font-medium text-[var(--b-text-primary)]">
              {name}
            </span>{" "}
            {note} {filed && <PictureCredit src={file} />}
            {filed && credits.length > 0 && " · "}
            <CreditLine credits={credits} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Every published review, on the same cards as the Apps and Mods listings. */
export function StoreReviewsPage({ scores }: { scores: ReviewScores }) {
  const t = useT();
  const path = useStorePath();
  const [params, setParams] = useSearchParams();
  // The server sends one page for every address, so the filter starts after it loads.
  const [loaded, setLoaded] = useState(false);
  useEffect(() => setLoaded(true), []);
  const category = categoryFrom(loaded ? params.get("category") : null);
  const shown = reviews.filter(
    ({ id }) => category === "all" || scores[id]?.category === category,
  );
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges">
        <GridInner className="flex flex-col gap-8 px-[var(--b-hero-px)] py-[var(--spacing-12)]">
          <div className="flex flex-col gap-4">
            <h1 className={title}>{reviewsDirectory.title}</h1>
            <p className={intro}>{reviewsDirectory.description}</p>
          </div>
          <div className="flex flex-col gap-6">
            <CategoryFilter
              label="Filter reviews by category" // i18n-ignore: English-only directory until Stage 2.
              value={category}
              onChange={(id) =>
                setParams(
                  (previous) => {
                    const next = new URLSearchParams(previous);
                    if (id === "all") next.delete("category");
                    else next.set("category", id);
                    return next;
                  },
                  { preventScrollReset: true },
                )
              }
            />
            <div className="store-review-list flex flex-col">
              {shown.map((review, index) => {
                const score = scores[review.id]?.score ?? null;
                const { listed, clip, chosen, shot, image } =
                  reviewCard(review);
                return (
                  <FeatureCard
                    key={review.id}
                    to={path(review.path)}
                    name={review.name}
                    summary={index === 0 ? review.description : review.reason}
                    hero={index === 0}
                    compact={index > 0}
                    action={t("store.viewDetails")}
                    icon={listed && <AppIcon app={listed} size={52} />}
                    image={image}
                    imageAlt={chosen?.alt}
                    note={chosen?.note}
                    video={clip}
                    {...(shot && { dimensions: shot })}
                    eager={index < 2}
                    grade={
                      score !== null && (
                        <span className="shrink-0">
                          {/* i18n-ignore: English-only directory until Stage 2. */}
                          <span className="sr-only">{"Overall grade "}</span>
                          <Grade value={score} />
                        </span>
                      )
                    }
                  />
                );
              })}
            </div>
          </div>
          <CardCredits />
          <StoreDisclaimer />
        </GridInner>
      </PageSection>
    </div>
  );
}
