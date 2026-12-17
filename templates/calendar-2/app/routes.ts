import {
  index,
  layout,
  route,
  type RouteConfig,
} from "@react-router/dev/routes";

// Every route that shows the calendar shell is a child of one pathless layout, so the shell stays
// mounted across them (client-side-routing skill). The layout renders the shell itself and never an
// Outlet; the child entries exist for matching and params only.
const studioRoutes = [
  index("routes/home.tsx", { id: "index" }),
  route("add-calendar-account", "routes/home.tsx", {
    id: "add-calendar-account",
  }),
  route("shortcuts", "routes/home.tsx", { id: "shortcuts" }),
  route("event/create", "routes/home.tsx", { id: "event-create" }),
  route("change-email", "routes/home.tsx", { id: "change-email" }),
  // The event page: one path per event, not a query parameter on Home.
  route("event/:eventId", "routes/event.$eventId.tsx"),
  route("week/:year?/:month?/:day?", "routes/home.tsx", { id: "week" }),
  route("day/:year?/:month?/:day?", "routes/home.tsx", { id: "day" }),
  route("month/:year?/:month?", "routes/home.tsx", { id: "month" }),
  route("year/:year", "routes/home.tsx", { id: "year" }),
  route("settings/:page/:sub", "routes/home.tsx", { id: "settings-detail" }),
  route("settings/*", "routes/home.tsx", { id: "settings" }),
  route("search", "routes/search.tsx"),
];

const otherRoutes = [
  route("home", "routes/home-alias.tsx"),
  route("tasks", "routes/tasks.tsx", { id: "tasks" }),
  route("tasks/new", "routes/tasks.tsx", { id: "task-create" }),
  route("card/day", "routes/card.day.tsx"),
  route("google-permissions", "routes/google-permissions.tsx"),
  route("join/:referralCode", "routes/join.tsx"),
  route("schedule/:id/:slug", "routes/schedule.$id.$slug.tsx"),
  route("booking/manage/:token", "routes/booking.manage.$token.tsx"),
  route(":year/:month?/:day?", "routes/date.tsx"),
  route("*", "routes/date.tsx", { id: "unopenable-path" }),
];

/** The leaf routes in match order, without the layout; route specs match against this list. */
export const flatRoutes = [...studioRoutes, ...otherRoutes];

export default [
  layout("routes/studio-shell.tsx", studioRoutes),
  ...otherRoutes,
] satisfies RouteConfig;
