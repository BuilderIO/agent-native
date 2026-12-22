import { IconArrowRight, IconChevronDown } from "@tabler/icons-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";

import { benchmarkIndex, benchmarkMethodology } from "./benchmark-pages";
import { reviews } from "./guides";
import type { Compatibility, Credit } from "./guides/types";
import { feedbackMeaning } from "./store-community-data";
import { editorPrice } from "./store-comparison-sources";
import { Highlights } from "./store-highlights";
import { reviewCopy } from "./store-review-data";
import { useStorePath } from "./store-site-flag";

const copy = {
  nav: "On this page",
  method: "Sources and grading",
  credits: "Credits",
  license: "License",
  weights:
    "Features count for 40%, file or extension compatibility for 20%, performance for 20%, development for 10% and user feedback for 10%. An app gets an overall grade once it has a grade in every category. A score of 90 earns an A, 75 a B and 50 a C.",
  feedback:
    "The grade counts sources with at least 40 firsthand reports each. The bar shows every firsthand report we read. We never score bug trackers, support forums or reviews of a phone app we don’t compare.",
};

const section =
  "min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8";
const heading = "m-0 text-2xl font-medium tracking-tight";

const sectionLabels = {
  interface: "The apps",
  matrix: "Features",
  "file-compatibility": "Compatibility",
  "extension-catalog": "Compatibility",
  performance: "Performance",
  prices: "Price",
  reports: "User feedback",
  development: "Development",
  customization: "Customization",
  "editor-mods": "Mods",
  mods: "Mods",
  recommendation: "Would we switch?",
  questions: "FAQs",
  scoring: "How we grade",
};
type SectionId = keyof typeof sectionLabels;

