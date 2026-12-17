import {
  createCustomViewStore,
  customViewSchema,
} from "@agent-native/toolkit/app/house/custom-views";
import {
  compareAndSetAppState,
  readAppState,
} from "@agent-native/core/application-state";

export const calendarCustomViews = createCustomViewStore(
  "calendar-2",
  { read: readAppState, compareAndSet: compareAndSetAppState },
  customViewSchema,
);
