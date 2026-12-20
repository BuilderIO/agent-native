import { createHash } from "node:crypto";

// These exact README bytes are part of installed package identities. Check any
// edited or newly authored README normally, including the same paths on update.
const originals: Readonly<Partial<Record<string, string>>> = {
  "mods/dbeaver/dbeaver-assistant/README.md":
    "d71d903409a367e2d0f5cd8867e62d567f4556b1aa0652fc134b1eec0cf42048",
  "mods/mailspring/keyboard-triage/README.md":
    "959d266d0a4ecf08c0ff7e631c16adaba8314f88a838a534ced24f6d2162b5f4",
  "mods/appflowy/appflowy-agent-mentions/README.md":
    "d7986b3a113944e15e77049b53f9f7b186fd1e23cb732d179344d9cb3b989b96",
  "mods/openslide/openslide-speaker-teleprompter/README.md":
    "1f19ed876ed86055a05da4f7c2ddb3ecf5e8c3870923b6f9730c9d824d69167c",
};

export function isLegacyModReadme(file: {
  path: string;
  text: string;
}): boolean {
  const expected = originals[file.path];
  return (
    !!expected &&
    createHash("sha256").update(file.text).digest("hex") === expected
  );
}
