import { readFileSync } from "node:fs";

export function credentials() {
  const state = JSON.parse(readFileSync(process.env.DENSE_STATE!, "utf8"));
  const cookie = state.cookies.map(({name, value}: {name: string; value: string}) => name + "=" + value).join("; ");
  if (!cookie) throw new Error("Missing local disposable account cookie");
  return { Cookie: cookie, Origin: "http://127.0.0.1:9444", "X-Agent-Native-CSRF": "1" };
}
