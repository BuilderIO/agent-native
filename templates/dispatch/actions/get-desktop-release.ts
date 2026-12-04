import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { getDesktopRelease } from "../server/lib/desktop-release.js";

export default defineAction({
  description:
    "Get the latest Agent-Native desktop app release: version, publish date, and installer download links per platform. Use it to answer where to download the desktop app.",
  schema: z.object({}),
  outputSchema: z.object({
    version: z.string(),
    tag: z.string(),
    pub_date: z.string().nullable(),
    assets: z.array(
      z.object({
        name: z.string(),
        url: z.string(),
        size: z.number(),
        kind: z.enum([
          "mac-universal",
          "mac-arm64",
          "mac-x64",
          "windows-exe",
          "linux-appimage",
          "linux-deb",
          "linux-rpm",
        ]),
      }),
    ),
  }),
  http: { method: "GET" },
  readOnly: true,
  run: async () => getDesktopRelease(),
});
