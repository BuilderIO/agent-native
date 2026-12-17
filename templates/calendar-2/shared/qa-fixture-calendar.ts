import { isQaKeyscreenEmail } from "./qa-keyscreen-fixture.ts";

export const QA_JOURNEY_PTO_CALENDAR_ID = "qa-journey-shared-pto";

export const QA_FIXTURE_PTO_CALENDAR_NAME = "QA Shared PTO";

export const QA_FIXTURE_DISPLAY_NAME = "Agent-Native QA Fleet Test";

export function isQaFixtureAccountEmail(
  email: string | null | undefined,
): boolean {
  return isQaKeyscreenEmail(email, true);
}

export function isQaFixtureDisplayName(
  name: string | null | undefined,
): boolean {
  return name?.trim() === QA_FIXTURE_DISPLAY_NAME;
}

export function isHiddenQaFixtureCalendar({
  name,
}: {
  id: string;
  name: string;
}): boolean {
  // A QA prefix alone can be a team name or a primary email address.
  return name.trim() === "QA Shared PTO";
}

export function isQaFixtureCalendarName(
  name: string | null | undefined,
): boolean {
  const value = name?.trim() ?? "";
  return (
    value === QA_FIXTURE_PTO_CALENDAR_NAME || isQaFixtureAccountEmail(value)
  );
}
