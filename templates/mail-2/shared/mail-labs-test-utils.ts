import { MAIL_LAB_IDS, setMailLabStates, type MailLabId } from "./mail-labs";

export function setMailLabsForTest(on: readonly MailLabId[] | "all"): void {
  const enabled = on === "all" ? MAIL_LAB_IDS : on;
  setMailLabStates(
    Object.fromEntries(MAIL_LAB_IDS.map((id) => [id, enabled.includes(id)])),
  );
}
