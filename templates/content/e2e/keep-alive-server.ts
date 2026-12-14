import { subscribe } from "node:diagnostics_channel";
import type { Server } from "node:http";

subscribe("http.server.request.start", (message) => {
  (message as { server: Server }).server.keepAliveTimeout = 0;
});
