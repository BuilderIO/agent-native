import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";

import { pictureCredit, picturePrefix } from "./guides/picture-credits";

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
    <p className={`m-0 text-[var(--b-text-secondary)] ${className}`}>
      <PictureCredit src={file} />
    </p>
  );
}

export function PictureCredit({ src }: { src: string }) {
  const locale = useOptionalLocale()?.locale;
  const t = useT();
  const credit = pictureCredit(src);
  if (!credit) return null;
  return (
    <span className="text-sm font-normal">
      {locale &&
      locale !== "en-US" &&
      (credit.prefix === picturePrefix ||
        (src.startsWith("/store-preview/apps/") && !src.endsWith(".mp4")))
        ? t("templateLanding.assets.imageCredits") + " · "
        : credit.prefix}
      {credit.href ? (
        <a href={credit.href} className="underline! underline-offset-4">
          {credit.maker}
        </a>
      ) : (
        credit.maker
      )}
      {credit.suffixKey ? t(credit.suffixKey) : credit.suffix}
    </span>
  );
}
