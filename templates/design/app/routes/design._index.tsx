import { redirect } from "react-router";

export function loader() {
  return redirect("/home");
}

export default function DesignIndexRoute() {
  return null;
}
