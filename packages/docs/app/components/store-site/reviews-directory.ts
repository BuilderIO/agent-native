import { reviews } from "./guides";
import type { AppGuide } from "./guides/types";

/** The reviews directory: every published review, in listing order. */
export const reviewsDirectory = {
  path: "/apps/reviews/",
  title: "App reviews", // i18n-ignore: English-only directory until Stage 2.
  description: // i18n-ignore: English-only directory until Stage 2.
    "Hands-on reviews of free and open-source apps, with grades, benchmarks and the shortfalls to know before you switch.", // i18n-ignore: English-only directory until Stage 2.
};

export function reviewsDirectoryMarkdown(siteUrl: string) {
  return (
    [
      "# " + reviewsDirectory.title,
      "",
      reviewsDirectory.description,
      "",
      "## Reviews",
      "",
      ...reviews.map(
        (review: AppGuide) =>
          "- [" +
          review.name +
          "](" +
          new URL(review.path, siteUrl).href +
          "): " +
          review.choice,
      ),
    ].join("\n") + "\n"
  );
}
