import { reviewCards as reviews } from "./guides/review-cards";

/** The reviews directory: every published review, in listing order. */
export const reviewsDirectory = {
  path: "/apps/reviews/",
  title: "App reviews", // i18n-ignore: English-only directory until Stage 2.
  description: // i18n-ignore: English-only directory until Stage 2.
    "What would you miss if you switched to a free app? Open a review to see how it handles familiar tasks and where you might still need the original.",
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
        (review) =>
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
