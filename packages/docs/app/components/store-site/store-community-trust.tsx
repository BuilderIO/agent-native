import { useT } from "@agent-native/core/client/i18n";
import { IconInfoCircle } from "@tabler/icons-react";

import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";

export function CommunityTrust({
  owner,
  href,
}: {
  owner: string;
  href: string | undefined;
}) {
  const t = useT();
  const label = t("store.community.accessTitle", {
    defaultValue: "What can this code do?",
  });
  const [before, after] = t("store.community.hostWarning", {
    creator: "{owner}",
    defaultValue:
      "Only install if you trust {{creator}}. This code hasn’t been independently reviewed.",
  }).split("{owner}");
  const credit = "@" + owner;
  return (
    <p className="m-0 max-w-[68ch] text-sm leading-relaxed text-[var(--b-text-secondary)]">
      {before}
      {href ? (
        <a
          className="text-inherit underline underline-offset-4"
          href={href}
          target="_blank"
          rel="ugc nofollow noopener noreferrer"
        >
          {credit}
        </a>
      ) : (
        credit
      )}
      {after}{" "}
      <Popover>
        <PopoverTrigger
          aria-label={label}
          className="relative inline-flex cursor-pointer items-center align-[-0.18em] rounded-full text-inherit before:absolute before:-inset-2 hover:text-[var(--b-text-primary)] focus-visible:outline-2"
        >
          <IconInfoCircle
            size={15}
            stroke={1.6}
            className="opacity-55 hover:opacity-100"
            aria-hidden
          />
        </PopoverTrigger>
        <PopoverContent
          align="end"
          side="top"
          collisionPadding={16}
          aria-label={label}
          className="builder-brand-tokens w-[min(19rem,calc(100vw-2rem))] border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] p-4 text-sm leading-relaxed text-[var(--b-text-primary)] shadow-lg"
        >
          <strong className="font-medium">{label}</strong>
          <p className="m-0 mt-1 text-[var(--b-text-secondary)]">
            {t("store.community.accessDescription", {
              defaultValue:
                "Community code can change any part of the app. It could read your files, run commands or send data over the internet.",
            })}
          </p>
        </PopoverContent>
      </Popover>
    </p>
  );
}
