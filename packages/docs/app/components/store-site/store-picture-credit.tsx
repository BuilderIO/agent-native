import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";

import { pictureCredit, picturePrefix } from "./guides/picture-credits";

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
        src.startsWith("/store-preview/apps/"))
        ? t("templateLanding.assets.imageCredits") + " · "
        : credit.prefix}
      <a href={credit.href} className="underline! underline-offset-4">
        {credit.maker}
      </a>
      {credit.suffixKey ? t(credit.suffixKey) : credit.suffix}
    </span>
  );
}
