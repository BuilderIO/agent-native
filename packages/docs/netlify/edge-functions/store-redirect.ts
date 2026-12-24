// Netlify can copy the incoming query onto a 301 with a bare Location.
// Let the Store loader decide whether to redirect, including during rollback.
// Only remove the echo on the way out. Never redirect the destination again.
export default async function storeRedirect(
  request: Request,
  context: { next(): Promise<Response> },
) {
  const source = new URL(request.url);
  const moved = /\/mods\/?$/.test(source.pathname)
    ? source.searchParams.has("mod")
    : source.searchParams.get("tab") === "mods";
  if (
    !moved ||
    !/^\/(?:[a-z]{2}-[a-z]{2}\/)?apps\/?(?:mods\/?)?$/i.test(source.pathname)
  )
    return;

  const response = await context.next();
  const location = response.headers.get("location");
  if (response.status !== 301 || !location) return response;
  const target = new URL(location, source);
  const hub = source.pathname.replace(/\/?(?:mods\/?)?$/, "/mods/");
  if (
    target.origin !== source.origin ||
    !target.pathname.startsWith(hub) ||
    target.searchParams.toString() !== source.searchParams.toString()
  )
    return response;

  const headers = new Headers(response.headers);
  headers.set("location", target.pathname + target.hash);
  return new Response(response.body, { status: response.status, headers });
}

export const config = {
  path: [
    "/apps",
    "/apps/",
    "/apps/mods",
    "/apps/mods/",
    "/:locale/apps",
    "/:locale/apps/",
    "/:locale/apps/mods",
    "/:locale/apps/mods/",
  ],
};
