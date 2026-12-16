import { useT } from "@agent-native/core/client/i18n";
import {
  IconArrowRight,
  IconBolt,
  IconBraces,
  IconCalendar,
  IconCalendarEvent,
  IconCalendarPlus,
  IconCheck,
  IconDiamond,
  IconExternalLink,
  IconHeart,
  IconLink,
  IconMessageCircle,
  IconSettings,
  IconTag,
  IconUserPlus,
} from "@tabler/icons-react";

import { CommandItem as CommandItemPrimitive } from "../../ui/command";
import { CommandMenu } from "./palette-command-menu";

const candidateResults = [
  {
    query: "ask ai",
    rows: [
      {
        label: "newAskAiConversation",
        icon: IconMessageCircle,
        shortcuts: ["⌘", "shift", "J"],
      },
    ],
  },
  {
    query: "developer",
    rows: [
      { label: "developerSendConversation", icon: IconHeart },
      { label: "developerDeleteLocalData", icon: IconBolt },
      { label: "developerDeletePendingModifiers", icon: IconBolt },
      { label: "developerPerformance", icon: IconBolt },
    ],
  },
  {
    query: "inbox zero",
    rows: [
      { label: "getMeToZeroInboxZero", icon: IconCheck },
      { label: "achievementsInboxZeroStatistics", icon: IconDiamond },
    ],
  },
  {
    query: "send + mark done",
    rows: [{ label: "enableSendMarkDone", icon: IconSettings }],
  },
  {
    query: "event",
    rows: [
      { label: "createEvent", icon: IconCalendarEvent },
      { label: "createEmptyEvent", icon: IconCalendarPlus },
      {
        label: "notificationSettingsEventNotifications",
        icon: IconSettings,
      },
      { label: "showDeclinedEvents", icon: IconCalendar },
      { label: "calendarSettingsEventSettings", icon: IconSettings },
    ],
  },
  {
    query: "feedback",
    rows: [
      { label: "shareFeedback", icon: IconHeart },
      { label: "giveFeedbackOnAutoLabel", icon: IconHeart },
      { label: "sendFeedbackAttachEmailData", icon: IconHeart },
    ],
  },
  {
    query: "label",
    rows: [
      { label: "label", icon: IconTag },
      { label: "removeFromLabel", icon: IconTag },
      { label: "giveFeedbackOnAutoLabel", icon: IconHeart },
      { label: "newAutoLabel", icon: IconSettings },
      { label: "removeAllLabels", icon: IconTag },
    ],
  },
  {
    query: "auto labels",
    rows: [
      { label: "autoLabelSettings", icon: IconSettings },
      { label: "autoLabelLibrary", icon: IconSettings },
    ],
  },
  {
    query: "pop out",
    rows: [{ label: "popOutCompose", icon: IconExternalLink }],
  },
  {
    query: "privacy",
    rows: [{ label: "privacyPolicy", icon: IconBolt }],
  },
  {
    query: "link",
    rows: [
      { label: "copyLinkToSharedConversation", icon: IconLink },
      { label: "openLink", icon: IconExternalLink },
      {
        label: "createBookingPageBookingLink",
        icon: IconCalendarPlus,
      },
      {
        label: "shareAvailabilityInsertBookingLink",
        icon: IconCalendarPlus,
      },
      { label: "copyTeamJoinLink", icon: IconLink },
    ],
  },
  {
    query: "snippet",
    rows: [
      { label: "useSnippet", icon: IconBraces },
      { label: "createSnippet", icon: IconBraces },
      { label: "goToSnippets", icon: IconArrowRight },
      { label: "sendFeedbackAttachEmailData", icon: IconHeart },
    ],
  },
  {
    query: "sen",
    rows: [
      {
        label: "sentNavigation",
        icon: IconArrowRight,
        shortcuts: ["G", "S"],
      },
    ],
  },
  {
    query: "team",
    rows: [
      { label: "addToTeam", icon: IconUserPlus },
      { label: "copyTeamJoinLink", icon: IconLink },
      { label: "sendFeedbackAttachEmailData", icon: IconHeart },
    ],
  },
] as const;

export type PaletteCandidateLabelKey =
  (typeof candidateResults)[number]["rows"][number]["label"];

export type PaletteCandidateResultsProps = {
  actions?: Partial<Record<PaletteCandidateLabelKey, () => void>>;
  labels: Partial<Record<PaletteCandidateLabelKey, string>>;
  query: string;
};

export function PaletteCandidateResults({
  actions,
  labels,
  query,
}: PaletteCandidateResultsProps) {
  const t = useT();
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const results = candidateResults.find(
    (candidate) => candidate.query === normalizedQuery,
  );

  if (!results) return null;

  return (
    <CommandMenu.Group>
      {results.rows.map((result, index) => {
        const Icon = result.icon;
        const label = (() => {
          switch (result.label) {
            case "developerSendConversation":
              return `${labels.sendFeedbackAttachEmailData ?? t("mail.workspace.paletteCandidateSendFeedbackAttachEmailData")} (${t("mail.workspace.paletteCandidateDeveloperSendConversation")})`;
            case "developerDeleteLocalData":
              return t(
                "mail.workspace.paletteCandidateDeveloperDeleteLocalData",
              );
            case "developerDeletePendingModifiers":
              return t(
                "mail.workspace.paletteCandidateDeveloperDeletePendingModifiers",
              );
            case "developerPerformance":
              return t("mail.workspace.paletteCandidateDeveloperPerformance");
            case "getMeToZeroInboxZero":
              return t("mail.workspace.paletteCandidateGetMeToZeroInboxZero");
            case "achievementsInboxZeroStatistics":
              return t(
                "mail.workspace.paletteCandidateAchievementsInboxZeroStatistics",
              );
            case "enableSendMarkDone":
              return t("mail.workspace.paletteCandidateEnableSendMarkDone");
            case "autoLabelSettings":
              return t("mail.workspace.paletteCandidateAutoLabelSettings");
            case "autoLabelLibrary":
              return t("mail.workspace.paletteCandidateAutoLabelLibrary");
            case "sentNavigation": {
              const label = t("mail.keyboardHelp.rowsFolders").split("\n")[5];
              if (!label) {
                throw new Error("Sent navigation copy is missing.");
              }
              return label;
            }
            default:
              return labels[result.label] ?? "";
          }
        })();
        const id = `candidate:${results.query}:${index}`;
        const onSelect = actions?.[result.label];

        return (
          <CommandItemPrimitive
            key={id}
            className="mail-command-result-item mail-palette-result-row mail-palette-selected-thread-action mail-palette-candidate-item"
            data-mail-command-id={id}
            disabled={!onSelect}
            {...(onSelect ? { onSelect } : {})}
            value={`${query} ${label}`}
          >
            <span className="mail-palette-selected-thread-action-icon">
              <Icon aria-hidden="true" size={18} stroke={1.8} />
            </span>
            <span className="mail-palette-selected-thread-action-label mail-palette-candidate-label">
              {label}
            </span>
            {"shortcuts" in result && result.shortcuts ? (
              <CommandMenu.Shortcut className="mail-palette-selected-thread-shortcuts text-inherit tracking-normal">
                {result.shortcuts.map((shortcut) => (
                  <kbd key={shortcut}>
                    <span className="mail-palette-key-inner">{shortcut}</span>
                  </kbd>
                ))}
              </CommandMenu.Shortcut>
            ) : null}
          </CommandItemPrimitive>
        );
      })}
    </CommandMenu.Group>
  );
}
