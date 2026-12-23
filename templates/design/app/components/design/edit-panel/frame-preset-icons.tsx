import {
  ChatBubbleIcon,
  DesktopIcon,
  FileIcon,
  ImageIcon,
  MobileIcon,
} from "@radix-ui/react-icons";
import type { ComponentType } from "react";

import type { FrameSizePresetCategoryKey } from "../inspector";

type GlyphProps = { className?: string };

function Glyph(props: GlyphProps) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 15 15"
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    />
  );
}

function TabletGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <rect x="2.5" y="1.5" width="10" height="12" rx="1.5" />
      <path d="M6.5 11.5h2" />
    </Glyph>
  );
}

function PresentationGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <rect x="1.5" y="2.5" width="12" height="7" rx="1" />
      <path d="M7.5 9.5v2M5 13l2.5-1.5L10 13" />
    </Glyph>
  );
}

function WatchGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <rect x="3.5" y="4" width="8" height="7" rx="2" />
      <path d="M5.5 4V1.5h4V4M5.5 11v2.5h4V11" />
    </Glyph>
  );
}

export const FRAME_PRESET_CATEGORY_ICONS: Record<
  FrameSizePresetCategoryKey,
  ComponentType<GlyphProps>
> = {
  phone: MobileIcon,
  tablet: TabletGlyph,
  desktop: DesktopIcon,
  presentation: PresentationGlyph,
  watch: WatchGlyph,
  paper: FileIcon,
  socialMedia: ChatBubbleIcon,
  adUnit: ImageIcon,
};
