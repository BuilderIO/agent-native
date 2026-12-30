import { Link } from "react-router";

import { GridInner, PageSection } from "../website-redesign/page-grid";
import { methodologyIntro, methodSections } from "./benchmark-methodology";
import { benchmarkIndex, benchmarkMethodology } from "./benchmark-pages";
import { useStorePath } from "./store-site-flag";

export function StoreBenchmarkMethodology() {
  const path = useStorePath();
  function studyLink(href: string) {
    const [pathname = "", fragment] = href.split("#");
    return path(pathname) + (fragment ? "#" + fragment : "");
  }
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges" className="overflow-clip!">
        <GridInner className="flex flex-col gap-10 px-[var(--b-hero-px)] py-10">
          <header>
            <h1 className="m-0 max-w-[19ch] text-balance text-[clamp(2.5rem,4.6vw,4.25rem)] font-medium leading-[1.05] tracking-[-0.045em]">
              {benchmarkMethodology.title}
            </h1>
            <p className="mt-4 mb-0 max-w-[68ch] text-lg leading-relaxed text-[var(--b-text-secondary)]">
              {methodologyIntro}
            </p>
            <Link
              to={path(benchmarkIndex.path)}
              className="mt-5 inline-block text-sm font-medium underline! underline-offset-4"
            >
              {benchmarkIndex.title}
            </Link>
          </header>
          {methodSections.map(({ id, heading, rows }) => (
            <section key={id} id={id} className="min-w-0 scroll-mt-24">
              <h2 className="mt-0 mb-4 text-2xl font-medium tracking-tight">
                {heading}
              </h2>
              <dl className="m-0">
                {rows.map(({ topic, explanation, sources }) => (
                  <div
                    key={topic}
                    className="grid gap-2 border-t border-[var(--b-border-subtle)] py-5 last:pb-0 md:grid-cols-[minmax(13rem,1fr)_3fr] md:gap-8"
                  >
                    <dt className="font-medium">{topic}</dt>
                    <dd className="m-0 max-w-[72ch]">
                      <p className="m-0 leading-relaxed text-[var(--b-text-secondary)]">
                        {explanation}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm [&_a]:underline! [&_a]:underline-offset-4">
                        {sources.map(([name, href]) =>
                          href.startsWith("/") ? (
                            <Link key={href} to={studyLink(href)}>
                              {name}
                            </Link>
                          ) : (
                            <a key={href} href={href}>
                              {name}
                            </a>
                          ),
                        )}
                      </div>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </GridInner>
      </PageSection>
    </div>
  );
}
