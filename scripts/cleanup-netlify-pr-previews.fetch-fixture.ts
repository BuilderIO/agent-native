globalThis.fetch = async (input, options) => {
  const url = new URL(
    typeof input === "string" || input instanceof URL ? input : input.url,
  );

  if (url.hostname === "api.github.com") {
    if (url.pathname.endsWith("/pulls/1")) {
      return new Response(JSON.stringify({ state: "closed" }));
    }
    return new Response("[]");
  }

  if (url.hostname === "api.netlify.com") {
    if (options?.method === "DELETE") {
      return new Response(process.env.NETLIFY_DELETE_BODY, { status: 405 });
    }
    return new Response(
      JSON.stringify([
        {
          id: "deploy-1",
          branch: "pr-1",
          title: "GitHub Actions PR preview #1 fixture",
        },
      ]),
    );
  }

  throw new Error(`Unexpected fixture request to ${url.hostname}`);
};
