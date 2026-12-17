import { LazyCalendarStudio } from "@/components/LazyCalendarStudio";
import { useEventRouteDate } from "@/lib/use-event-route-date";

/**
 * `/event/:id` renders the calendar shell with the event's panel open. The shell reads the id from
 * the path, and the URL stays at `/event/:id` while the event is selected, so a copied link opens
 * the event page.
 */
export default function EventRoute() {
  useEventRouteDate();
  return <LazyCalendarStudio />;
}
