import { appPath } from "@agent-native/core/client/api-path";
import {
  buildErrorReportTemplate,
  buildGitHubIssueUrl,
} from "@agent-native/core/client/error-reporting";
import {
  IconAlertTriangle,
  IconBrandGithub,
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconFileUnknown,
  IconMessageCircle,
} from "@tabler/icons-react";
import { useEffect, useState } from "react";

import { Button, ButtonLink, IconButton } from "../../ui/base-ui/button.js";
import { Code } from "../../ui/base-ui/code.js";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "../../ui/base-ui/collapsible.js";
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from "../../ui/base-ui/empty.js";
import { FeedbackButton } from "../feedback/FeedbackButton.js";

export interface ErrorStateLabels {
  goHome: string;
  sendFeedback: string;
  feedbackPlaceholder: string;
  openGitHubIssue: string;
  details: string;
  copyDetails: string;
  copied: string;
  recoveryHint: string;
  errorId: string;
}

function errorIdOf(source: string): string {
  let hash = 5381;
  for (let i = 0; i < source.length; i++) {
    hash = ((hash << 5) + hash + source.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

function CopyButton({
  text,
  label,
  copiedLabel,
}: {
  text: string;
  label: string;
  copiedLabel: string;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);
  return (
    <IconButton
      variant="ghost"
      color="gray"
      size="sm"
      aria-label={copied ? copiedLabel : label}
      onClick={() => {
        void navigator.clipboard.writeText(text).then(
          () => setCopied(true),
          () => setCopied(false),
        );
      }}
    >
      {copied ? <IconCheck /> : <IconCopy />}
    </IconButton>
  );
}

/**
 * The error page drawn on the Base UI design system: an Empty with one way
 * out, feedback beside it and the issue link quietly below. Development
 * builds add the stack behind a collapsed Details; production shows a short
 * error id to quote to support instead. `stack` is passed in only for
 * development builds.
 */
export function ErrorStateBaseUi({
  title,
  details,
  status,
  isNotFound,
  stack,
  labels,
}: {
  title: string;
  details: string;
  status: number | null;
  isNotFound: boolean;
  stack?: string;
  labels: ErrorStateLabels;
}) {
  const report = { appName: "Agent-Native", title, details, status };
  const issue = { ...report, issueTitle: `Error screen: ${title}` };
  const errorId = errorIdOf(`${title}|${details}|${stack ?? ""}`);

  return (
    <main
      className="bg-background text-foreground"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        minBlockSize: "100dvh",
      }}
    >
      <Empty style={{ flex: "0 1 auto", inlineSize: "min(100%, 420px)" }}>
        <EmptyIcon>
          {isNotFound ? <IconFileUnknown /> : <IconAlertTriangle />}
        </EmptyIcon>
        <EmptyTitle render={<h1 />}>{title}</EmptyTitle>
        <EmptyDescription style={{ maxInlineSize: "none" }}>
          {isNotFound ? details : `${details} ${labels.recoveryHint}`}
        </EmptyDescription>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "var(--space-2)",
            marginBlockStart: "var(--space-3)",
          }}
        >
          {!isNotFound && (
            <FeedbackButton
              label={labels.sendFeedback}
              placeholder={labels.feedbackPlaceholder}
              initialValue={buildErrorReportTemplate({
                ...report,
                prompt: labels.feedbackPlaceholder,
              })}
              side="top"
              align="center"
              trigger={
                <Button variant="outline" color="gray">
                  {labels.sendFeedback}
                </Button>
              }
            />
          )}
          <ButtonLink href={appPath("/")}>{labels.goHome}</ButtonLink>
        </div>
        {!isNotFound && (
          <ButtonLink
            variant="ghost"
            color="gray"
            size="sm"
            href={buildGitHubIssueUrl(issue)}
            target="_blank"
            rel="noreferrer"
          >
            <IconBrandGithub />
            {labels.openGitHubIssue}
          </ButtonLink>
        )}
        {!isNotFound && !stack && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--space-1)",
              color: "var(--fg-muted)",
              fontSize: "var(--font-size-1)",
            }}
          >
            <span>
              {labels.errorId} <Code variant="ghost">{errorId}</Code>
            </span>
            <CopyButton
              text={errorId}
              label={labels.copyDetails}
              copiedLabel={labels.copied}
            />
          </div>
        )}
        {stack && (
          <Collapsible style={{ inlineSize: "100%", textAlign: "start" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <CollapsibleTrigger
                render={<Button variant="ghost" color="gray" size="sm" />}
              >
                {labels.details}
                <IconChevronDown className="collapsible-chevron" />
              </CollapsibleTrigger>
              <CopyButton
                text={stack}
                label={labels.copyDetails}
                copiedLabel={labels.copied}
              />
            </div>
            <CollapsiblePanel>
              <Code
                variant="soft"
                color="gray"
                render={
                  <pre
                    style={{
                      margin: 0,
                      marginBlockStart: "var(--space-2)",
                      maxBlockSize: 240,
                      overflow: "auto",
                      fontSize: "var(--font-size-1)",
                      whiteSpace: "pre-wrap",
                      overflowWrap: "anywhere",
                    }}
                  />
                }
              >
                {stack}
              </Code>
            </CollapsiblePanel>
          </Collapsible>
        )}
      </Empty>
    </main>
  );
}
