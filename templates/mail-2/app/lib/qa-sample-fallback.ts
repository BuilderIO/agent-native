import { isQaMailbox } from "../../shared/qa-identity.js";

const LOOPBACK_HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;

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
