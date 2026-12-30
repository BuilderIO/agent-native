import { useT } from "@agent-native/core/client/i18n";
import { Fragment } from "react";

const labels: Record<string, string> = {
  "Free app, AI may cost extra": "prices.freeAppAi",
  Free: "prices.free",
  "Free tier": "prices.freeTier",
  "Free for non-commercial use": "prices.freeNonCommercial",
  "Free app, 10 GB hosted free": "prices.freeAppHosted",
  "Free software, server extra": "prices.freeServerExtra",
  "Included with Mac": "prices.includedWithMac",
  Unavailable: "prices.unavailable",
};
const periods: Record<string, string> = {
  "/mo": "prices.perMonth",
  "/yr": "prices.perYear",
  " once": "prices.once",
};

/** The text key of a price in our data, and its amount. */
export function priceText(label: string) {
  const [, price, per] = /^(\$[\d,.]+)(\/mo|\/yr| once)$/.exec(label) ?? [];
  return price && per
    ? { key: periods[per], price }
    : { key: labels[label], price: undefined };
}

/**
 * Wraps between words and after hyphens, but never inside a price such as
 * “$9.99/mo”. An amount reads left to right in every language.
 */
export function Price({ label }: { label: string }) {
  const t = useT();
  const { key, price } = priceText(label);
  const text = key ? t(key, { price }) : label;
  return (
    <span>
      {text.split(" ").map((word, i) => (
        <Fragment key={i}>
          {i > 0 && " "}
          {pieces(word).map((piece, at) => {
            const amount = /\d/.test(piece);
            return (
              <span
                key={at}
                dir={amount ? "ltr" : undefined}
                className={
                  amount || !unspaced.test(piece)
                    ? "whitespace-nowrap"
                    : undefined
                }
              >
                {piece}
              </span>
            );
          })}
        </Fragment>
      ))}
    </span>
  );
}

// Chinese and Japanese have no spaces, so their text can wrap anywhere.
const unspaced = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

function pieces(word: string) {
  return /\d/.test(word) ? [word] : (word.match(/[^-]*-|[^-]+/g) ?? []);
}
