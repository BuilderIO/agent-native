let isolatedFixture = false;

export function enableCalendarCaptureFixture() {
  isolatedFixture = true;
  return () => {
    isolatedFixture = false;
  };
}

export function preservesCalendarCaptureIdentity(ownerEmail: string) {
  return isolatedFixture && ownerEmail === "dev@local.test";
}
