import { reviews } from "./reviews";

// Other pages need links, thumbnails and the short Store sample. The review
// route itself gets its full article (including stories) from the loader.
export const reviewCards = reviews.map((review) => ({
  id: review.id,
  name: review.name,
  path: review.path,
  original: review.original,
  choice: review.choice,
  description: review.description,
  reason: review.reason,
  window: review.window,
  opensWithClip: review.opensWithClip,
  slides: review.slides,
  pairs: review.pairs,
  outside: review.outside,
  features: review.features,
  table: review.table,
  questions: review.questions,
  reports: review.reports?.map(({ name }) => ({ name })),
}));
