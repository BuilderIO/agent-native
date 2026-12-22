import galleries from "../../../scripts/store-evidence/editors/catalog/gallery-counts.json";
import {
  extensionMatches,
  extensionResult,
} from "./store-benchmark-compatibility";
import { evidenceUrl } from "./store-photo-report-data";

const copy = {
  heading: "Extension availability", // i18n-ignore: English benchmark edition.
  scope:
    "VS Code uses Microsoft’s Marketplace. The Store edition of VS Code (OSS) runs in a browser through code-server and uses Open VSX by default.",
  listings: "VS Code extension listings",
  method: "How we counted",
  sample:
    "We checked the extensions recommended by the VS Code, TypeScript and Vue projects.",
  summary: "IDs appeared in Open VSX. Microsoft’s Marketplace listed all ten.", // i18n-ignore: English benchmark edition.
  caveat:
    "The compatibility score uses these ID matches. We didn’t test whether the extensions run in the browser.",
  details: "Compare extension IDs",
  yes: "Listed",
  no: "No match",
  sources: "Projects and catalog results",
};
const largest = Math.max(...galleries.registries.map((r) => r.listings));
const measured = new Date(galleries.measuredAt).toLocaleDateString("en-US", {
  dateStyle: "long",
  timeZone: "UTC",
});

export function ExtensionCatalog() {
  return (
    <section
      id="extension-catalog"
      className="min-w-0 space-y-4 border-t border-[var(--b-border-subtle)] pt-7"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        {copy.heading}
      </h2>
      <p className="max-w-[75ch] leading-relaxed">{copy.scope}</p>
      <figure className="m-0 max-w-3xl space-y-4 py-2">
        <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm text-[var(--b-text-secondary)]">
          <span>
            {copy.listings} ·{" "}
            <time dateTime={galleries.measuredAt}>{measured}</time>
          </span>
          <a
            className="underline! underline-offset-4"
            href={evidenceUrl.replace(
              "/README.md",
              "/editors/catalog/gallery-counts.md",
            )}
          >
            {copy.method}
          </a>
        </figcaption>
        <ul className="m-0 list-none space-y-4 p-0">
          {galleries.registries.map(({ name, listings }) => (
            <li
              key={name}
              className="grid grid-cols-[1fr_auto] items-baseline gap-x-3 gap-y-2 text-sm"
            >
              <span>{name}</span>
              <span className="text-base tabular-nums">
                {listings.toLocaleString("en-US")}
              </span>
              <div
                aria-hidden
                className="col-span-2 h-2 overflow-hidden rounded-full bg-[var(--b-border-subtle)]"
              >
                <div
                  className="h-full rounded-full bg-sky-300 light:bg-sky-700"
                  style={{ width: `${(listings / largest) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </figure>
      <p className="max-w-[75ch] leading-relaxed">
        {copy.sample}{" "}
        <span className="tabular-nums">
          {extensionResult.passed}/{extensionResult.total}
        </span>{" "}
        {copy.summary}
      </p>
      <p className="max-w-[75ch] text-sm leading-relaxed text-[var(--b-text-secondary)]">
        {copy.caveat}
      </p>
      <details>
        <summary className="cursor-pointer text-sm font-medium">
          {copy.details}
        </summary>
        <dl className="my-4 text-sm">
          {extensionMatches.map(({ id, listed }) => (
            <div
              key={id}
              className="flex items-baseline justify-between gap-4 border-t border-[var(--b-border-subtle)] py-2"
            >
              <dt className="min-w-0 [overflow-wrap:anywhere]">
                <a
                  className="underline! underline-offset-4"
                  href={
                    "https://marketplace.visualstudio.com/items?itemName=" + id
                  }
                >
                  {id}
                </a>
              </dt>
              <dd className="m-0 shrink-0">
                {listed ? (
                  <a
                    className="text-emerald-300 underline! underline-offset-4 light:text-emerald-800"
                    href={
                      "https://open-vsx.org/extension/" + id.replace(".", "/")
                    }
                  >
                    {copy.yes}
                  </a>
                ) : (
                  <span className="text-amber-200 light:text-amber-800">
                    {copy.no}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
        <a
          className="text-sm underline! underline-offset-4"
          href={evidenceUrl.replace("/README.md", "/editors/catalog/README.md")}
        >
          {copy.sources}
        </a>
      </details>
    </section>
  );
}
