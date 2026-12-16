import { Switch } from "@agent-native/toolkit/ui/switch";

import messages from "../../i18n/en-US";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";
import {
  saveMailSetting,
  useMailSettings,
  type MailSettingsTranslator,
} from "./mail-settings-store";

type AutoChoice = "needs-followup" | "external" | "none";

const AUTO_CHOICES: ReadonlyArray<{
  value: AutoChoice;
  label: string;
  labelKey: string;
}> = [
  {
    value: "needs-followup",
    label: "All messages that need a follow-up",
    labelKey: "mail.reminderDialog.autoNeedsFollowup",
  },
  {
    value: "external",
    label: "All messages with an external recipient",
    labelKey: "mail.reminderDialog.autoExternal",
  },
  {
    value: "none",
    label: "No messages",
    labelKey: "mail.reminderDialog.autoNone",
  },
];

const FIELD =
  "h-7 rounded-md border border-border bg-transparent px-2 text-sm text-foreground outline-none focus-visible:ring-1 focus-visible:ring-ring";

export function MailReminderSettingsDialogBody({
  t,
}: {
  t: MailSettingsTranslator;
}) {
  const settings = useMailSettings();
  const choice: AutoChoice = settings.reminderAutoEnabled
    ? settings.reminderAutoMode
    : "none";

  return (
    <div className="space-y-4 text-sm" data-mail-reminder-settings>
      <div
        className="flex flex-wrap items-center gap-2"
        data-mail-reminder-default-sentence
      >
        <span>{t("mail.reminderDialog.prepIn", { defaultValue: "in" })}</span>
        <input
          aria-label={t("mail.reminderDialog.daysAria", {
            defaultValue: "Days",
          })}
          className={`${FIELD} w-14`}
          max={30}
          min={1}
          onChange={(event) => {
            const days = Number(event.target.value);
            if (Number.isInteger(days) && days >= 1 && days <= 30) {
              saveMailSetting("reminderDays", days);
            }
          }}
          type="number"
          value={settings.reminderDays}
        />
        <span>
          {t(
            settings.reminderDays === 1
              ? "mail.reminderDialog.unitDay"
              : "mail.reminderDialog.unitDays",
            { defaultValue: settings.reminderDays === 1 ? "day" : "days" },
          )}{" "}
          {t("mail.reminderDialog.unitAt", { defaultValue: "at" })}
        </span>
        <input
          aria-label={t("mail.reminderDialog.timeAria", {
            defaultValue: "Time",
          })}
          className={FIELD}
          onChange={(event) => {
            if (event.target.value)
              saveMailSetting("reminderTime", event.target.value);
          }}
          type="time"
          value={settings.reminderTime}
        />
        <select
          aria-label={t("mail.reminderDialog.conditionAria", {
            defaultValue: "Reminder condition",
          })}
          className={FIELD}
          onChange={(event) =>
            saveMailSetting(
              "reminderReplyRule",
              event.target.value as "if-no-reply" | "regardless",
            )
          }
          value={settings.reminderReplyRule}
        >
          <option value="if-no-reply">
            {t("mail.reminderDialog.ifNoReply", {
              defaultValue: "If no reply",
            })}
          </option>
          <option value="regardless">
            {t("mail.reminderDialog.regardless", {
              defaultValue: "Regardless",
            })}
          </option>
        </select>
      </div>

      <section data-mail-reminder-weekdays>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-medium">
            {t("mail.reminderDialog.weekdaysOnly", {
              defaultValue: "Weekdays Only",
            })}
          </h3>
          <Switch
            aria-label={t("mail.reminderDialog.weekdaysOnly", {
              defaultValue: "Weekdays Only",
            })}
            checked={settings.reminderWeekdaysOnly}
            onCheckedChange={(checked) =>
              saveMailSetting("reminderWeekdaysOnly", checked)
            }
          />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("mail.reminderDialog.weekdaysDescription", {
            defaultValue: messages.mail.reminderDialog.weekdaysDescription,
          })}
        </p>
      </section>

      <section data-mail-reminder-auto>
        <h3 className="flex items-center gap-1.5 text-sm font-medium">
          {t("mail.reminderDialog.autoReminders", {
            defaultValue: "Auto Reminders",
          })}
          <span
            className="inline-flex items-center gap-0.5 rounded-sm bg-accent px-1 text-[10px] leading-4 text-muted-foreground"
            data-mail-reminder-ai-badge
          >
            AI
          </span>
        </h3>
        <RadioGroup
          aria-label={t("mail.reminderDialog.autoReminders", {
            defaultValue: "Auto Reminders",
          })}
          className="mt-2 gap-2"
          onValueChange={(value) => {
            const next = value as AutoChoice;
            if (next === "none") {
              saveMailSetting("reminderAutoEnabled", false);
              return;
            }
            saveMailSetting("reminderAutoMode", next);
            saveMailSetting("reminderAutoEnabled", true);
          }}
          value={choice}
        >
          {AUTO_CHOICES.map((option) => (
            <label
              className="flex cursor-pointer items-center gap-2"
              htmlFor={`mail-reminder-auto-${option.value}`}
              key={option.value}
            >
              <RadioGroupItem
                data-mail-reminder-auto-option={option.value}
                id={`mail-reminder-auto-${option.value}`}
                value={option.value}
              />
              <span>{t(option.labelKey, { defaultValue: option.label })}</span>
            </label>
          ))}
        </RadioGroup>
      </section>
    </div>
  );
}
