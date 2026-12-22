import { useT } from "@agent-native/core/client/i18n";
import { emailToColor, emailToName } from "@agent-native/toolkit/collab-ui";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@agent-native/toolkit/ui/base-ui/avatar";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";

export interface DesignActivePerson {
  email: string;
  name?: string;
  avatarUrl?: string;
  color?: string;
}

const MAX_VISIBLE = 3;

export function DesignPresenceAvatars({
  people,
  focusable = true,
}: {
  people: readonly DesignActivePerson[];
  focusable?: boolean;
}) {
  const t = useT();
  if (people.length === 0) return null;
  const visible = people.slice(0, MAX_VISIBLE);
  const overflow = people.slice(MAX_VISIBLE);
  const nameOf = (person: DesignActivePerson) =>
    person.name || emailToName(person.email);
  return (
    <div
      role="group"
      aria-label={t("home.presenceActive", { count: people.length })}
      className="flex items-center"
    >
      {visible.map((person, index) => (
        <Tooltip key={person.email}>
          <TooltipTrigger
            render={
              <Avatar
                render={<span tabIndex={focusable ? 0 : undefined} />}
                aria-label={nameOf(person)}
                className={
                  index > 0
                    ? "-ms-2 ring-2 ring-surface-raised"
                    : "ring-2 ring-surface-raised"
                }
              />
            }
          >
            <>
              {person.avatarUrl ? (
                <AvatarImage src={person.avatarUrl} alt="" />
              ) : null}
              <AvatarFallback
                /* guard:allow-raw-color — initials sit on a generated user color, not a themed surface */
                className="text-white"
                style={{
                  backgroundColor: person.color || emailToColor(person.email),
                }}
              >
                {nameOf(person).charAt(0)}
              </AvatarFallback>
            </>
          </TooltipTrigger>
          <TooltipPopup side="top">{nameOf(person)}</TooltipPopup>
        </Tooltip>
      ))}
      {overflow.length > 0 ? (
        <Tooltip>
          <TooltipTrigger
            render={
              <Avatar
                render={<span tabIndex={focusable ? 0 : undefined} />}
                aria-label={t("presence.overflow", { count: overflow.length })}
                className="-ms-2 ring-2 ring-surface-raised"
              />
            }
          >
            <AvatarFallback>{`+${overflow.length}`}</AvatarFallback>
          </TooltipTrigger>
          <TooltipPopup side="top">
            {overflow.map(nameOf).join(", ")}
          </TooltipPopup>
        </Tooltip>
      ) : null}
    </div>
  );
}
