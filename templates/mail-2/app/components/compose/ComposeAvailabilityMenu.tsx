import type { BookingPage } from "../../../shared/booking-pages";
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSubContent,
} from "../ui/dropdown-menu";

export interface ComposeAvailabilityMenuLabels {
  createBookingPage: string;
  insertFreeTimes: string;
  insertFreeTimesAndLink: string;
}

export function ComposeAvailabilityMenuContent({
  labels,
  submenu = false,
  bookingPages = [],
  onSelectBookingPage,
  onCreateBookingPage,
  onInsertFreeTimes,
  onInsertFreeTimesAndLink,
}: {
  labels: ComposeAvailabilityMenuLabels;
  submenu?: boolean;
  bookingPages?: readonly BookingPage[];
  onSelectBookingPage?: ((page: BookingPage) => void) | undefined;
  onCreateBookingPage?: (() => void) | undefined;
  onInsertFreeTimes: () => void;
  onInsertFreeTimesAndLink?: (() => void) | undefined;
}) {
  const Content = submenu ? DropdownMenuSubContent : DropdownMenuContent;
  return (
    <Content
      {...(submenu ? {} : { align: "start" as const })}
      className={
        submenu
          ? "mail-compose-availability-menu mail-compose-mobile-menu"
          : "mail-compose-availability-menu"
      }
    >
      {bookingPages.slice(0, 5).map((page) => (
        <DropdownMenuItem
          key={page.id}
          onSelect={() => onSelectBookingPage?.(page)}
        >
          {page.name}
        </DropdownMenuItem>
      ))}
      <DropdownMenuItem
        disabled={!onCreateBookingPage}
        {...(onCreateBookingPage ? { onSelect: onCreateBookingPage } : {})}
      >
        {labels.createBookingPage}
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={onInsertFreeTimes}>
        {labels.insertFreeTimes}
      </DropdownMenuItem>
      <DropdownMenuItem
        disabled={!onInsertFreeTimesAndLink}
        {...(onInsertFreeTimesAndLink
          ? { onSelect: onInsertFreeTimesAndLink }
          : {})}
      >
        {labels.insertFreeTimesAndLink}
      </DropdownMenuItem>
    </Content>
  );
}
