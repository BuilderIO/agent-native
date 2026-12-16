import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  useModStoreAvailable,
  useModStoreLayout,
} from "@agent-native/toolkit/app/house/mod-store-ui";
import { useModsOn } from "@agent-native/toolkit/app/house/mods-provider";
import { useState } from "react";

import { MOD_SLOT_CAPACITY, type ModManifest } from "../../../shared/mods";
import { useDemoMode } from "../experience/DemoModeProvider";
import { Button } from "../ui/button";
import { ModControl } from "./ModControl";

export function ModSlot({
  slot,
  record,
}: {
  slot: "mail.message.toolbar" | "mail.message.footer";
  record: string;
}) {
  const t = useT();
  const demoMode = useDemoMode().enabled;
  const modsOn = useModsOn();
  const canRunMods = useModStoreAvailable(modsOn && !demoMode);
  const layout = useModStoreLayout<ModManifest>(canRunMods);
  const installs = (canRunMods ? (layout.data?.installs ?? []) : [])
    .filter(
      (mod) =>
        mod.installed &&
        mod.status !== "revoked" &&
        mod.manifest.mount.slot === slot,
    )
    .slice(0, MOD_SLOT_CAPACITY);
  const flags = useActionQuery<{ active: string[] }>(
    "mods-record",
    { record },
    {
      enabled: installs.some((mod) => mod.manifest.ui.type === "Toggle"),
    },
  );
  const write = useActionMutation<
    { active: boolean },
    { versionId: string; record: string; active: boolean }
  >("mods-set-record");
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  if (!installs.length) return null;

  async function toggle(id: string, versionId: string, active: boolean) {
    setError(null);
    setOverrides((previous) => ({ ...previous, [id]: active }));
    try {
      await write.mutateAsync({ versionId, record, active });
      await flags.refetch();
    } catch {
      setError(t("mail.mods.writeError"));
    } finally {
      setOverrides(({ [id]: _removed, ...rest }) => rest);
    }
  }

  const group = (
    <div
      role="group"
      aria-label={t("mail.mods.installed")}
      className={
        slot === "mail.message.toolbar"
          ? "contents"
          : "flex min-w-0 flex-wrap items-center gap-2"
      }
    >
      {installs.map((mod) => {
        const active =
          overrides[mod.id] ?? flags.data?.active.includes(mod.id) ?? false;
        return (
          <ModControl
            key={mod.versionId}
            manifest={mod.manifest}
            active={active}
            disabled={!flags.data || overrides[mod.id] !== undefined}
            unavailable={t("mail.mods.unavailable")}
            onToggle={() => void toggle(mod.id, mod.versionId, !active)}
          />
        );
      })}
      {flags.isError ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-xs"
          onClick={() => void flags.refetch()}
        >
          {t("mail.mods.retry")}
        </Button>
      ) : null}
      {error ? (
        <span className="text-xs text-destructive" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
  return slot === "mail.message.toolbar" ? (
    group
  ) : (
    <div className="mail-message-stack">{group}</div>
  );
}
