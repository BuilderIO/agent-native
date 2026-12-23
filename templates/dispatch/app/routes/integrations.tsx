import { redirect, type LoaderFunctionArgs } from "react-router";

export function loader({ request }: LoaderFunctionArgs) {
  const target = new URL(request.url);
  target.pathname = target.pathname.replace(
    /\/integrations\/?$/,
    "/settings/integrations",
  );
  return redirect(`${target.pathname}${target.search}`);
}

export function clientLoader({ request }: LoaderFunctionArgs) {
  const target = new URL(request.url);
  target.pathname = target.pathname.replace(
    /\/integrations\/?$/,
    "/settings/integrations",
  );
  return redirect(`${target.pathname}${target.search}`);
}
