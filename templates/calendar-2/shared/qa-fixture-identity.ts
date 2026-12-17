const QA_FIXTURE_ACCOUNT_ADDRESS = /^qa-fleet(?:\+[^@\s]*)?@builder\.io$/i;

const QA_FIXTURE_ACCOUNT_NAME = "Agent-Native QA Fleet Test";

export const QA_FIXTURE_PRESENTED_ADDRESS = "avery.contact@example.test";

export const QA_FIXTURE_PRESENTED_DISPLAY_NAME = "Avery Contact";

export function isQaFixtureAccountAddress(
  email: string | null | undefined,
): boolean {
  return QA_FIXTURE_ACCOUNT_ADDRESS.test(email?.trim() ?? "");
}

export function isQaFixtureAccountDisplayName(
  name: string | null | undefined,
): boolean {
  return (name?.trim() ?? "") === QA_FIXTURE_ACCOUNT_NAME;
}

export function presentQaFixtureCalendarName(name: string): string {
  return isQaFixtureAccountAddress(name) ? QA_FIXTURE_PRESENTED_ADDRESS : name;
}

export function presentQaFixtureAccountLabel(
  label: string | null | undefined,
): string | null | undefined {
  return isQaFixtureAccountAddress(label)
    ? QA_FIXTURE_PRESENTED_ADDRESS
    : label;
}

export function presentQaFixtureDisplayName(
  name: string | null | undefined,
): string | null | undefined {
  return isQaFixtureAccountDisplayName(name)
    ? QA_FIXTURE_PRESENTED_DISPLAY_NAME
    : name;
}
