function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function address(value: unknown): string {
  if (typeof value !== "string")
    throw new Error("A participant address could not be verified.");
  const email = value.trim().toLowerCase();
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email) || email.length > 320)
    throw new Error("A participant address could not be verified.");
  return email;
}

// contract: sprint-calendar-2 row 189
export function prepareGuestInvitation(
  current: unknown,
  account: string,
  additions: readonly string[],
) {
  if (
    !record(current) ||
    current.recurringEventId !== undefined ||
    current.originalStartTime !== undefined ||
    (current.guestsCanInviteOthers !== undefined &&
      typeof current.guestsCanInviteOthers !== "boolean") ||
    current.status === "cancelled" ||
    (current.eventType !== undefined && current.eventType !== "default") ||
    (current.attendeesOmitted !== undefined &&
      current.attendeesOmitted !== false) ||
    !Array.isArray(current.attendees) ||
    !current.attendees.length ||
    typeof current.etag !== "string" ||
    !current.etag.trim()
  )
    throw new Error(
      "The event's invitation permission and complete participant list could not be verified. Refresh and try again.",
    );
  const attendees = current.attendees.map((value) => {
    if (!record(value))
      throw new Error("The participant list could not be verified.");
    address(value.email);
    if (
      ["self", "organizer", "resource", "optional"].some(
        (key) => value[key] !== undefined && typeof value[key] !== "boolean",
      ) ||
      (value.responseStatus !== undefined &&
        !["accepted", "declined", "tentative", "needsAction"].includes(
          String(value.responseStatus),
        )) ||
      (value.comment !== undefined && typeof value.comment !== "string") ||
      (value.additionalGuests !== undefined &&
        (typeof value.additionalGuests !== "number" ||
          !Number.isSafeInteger(value.additionalGuests) ||
          value.additionalGuests < 0))
    )
      throw new Error("The participant list could not be verified.");
    return { ...value };
  });
  const self = attendees.filter((value) => value.self === true);
  if (self.length !== 1 || address(self[0]?.email) !== address(account))
    throw new Error("Your invitation to this event could not be verified.");
  if (current.guestsCanInviteOthers === false && self[0]?.organizer !== true)
    throw new Error(
      "The event's invitation permission and complete participant list could not be verified. Refresh and try again.",
    );
  if (!additions.length || additions.length > 20)
    throw new Error("Choose between one and twenty participants.");
  const known = new Set(attendees.map((value) => address(value.email)));
  for (const value of additions) {
    const email = address(value);
    if (!known.has(email)) {
      attendees.push({ email, responseStatus: "needsAction" });
      known.add(email);
    }
  }
  return { etag: current.etag, attendees };
}
