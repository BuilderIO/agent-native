import { useT } from "@agent-native/core/client/i18n";

import { pictureCredit } from "./guides/picture-credits";
import type { Credit } from "./guides/types";
import { creditParts, fullCredits } from "./guides/works";
import { useEvidenceLabel } from "./store-evidence-labels";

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

/** Names keep their own direction on right-to-left pages. */
export function CreditLine({ credits }: { credits: readonly Credit[] }) {
  const translate = useEvidenceLabel();
  if (!credits.length) return null;
  const words = credits.map((credit) => ({
    ...credit,
    text: translate(credit.text),
  }));
  return (
    <bdi>
      {creditParts(words).map((part, i) =>
        typeof part === "string" ? (
          part
        ) : (
          <a key={i} href={part.href} target="_blank" rel="noreferrer">
            {part.text}
          </a>
        ),
      )}
    </bdi>
  );
}

export function PictureCredit({ src }: { src: string }) {
  const t = useT();
  const filed = pictureCredit(src);
  if (!filed) return null;
  return (
    <span className={creditText}>
      {filed.note && (
        <span
          className={
            filed.note === "store.modDetail.spedUp" ? "sr-only" : undefined
          }
        >
          {t(filed.note) + " "}
        </span>
      )}
      <CreditLine credits={filed.credits} />
    </span>
  );
}

/** Titles, sources, licenses and changes, one click from the short credits. */
export function FullCredits({ href = fullCredits }: { href?: string }) {
  const t = useT();
  return (
    <p className={"m-0 " + creditText}>
      <a href={href}>{t("templateLanding.assets.imageCredits")}</a>
    </p>
  );
}
