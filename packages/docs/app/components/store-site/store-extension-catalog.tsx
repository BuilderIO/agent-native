import { IconChevronDown } from "@tabler/icons-react";

import galleries from "../../../scripts/store-evidence/editors/catalog/gallery-counts.json";
import { extensionMatches, extensionResult } from "./store-file-results";
import { evidenceUrl } from "./store-photo-report-data";

const copy = {
  scope:
    "VS Code uses Microsoft’s Marketplace. The Agent-Native version of VS Code (OSS) uses code-server with Open VSX.",
  listings: "VS Code extension listings",
  method: "How we counted",
  found:
    "extensions recommended by the VS Code, TypeScript and Vue projects are in Open VSX. Microsoft’s Marketplace lists all of them.", // i18n-ignore: English benchmark edition.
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

/** What the graded extension check found, under the compatibility table. */
export function ExtensionCatalog() {
  return (
    <div
      id="extension-catalog"
      className="mt-6 grid min-w-0 scroll-mt-32 gap-4"
    >
      <p className="m-0 leading-relaxed">
        <span className="tabular-nums">
          {extensionResult.passed} of {extensionResult.total}
        </span>{" "}
        {copy.found}
      </p>
      <figure className="m-0 space-y-4">
        <figcaption className="text-sm text-[var(--b-text-secondary)]">
          {copy.listings}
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
      <details className="group">
        <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
          {copy.details}
          <IconChevronDown
            size={16}
            aria-hidden
            className="shrink-0 transition-transform group-open:rotate-180"
          />
        </summary>
        <div className="mt-3 grid gap-3 text-sm leading-relaxed text-[var(--b-text-secondary)]">
          <p className="m-0">{copy.scope}</p>
          <p className="m-0">{copy.caveat}</p>
          <p className="m-0">
            <time dateTime={galleries.measuredAt}>{measured}</time> ·{" "}
            <a
              className="underline! underline-offset-4"
              href={evidenceUrl.replace(
                "/README.md",
                "/editors/catalog/gallery-counts.md",
              )}
            >
              {copy.method}
            </a>
          </p>
        </div>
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
    </div>
  );
}
