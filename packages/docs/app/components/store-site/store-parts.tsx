import { Button } from "../website-redesign/ds/button";
export function StoreCtas() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-[var(--spacing-6)]">
      <Button variant="cta" icon={null} href="/download" className="uppercase">
        Download for macOS
      </Button>
      <Button
        variant="secondary"
        icon={null}
        href="/apps"
        className="uppercase"
      >
        Browse apps
      </Button>
    </div>
  );
}
