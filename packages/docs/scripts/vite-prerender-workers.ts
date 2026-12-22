import { availableParallelism } from "node:os";
import { resolve } from "node:path";

import { createRequest, sendResponse } from "@remix-run/node-fetch-server";
import { Tinypool } from "tinypool";
import type { Plugin } from "vite";

export function prerenderWorkers(): Plugin {
  return {
    name: "docs-prerender-workers",
    configurePreviewServer(server) {
      // guard:allow-env-credential — React Router sets this build flag only while prerendering.
      if (process.env.IS_RR_BUILD_REQUEST !== "yes") return;
      const threads = Math.min(4, availableParallelism());
      if (threads < 2) return;

      return () => {
        const pool = new Tinypool({
          filename: resolve(server.config.root, "scripts/prerender-worker.ts"),
          minThreads: threads,
          maxThreads: threads,
        });
        server.httpServer.once("close", () => void pool.destroy());
        server.middlewares.use((req, res, next) => {
          if (req.method !== "GET") return next();
          req.url = req.originalUrl;
          const request = createRequest(req, res);
          void pool
            .run({
              url: request.url,
              headers: Array.from(request.headers),
            })
            .then(({ body, status, headers }) =>
              sendResponse(res, new Response(body, { status, headers })),
            )
            .catch(next);
        });
      };
    },
  };
}
