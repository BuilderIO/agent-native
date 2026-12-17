import { redirectDocument, type LoaderFunctionArgs } from "react-router";

function joinRedirect({ params }: Pick<LoaderFunctionArgs, "params">) {
  const search = new URLSearchParams({
    referralCode: params.referralCode ?? "",
  });
  return redirectDocument(`/sign-in?${search}`);
}

export function loader(args: Pick<LoaderFunctionArgs, "params">) {
  return joinRedirect(args);
}

export function clientLoader(args: Pick<LoaderFunctionArgs, "params">) {
  return joinRedirect(args);
}
