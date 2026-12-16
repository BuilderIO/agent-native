import { IconBolt, IconCommand } from "@tabler/icons-react";

export function MailCommandGlyph({ className }: { className?: string }) {
  return (
    <>
      <IconBolt
        aria-hidden="true"
        strokeWidth={1.5}
        className={`mail-command-glyph-original ${className ?? ""}`}
      />
      <IconCommand
        aria-hidden="true"
        className={`mail-command-glyph-family ${className ?? ""}`}
      />
    </>
  );
}
