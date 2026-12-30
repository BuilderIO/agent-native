import type { GitHubBotStatus, GitHubSourceMode } from "@shared/github-source";
import { IconExternalLink } from "@tabler/icons-react";
import { useEffect, useId, useRef } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import { dbText } from "./text";

export function githubModeChoiceShown(bot: GitHubBotStatus | null) {
  return !!bot && bot.status !== "not-set-up";
}

export function allowedGitHubMode(
  mode: GitHubSourceMode,
  modes: readonly GitHubSourceMode[],
): GitHubSourceMode {
  return modes.includes(mode) ? mode : "view_only";
}

export function defaultGitHubMode(
  modes: readonly GitHubSourceMode[],
): GitHubSourceMode {
  return modes.includes("review") ? "review" : "view_only";
}

function BotProblem({
  bot,
  checking,
  onCheckAgain,
}: {
  bot: GitHubBotStatus;
  checking: boolean;
  onCheckAgain: () => void;
}) {
  const installClicked = useRef(false);

  useEffect(() => {
    if (bot.status !== "not-installed") return;
    function checkOnReturn() {
      if (!installClicked.current) return;
      installClicked.current = false;
      onCheckAgain();
    }
    window.addEventListener("focus", checkOnReturn);
    return () => window.removeEventListener("focus", checkOnReturn);
  }, [bot.status, onCheckAgain]);

  if (bot.status === "ready" || bot.status === "not-set-up") return null;
  const text =
    bot.status === "not-installed"
      ? dbText("githubModeBotNotInstalled")
      : bot.status === "suspended"
        ? dbText("githubModeBotSuspended")
        : dbText("githubModeBotUnreachable");
  return (
    <div className="grid min-w-0 gap-1.5 ps-6" data-github-bot={bot.status}>
      <p className="break-words text-xs text-muted-foreground">{text}</p>
      <div className="flex flex-wrap items-center gap-2">
        {bot.status === "not-installed" && bot.installUrl ? (
          <Button asChild size="xs" variant="outline">
            <a
              href={bot.installUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => {
                installClicked.current = true;
              }}
            >
              {dbText("githubModeInstallBot")}
              <IconExternalLink className="ms-1 size-3" aria-hidden />
            </a>
          </Button>
        ) : null}
        {bot.status === "suspended" ? null : (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            disabled={checking}
            onClick={onCheckAgain}
          >
            {dbText("githubModeCheckAgain")}
          </Button>
        )}
      </div>
    </div>
  );
}

export function GitHubModeChoice({
  bot,
  mode,
  disabled,
  checking,
  onModeChange,
  onCheckAgain,
}: {
  bot: GitHubBotStatus | null;
  mode: GitHubSourceMode;
  disabled: boolean;
  checking: boolean;
  onModeChange: (mode: GitHubSourceMode) => void;
  onCheckAgain: () => void;
}) {
  const id = useId();
  if (!bot || !githubModeChoiceShown(bot)) return null;
  const reviewAllowed = bot.status === "ready";
  return (
    <section className="grid min-w-0 gap-1.5" data-github-mode-choice>
      <h3
        className="text-xs font-medium text-muted-foreground"
        id={`${id}-heading`}
      >
        {dbText("githubModeHeading")}
      </h3>
      <RadioGroup
        value={reviewAllowed ? mode : "view_only"}
        onValueChange={(value) => onModeChange(value as GitHubSourceMode)}
        disabled={disabled}
        aria-labelledby={`${id}-heading`}
      >
        <div className="flex min-w-0 items-start gap-2">
          <RadioGroupItem
            value="view_only"
            id={`${id}-view-only`}
            className="mt-0.5"
          />
          <Label htmlFor={`${id}-view-only`} className="grid gap-0.5">
            <span>{dbText("githubModeViewOnly")}</span>
            <span className="text-xs font-normal text-muted-foreground">
              {dbText("githubModeViewOnlyHelp")}
            </span>
          </Label>
        </div>
        <div className="flex min-w-0 items-start gap-2">
          <RadioGroupItem
            value="review"
            id={`${id}-review`}
            className="mt-0.5"
            disabled={!reviewAllowed}
          />
          <Label htmlFor={`${id}-review`} className="grid gap-0.5">
            <span>{dbText("githubModeReview")}</span>
            <span className="text-xs font-normal text-muted-foreground">
              {dbText("githubModeReviewHelp")}
            </span>
          </Label>
        </div>
      </RadioGroup>
      <BotProblem bot={bot} checking={checking} onCheckAgain={onCheckAgain} />
    </section>
  );
}
