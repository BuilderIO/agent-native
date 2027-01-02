import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";

import { pages, documentFor } from "./pages";
const run = promisify(execFile);
export const binary = realpathSync(join(__dirname, "blood-browser"));
const policy = join(__dirname, "policy.sb");
if (
  createHash("sha256").update(readFileSync(binary)).digest("hex") !==
  "9bc5de89aa49ea70b0384038dcc4b0a37ec0f2f9f2b6380aa913bf1f5ee49e9a"
)
  throw Error("Blood Browser release mismatch");
const extract = `({title:document.title,buttons:Array.from(document.querySelectorAll("button")).map(b=>({id:b.id,label:b.textContent,box:b.getBoundingClientRect()}))})`;
export async function render(
  url: string,
  width: number,
  expanded: boolean,
  click: string | null,
  signal?: AbortSignal,
) {
  const index = pages.findIndex((p) => p.url === url);
  if (
    index < 0 ||
    !Number.isInteger(width) ||
    width < 320 ||
    width > 1800 ||
    typeof expanded !== "boolean" ||
    !(
      click === null ||
      (typeof click === "string" && /^(next|read|p[0-3])$/.test(click))
    )
  )
    throw Error("Unsupported page");
  const actions = [
    ...(expanded ? ["read"] : []),
    ...(click ? [click] : []),
  ].map((id) => ({ click: "#" + id }));
  const stdout = await invoke(
    [
      "--html",
      documentFor(index, width),
      "--block-private-networks",
      "--actions",
      JSON.stringify(actions),
      "--viewport",
      width + "x400",
      "--full-page",
      "--scale",
      "2",
      "--outputs",
      "screenshot,text,data",
      "--script",
      extract,
    ],
    signal,
  );
  const { screenshot, text, data } = JSON.parse(stdout);
  if (
    !screenshot?.base64?.startsWith("iVBOR") ||
    !data?.buttons?.length ||
    !text
  )
    throw Error("No page");
  return {
    png: screenshot.base64,
    text,
    title: data.title,
    buttons: data.buttons,
    height: screenshot.height / 2,
    width: screenshot.width / 2,
  };
}

const article =
  '<!doctype html><html><head><style>body{margin:0;color:#133c34;background:#faf6e9}article{padding:46px 52px;border-top:14px solid #124c45;overflow-wrap:anywhere}p{font:22px Georgia,serif;line-height:1.5}h1{font:52px Georgia,serif;line-height:1.1;margin:18px 0 28px}strong{font:bold 15px sans-serif;letter-spacing:2px;color:#bc5136}</style></head><body><input id="form"><article><strong id="series"></strong><h1 id="title"></h1><svg width="616" height="128" viewBox="0 0 616 128"><rect width="616" height="128" fill="#f8d496"/><circle cx="408" cy="59" r="43" fill="#d45f48"/><path d="M0 18L164 75L223 46L401 101L580 34L616 56V128H0Z" fill="#548c81"/><path d="M0 31L96 75L380 118L488 91L616 54V128H0Z" fill="#163f3d"/></svg><div id="prose"></div></article><script>\ndocument.getElementById("form").oninput=function(e){const d=JSON.parse(e.target.value);document.getElementById("series").textContent=d.series;document.getElementById("title").textContent=d.title;const area=document.getElementById("prose");for(const line of d.body.split("\\n")){const p=document.createElement("p");p.textContent=line;area.appendChild(p)}e.target.remove()}\n</script></body></html>\n';
async function invoke(args: string[], signal?: AbortSignal, actions?: string) {
  const task = run(
    "/usr/bin/sandbox-exec",
    ["-D", "BIN=" + binary, "-f", policy, binary, "render", ...args],
    {
      cwd: "/",
      env: { HOME: "/var/empty", PATH: "/usr/bin:/bin" },
      maxBuffer: 12 * 1024 * 1024,
      timeout: 4500,
      killSignal: "SIGKILL",
      signal,
    },
  );
  task.child.stdin?.on("error", () => {}).end(actions);
  return (await task).stdout;
}
export async function compose(
  series: string,
  title: string,
  body: string,
  signal: AbortSignal,
) {
  if (
    [series, title, body].some(
      (x, i) =>
        typeof x !== "string" ||
        !x.trim() ||
        x.length > [50, 100, 1400][i] ||
        x.includes("\0"),
    ) ||
    body.split("\n").length > 20
  )
    throw Error("Invalid text");
  // Text travels by stdin into a fixed input handler using only textContent.
  const actions = JSON.stringify([
    { type: "#form", text: JSON.stringify({ series, title, body }) },
  ]);
  const stdout = await invoke(
    [
      "--html",
      article,
      "--viewport",
      "720x100",
      "--full-page",
      "--scale",
      "2",
      "--block-private-networks",
      "--actions",
      "@-",
      "--outputs",
      "screenshot,markdown,text",
    ],
    signal,
    actions,
  );
  const { screenshot, markdown, text } = JSON.parse(stdout);
  if (
    !screenshot.base64?.startsWith("iVBOR") ||
    screenshot.width !== 1440 ||
    !text ||
    !markdown
  )
    throw Error("Invalid result");
  return { png: screenshot.base64 as string, markdown: markdown as string };
}
