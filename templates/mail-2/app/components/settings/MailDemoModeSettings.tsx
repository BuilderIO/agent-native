import { demoModeChangeSchema } from "@agent-native/toolkit/app/house/demo-mode";
import { useT } from "@agent-native/core/client/i18n";
import { IconPlus, IconX } from "@tabler/icons-react";
import { useId, useState } from "react";

import { useDemoMode } from "../experience/DemoModeProvider";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Switch } from "../ui/switch";
import { Textarea } from "../ui/textarea";

type ListName = "alwaysHide" | "neverHide";

const LIST_CHANGES = {
  alwaysHide: { add: "addAlwaysHide", remove: "removeAlwaysHide" },
  neverHide: { add: "addNeverHide", remove: "removeNeverHide" },
} as const;

function DemoModeList({ name }: { name: ListName }) {
  const t = useT();
  const { settings, change } = useDemoMode();
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const { add, remove } = LIST_CHANGES[name];
  const candidate = demoModeChangeSchema.safeParse({ [add]: [draft] });
  const save = async (next: Parameters<typeof change>[0]) => {
    setPending(true);
    const saved = await change(next);
    setPending(false);
    return saved;
  };
  return (
    <div className="space-y-1">
      <h3 className="text-sm font-medium">{t(`mail.demoMode.${name}`)}</h3>
      <ul className="divide-y divide-border/50">
        {(settings?.[name] ?? []).map((entry) => (
          <li key={entry} className="flex min-h-8 items-center gap-2 text-xs">
            <span>{entry}</span>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="ms-auto size-7"
              aria-label={`${t("mail.demoMode.remove")} ${entry}`}
              disabled={pending}
              onClick={() => void save({ [remove]: [entry] })}
            >
              <IconX aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (candidate.success && !pending)
            void save(candidate.data).then((saved) => {
              if (saved) setDraft("");
            });
        }}
      >
        <Input
          aria-label={t(`mail.demoMode.${name}`)}
          placeholder={t("mail.demoMode.entryPlaceholder")}
          className="h-8 min-w-20 flex-1"
          maxLength={320}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button
          type="submit"
          size="icon"
          variant="ghost"
          className="size-8"
          aria-label={t("mail.demoMode.add")}
          disabled={!candidate.success || pending}
        >
          <IconPlus aria-hidden="true" />
        </Button>
      </form>
    </div>
  );
}

export function MailDemoModeSettings() {
  const t = useT();
  const { enabled, settings, change } = useDemoMode();
  const [draft, setDraft] = useState<string | null>(null);
  const switchId = useId();
  const instructionsId = useId();
  const instructions = draft ?? settings?.instructions ?? "";
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 border-b border-border/60 py-2">
        <label id={switchId} className="text-sm font-medium">
          {t("mail.demoMode.title")}
        </label>
        <Switch
          aria-labelledby={switchId}
          checked={enabled}
          disabled={!settings}
          onCheckedChange={(next) => void change({ enabled: next })}
        />
      </div>
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          void change({ instructions }).then((saved) => {
            if (saved) setDraft(null);
          });
        }}
      >
        <label htmlFor={instructionsId} className="text-sm font-medium">
          {t("mail.demoMode.instructions")}
        </label>
        <Textarea
          id={instructionsId}
          rows={8}
          maxLength={4_000}
          className="text-xs"
          disabled={!settings}
          value={instructions}
          onChange={(event) => setDraft(event.target.value)}
        />
        {draft !== null && draft !== settings?.instructions ? (
          <Button type="submit" size="sm" disabled={!draft.trim()}>
            {t("mail.demoMode.save")}
          </Button>
        ) : null}
      </form>
      <DemoModeList name="alwaysHide" />
      <DemoModeList name="neverHide" />
    </div>
  );
}
