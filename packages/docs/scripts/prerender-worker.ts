import { createRequestHandler } from "react-router";

const entry = new URL("../build/server/index.js", import.meta.url);
const render = createRequestHandler(await import(entry.href), "production");

export default async function prerender(request: {
  url: string;
  headers: [string, string][];
}) {
  const response = await render(
    new Request(request.url, { headers: request.headers }),
  );
  return {
    status: response.status,
    headers: Array.from(response.headers),
    body: response.body ? await response.arrayBuffer() : null,
  };
}