export function SectionNav({
  sections,
}: {
  sections: Partial<Record<SectionId, boolean>>;
}) {
  const nav = useRef<HTMLElement>(null);
  const [active, setActive] = useState("");
  const shown = { recommendation: true, questions: true, scoring: true };
  const present: Partial<Record<string, boolean>> = { ...shown, ...sections };
  const links = Object.entries(sectionLabels).filter(([id]) => present[id]);
  const ids = links.map(([id]) => id).join();
  useEffect(() => {
    function update() {
      let current = "";
      for (const id of ids.split(",")) {
        const target = document.getElementById(id);
        if (target && target.getBoundingClientRect().top <= 150) current = id;
      }
      setActive(current);
    }
    update();
    window.addEventListener("scroll", update, { passive: true, capture: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [ids]);
  useEffect(() => {
    const bar = nav.current;
    const link = bar?.querySelector<HTMLElement>("[aria-current]");
    if (bar && link && bar.scrollWidth > bar.clientWidth)
      bar.scrollLeft =
        link.offsetLeft - (bar.clientWidth - link.offsetWidth) / 2;
  }, [active]);
  return (
    <nav
      ref={nav}
      aria-label={copy.nav}
      className="sticky top-16 z-30 -mt-4 flex gap-5 overflow-x-auto border-y border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] py-3 text-sm whitespace-nowrap text-[var(--b-text-secondary)] md:-mt-8"
    >
      <select
        className="w-full min-w-0 bg-[var(--b-bg-page)] text-base text-[var(--b-text-primary)] lg:hidden"
        aria-label={copy.nav}
        value={active}
        onChange={(event) => {
          window.location.hash = event.target.value;
        }}
      >
        <option value="" disabled>
          {copy.nav}
        </option>
        {links.map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
      {links.map(([id, label]) => (
        <a
          key={id}
          className="hidden lg:block hover:text-[var(--b-text-primary)] aria-[current=location]:text-[var(--b-text-primary)] last:ms-auto last:text-[var(--b-text-link)]"
          aria-current={active === id ? "location" : undefined}
          href={"#" + id}
        >
          {label}
        </a>
      ))}
    </nav>
  );
}

export function Prices({
  names,
  plans,
}: {
  names: readonly string[];
  plans?: string | undefined;
}) {
  return (
    <section id="prices" className={"grid gap-4 " + section}>
      <h2 className={heading}>{reviewCopy.cost}</h2>
      {plans && (
        <p className="m-0 max-w-[74ch] text-base leading-relaxed text-[var(--b-text-secondary)]">
          <Highlights text={plans} />
        </p>
      )}
      <dl className="m-0 max-w-3xl">
        {names.map((name) => {
          const price = editorPrice(name);
          const review = reviews.find((item) => item.name === name);
          return (
            <div
              className="grid grid-cols-[1fr_auto] gap-2 border-b border-[var(--b-border-subtle)] py-3"
              key={name}
            >
              <dt>
                {review ? (
                  <a className="hover:underline" href={review.path}>
                    {name}
                  </a>
                ) : (
                  name
                )}
              </dt>
              <dd className="m-0">
                <a
                  className="text-sm font-medium underline! underline-offset-4"
                  href={price.url}
                >
                  {price.label}
                </a>
              </dd>
              <dd className="col-span-2 m-0 text-sm text-[var(--b-text-secondary)]">
                <Highlights text={price.note} />
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

export function FileCompatibility({
  heading: title,
  body,
  evidence,
}: Omit<Compatibility, "samples">) {
  return (
    <section id="file-compatibility" className={"grid gap-4 " + section}>
      <h2 className={heading}>{title}</h2>
      {body.split("\n\n").map((paragraph) => (
        <p
          key={paragraph}
          className="m-0 max-w-[72ch] text-base leading-relaxed text-[var(--b-text-secondary)]"
        >
          <Highlights text={paragraph} />
        </p>
      ))}
      <a
        className="w-fit text-sm font-medium underline! underline-offset-4"
        href={evidence.href}
      >
        {evidence.label}
      </a>
    </section>
  );
}

export function CreditLine({ text, href, license }: Credit) {
  return (
    <>
      {href ? <a href={href}>{text}</a> : text}
      {license && (
        <>
          {" · "}
          <a href={license}>{copy.license}</a>
        </>
      )}
    </>
  );
}

export function Credits({ items }: { items: Credit[] }) {
  return (
    <section id="credits" className={"grid gap-4 " + section}>
      <h2 className={heading}>{copy.credits}</h2>
      <ul className="m-0 list-none space-y-2 p-0 text-sm text-[var(--b-text-secondary)] [&_a]:underline! [&_a]:underline-offset-4">
        {items.map((item) => (
          <li key={item.text}>
            <CreditLine {...item} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HowWeGrade({ children }: { children: ReactNode }) {
  const path = useStorePath();
  const text = "m-0 max-w-[80ch] leading-relaxed";
  return (
    <section id="scoring" className={section}>
      <h2 className={heading}>{reviewCopy.methodology}</h2>
      <details className="group mt-3 border-b border-[var(--b-border-subtle)]">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-5 py-5 text-lg leading-snug [&::-webkit-details-marker]:hidden">
          {copy.method}
          <IconChevronDown
            size={18}
            aria-hidden
            className="shrink-0 group-open:rotate-180"
          />
        </summary>
        <div className="grid gap-4 pb-6 text-[var(--b-text-secondary)]">
          <p className={text}>{copy.weights}</p>
          <p className={text}>
            <Highlights
              text={`**User feedback.** ${feedbackMeaning} ${copy.feedback}`}
            />
          </p>
          {children}
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-[var(--b-text-primary)] [&_a]:underline! [&_a]:underline-offset-4">
            <Link to={path(benchmarkMethodology.path)}>
              {benchmarkMethodology.title}
            </Link>
            <Link to={path(benchmarkIndex.path)}>{benchmarkIndex.title}</Link>
          </div>
        </div>
      </details>
    </section>
  );
}

export function RelatedGuides({
  title,
  items,
}: {
  title: string;
  items: { name: string; path: string; icon: ReactNode; detail?: string }[];
}) {
  const path = useStorePath();
  return (
    <nav aria-labelledby="related-guides" className={section}>
      <h2 className={heading} id="related-guides">
        {title}
      </h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const [page = "", hash] = item.path.split("#");
          return (
            <Link
              key={item.path}
              to={path(page) + (hash ? "#" + hash : "")}
              className="flex min-w-0 items-center gap-3 rounded-xl border border-[var(--b-border-subtle)] p-4 text-[var(--b-text-primary)] no-underline! hover:border-[var(--b-border-default)] hover:bg-[var(--b-bg-raised)]"
            >
              {item.icon}
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{item.name}</span>
                {item.detail && (
                  <span className="block text-sm text-[var(--b-text-secondary)]">
                    {item.detail}
                  </span>
                )}
              </span>
              <IconArrowRight
                size={17}
                className="shrink-0 text-[var(--b-text-secondary)] rtl:rotate-180"
                aria-hidden
              />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
