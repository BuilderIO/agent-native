import {
  extensionMatches,
  extensionResult,
} from "./store-benchmark-compatibility";
import { evidenceUrl } from "./store-photo-report-data";

const copy = {
  heading: "Extension availability", // i18n-ignore: English benchmark edition.
  summary: // i18n-ignore: English benchmark edition.
    "recommended extensions had the same ID on Open VSX. Microsoft’s Marketplace listed all ten.",
  scope:
    "The Store edition runs VS Code (OSS) through code-server in a browser. It uses Open VSX by default. We checked the extension lists for VS Code, TypeScript and Vue on December 20, 2026. A matching listing doesn’t guarantee that the extension will run.",
  details: "Compare extension IDs",
  yes: "Listed",
  no: "No match",
  sources: "Projects and catalog results",
};
export function ExtensionCatalog() {
  return (
    <section className="min-w-0 space-y-4 border-t border-[var(--b-border-subtle)] pt-7">
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        {copy.heading}
      </h2>
      <p className="max-w-[75ch] leading-relaxed">
        <strong className="tabular-nums">
          {extensionResult.passed}/{extensionResult.total}
        </strong>{" "}
        {copy.summary}
      </p>
      <p className="max-w-[75ch] text-sm leading-relaxed text-[var(--b-text-secondary)]">
        {copy.scope}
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
