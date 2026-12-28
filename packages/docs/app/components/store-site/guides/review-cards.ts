import { reviewCards } from "./review-card-data";

export { reviewCards };
type Card = (typeof reviewCards)[number];
export type ReviewCard = Pick<Card, "id" | "name" | "original" | "slides"> &
  Partial<Card>;

export function reviewCardFor(id: string | undefined) {
  return reviewCards.find((item) => item.id === id);
}
