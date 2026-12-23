import { pictureCredit } from "./guides/picture-credits";

export function PictureCredit({ src }: { src: string }) {
  const credit = pictureCredit(src);
  if (!credit) return null;
  return (
    <span className="text-sm font-normal">
      {credit.prefix}
      <a href={credit.href} className="underline! underline-offset-4">
        {credit.maker}
      </a>
      {credit.suffix}
    </span>
  );
}
