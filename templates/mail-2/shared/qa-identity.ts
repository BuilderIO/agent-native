const QA_FLEET_EMAIL = /^qa-fleet(-\d+)?@builder\.io$/;
const LIVE_QA_EMAIL = /^qa-fleet-[1-9]\d*@[a-z0-9][a-z0-9-]*\.mailosaur\.net$/i;

export function isQaMailbox(email: string | undefined): email is string {
  return (
    typeof email === "string" &&
    (QA_FLEET_EMAIL.test(email) || LIVE_QA_EMAIL.test(email))
  );
}
