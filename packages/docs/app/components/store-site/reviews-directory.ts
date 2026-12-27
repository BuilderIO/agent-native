import { reviews } from "./guides";
import type { AppGuide } from "./guides/types";

/** The reviews directory: every published review, in listing order. */
export const reviewsDirectory = {
  path: "/apps/reviews/",
  title: "App reviews", // i18n-ignore: English-only directory until Stage 2.
  description: // i18n-ignore: English-only directory until Stage 2.
    "What would you miss if you switched to a free app? Open a review to see how it handles familiar tasks and where you might still need the original.", // i18n-ignore: English-only directory until Stage 2.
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
