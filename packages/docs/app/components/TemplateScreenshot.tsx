import { useT } from "@agent-native/core/client/i18n";

import { BuilderImage } from "./builder-image";
import { clipsPreviews } from "./store-site/store-content";

type TemplateScreenshotProps = {
  alt: string;
  className?: string;
  frame?: boolean;
  scaleX?: number;
  sizes: string;
  variants: { dark: string; light: string };
};

export function TemplateScreenshot({
  alt,
  className = "",
  frame = false,
  scaleX,
  sizes,
  variants,
}: TemplateScreenshotProps) {
  const t = useT();
  const chapters = variants.dark === clipsPreviews[0].src;
  const loop = variants.light === clipsPreviews[1].src;
  const style = scaleX ? { transform: `scaleX(${scaleX})` } : undefined;

  return (
    <>
      <BuilderImage
        src={variants.dark}
        width={chapters ? clipsPreviews[0].width : undefined}
        height={chapters ? clipsPreviews[0].height : undefined}
        alt={chapters ? t("store.clipsChaptersAlt") : alt}
        sizes={sizes}
        crossOrigin="anonymous"
        loading="lazy"
        decoding="async"
        style={style}
        className={`theme-img-dark absolute inset-0 block h-full w-full object-cover object-center transition-opacity group-hover:opacity-90 ${className}`}
      />
      <BuilderImage
        src={variants.light}
        width={loop ? clipsPreviews[1].width : undefined}
        height={loop ? clipsPreviews[1].height : undefined}
        alt={loop ? t("store.clipsLoopAlt") : ""}
        aria-hidden={loop ? undefined : true}
        sizes={sizes}
        crossOrigin="anonymous"
        loading="lazy"
        decoding="async"
        style={style}
        className={`theme-img-light absolute inset-0 block h-full w-full object-cover object-center transition-opacity group-hover:opacity-90 ${className}`}
      />
      {frame ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 rounded-xl border border-[var(--b-border-subtle)]"
        />
      ) : null}
    </>
  );
}
