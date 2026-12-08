import {
  IconChevronDown,
  IconChevronUp,
  IconCircle,
  IconCircleCheck,
} from "@tabler/icons-react";
import type { ComponentType } from "react";

import { Button, IconButton } from "../../ui/base-ui/button.js";
import { Card } from "../../ui/base-ui/card.js";
import { Heading } from "../../ui/base-ui/heading.js";
import { Inline, Stack } from "../../ui/base-ui/layout.js";
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
} from "../../ui/base-ui/navigation-menu.js";
import { Progress } from "../../ui/base-ui/progress.js";
import { Skeleton } from "../../ui/base-ui/skeleton.js";
import { Text } from "../../ui/base-ui/text.js";
import { VisuallyHidden } from "../../ui/base-ui/visually-hidden.js";
import type {
  GettingStartedLabels,
  GettingStartedLinkProps,
} from "./GettingStartedCard.js";

export interface CompactStep {
  id: string;
  title: string;
  href?: string;
  complete: boolean;
}

export function GettingStartedCompactSkeleton({
  title,
  expectedSteps,
}: {
  title: string;
  expectedSteps: number;
}) {
  return (
    <Card aria-hidden>
      <Stack gap={2}>
        <Skeleton>
          <Text as="div" textStyle="label" weight="strong">
            {title}
          </Text>
        </Skeleton>
        {Array.from({ length: expectedSteps }, (_, index) => (
          <Skeleton key={index}>
            <Text as="div" size="2">
              {title}
            </Text>
          </Skeleton>
        ))}
      </Stack>
    </Card>
  );
}

export function GettingStartedCompactError({
  labels,
  onRetry,
}: {
  labels: GettingStartedLabels;
  onRetry: () => void;
}) {
  return (
    <Card role="alert">
      <Inline justify="space-between">
        <Text as="span" size="1" color="gray">
          {labels.loadError}
        </Text>
        <Button variant="outline" color="gray" onClick={onRetry}>
          {labels.retry}
        </Button>
      </Inline>
    </Card>
  );
}

export function GettingStartedCompact({
  labels,
  steps,
  stepTitles,
  LinkComponent,
  completeCount,
  totalCount,
  collapsed,
  onToggle,
}: {
  labels: GettingStartedLabels;
  steps: CompactStep[];
  stepTitles: Record<string, string> | undefined;
  LinkComponent: ComponentType<GettingStartedLinkProps>;
  completeCount: number;
  totalCount: number;
  collapsed: boolean;
  onToggle: () => void;
}) {
  const ToggleIcon = collapsed ? IconChevronUp : IconChevronDown;
  return (
    <Card render={<section aria-label={labels.title} />}>
      <Stack gap={2}>
        <Inline justify="space-between">
          <Heading as="h2" textStyle="label" weight="strong">
            {labels.title}
          </Heading>
          <IconButton
            variant="ghost"
            color="gray"
            aria-label={collapsed ? labels.expand : labels.collapse}
            aria-expanded={!collapsed}
            onClick={onToggle}
          >
            <ToggleIcon aria-hidden="true" />
          </IconButton>
        </Inline>
        <Progress
          value={(completeCount / totalCount) * 100}
          aria-label={labels.progress(completeCount, totalCount)}
        />
        {collapsed ? null : (
          <NavigationMenu orientation="vertical" aria-label={labels.title}>
            <NavigationMenuList>
              {steps.map((step) => (
                <NavigationMenuItem key={step.id}>
                  <NavigationMenuLink
                    leading={
                      step.complete ? <IconCircleCheck /> : <IconCircle />
                    }
                    render={
                      step.href ? <LinkComponent to={step.href} /> : <span />
                    }
                  >
                    {stepTitles?.[step.id] ?? step.title}
                    {step.complete ? (
                      <VisuallyHidden>{labels.completed}</VisuallyHidden>
                    ) : null}
                  </NavigationMenuLink>
                </NavigationMenuItem>
              ))}
            </NavigationMenuList>
          </NavigationMenu>
        )}
      </Stack>
    </Card>
  );
}
