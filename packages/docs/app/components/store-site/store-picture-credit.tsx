import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import { Fragment } from "react";

import { pictureCredit, picturePrefix } from "./guides/picture-credits";

/** The one look for the credit of a picture or clip: small and quiet, but still readable. */
export const creditText =
  "text-[11px] leading-normal font-normal text-[var(--b-text-tertiary)] [&_a]:underline! [&_a]:decoration-current/60! [&_a]:underline-offset-2 [&_a]:hover:decoration-current!";

/** A clip's credit is filed under its MP4 without the `?v=` version. */
export function ClipCredit({
  src,
  className = "",
}: {
  src: string;
  className?: string;
}) {
  const file = src.split("?")[0] ?? src;
  if (!pictureCredit(file)) return null;
  return (
    <p className={`m-0 ${creditText} ${className}`}>
      <PictureCredit src={file} />
    </p>
  );
}

function SourceLink({ maker, href }: { maker: string; href?: string }) {
  if (!href) return maker;
  return <a href={href}>{maker}</a>;
}

export function PictureCredit({
  src,
  prefixed = true,
}: {
  src: string;
  /** Off where a heading already says these are image credits. */
  prefixed?: boolean;
}) {
  const locale = useOptionalLocale()?.locale;
  const t = useT();
  const credit = pictureCredit(src);
  if (!credit) return null;
  const translated =
    locale &&
    locale !== "en-US" &&
    (credit.prefix === picturePrefix ||
      (src.startsWith("/store-preview/apps/") && !src.endsWith(".mp4")));
  // The English part keeps its own direction on right-to-left pages.
  return (
    <span className={creditText}>
      {translated &&
        prefixed &&
        t("templateLanding.assets.imageCredits") + " · "}
      <bdi>
        {!translated && credit.prefix}
        <SourceLink {...credit} />
        {!credit.suffixKey && credit.suffix}
        {credit.more?.map((source) => (
          <Fragment key={source.maker}>
            {source.prefix}
            <SourceLink {...source} />
            {source.suffix}
          </Fragment>
        ))}
      </bdi>
      {credit.suffixKey && t(credit.suffixKey)}
    </span>
  );
}
