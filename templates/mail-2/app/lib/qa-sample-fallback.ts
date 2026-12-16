import { isQaMailbox } from "../../shared/qa-identity.js";

const LOOPBACK_HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;

/**
 * The fleet QA accounts run against the deployed replica with the fixture
 * inbox, and a QA mailbox with no connected Gmail otherwise lands on the
 * disconnected empty state that the read-only QA journey waits past. Keep the
 * switch to the fixture inbox only for a settled no-connection read, so a QA
 * account that really has Gmail keeps its own mailbox. Loopback QA uses
 * the disconnected screen to exercise its isolated OAuth provider.
 *
 * A read-only QA journey refuses the inbox list action, so its inbox result
 * never reports `not_connected`; the refused read is the same no-connection
 * state, and the fixture inbox must open before the journey gives up.
 */
export function shouldDefaultQaMailboxToSample(options: {
  host: string | undefined;
  sampleMode: boolean;
  sessionStatus: string;
  email: string | undefined;
  noGmailConnection: boolean;
  gmailConnected?: boolean;
  inboxReadRefused?: boolean;
}): boolean {
  return (
    options.host !== undefined &&
    !LOOPBACK_HOST.test(options.host) &&
    !options.sampleMode &&
    options.sessionStatus === "authenticated" &&
    (options.noGmailConnection ||
      (options.inboxReadRefused === true && !options.gmailConnected)) &&
    isQaMailbox(options.email)
  );
}
