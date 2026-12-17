import { createToolkitAuthPlugin } from "@agent-native/toolkit/app/auth/server";

export default createToolkitAuthPlugin({
  // `/public-booking` is the data endpoint both public pages use (see server/routes/
  // public-booking.post.ts). The people booking and rescheduling are guests, so it is public like the
  // pages themselves.
  publicPaths: [
    "/schedule",
    "/booking/manage",
    "/public-booking",
    // Google Calendar push notices: Google is not signed in; the channel token authenticates it.
    "/google-calendar-push",
    "/__fixtures",
  ],
  workspaceAppPublicPaths: ["/"],
  rootAuth: true,
  marketing: false,
});
