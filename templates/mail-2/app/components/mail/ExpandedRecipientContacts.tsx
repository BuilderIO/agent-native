import { Fragment } from "react";

import type { RecipientDisplay } from "./recipient-display";

/** Reference threshold for the `--long` wrapping class. */
const LONG_VALUE_LENGTH = 60;

const FULL_NAME_CLASS = "mail-message-expanded-contact-full-name";
const EMAIL_CLASS = "mail-message-expanded-contact-email";

function textClassName(base: string, value: string): string {
  return value.length > LONG_VALUE_LENGTH ? `${base} ${base}--long` : base;
}

/**
 * Render one lossless display entry as plain React text. Nothing here builds
 * markup from the value — no `dangerouslySetInnerHTML`, links, or actions.
 */
function ExpandedRecipientContact({
  recipient,
}: {
  recipient: RecipientDisplay;
}) {
  if (recipient.kind === "named") {
    return (
      <>
        <span className={textClassName(FULL_NAME_CLASS, recipient.name)}>
          {recipient.name}
        </span>
        <span className={textClassName(EMAIL_CLASS, recipient.email)}>
          {` <${recipient.email}>`}
        </span>
      </>
    );
  }
  const value = recipient.kind === "email" ? recipient.email : recipient.text;
  return <span className={textClassName(FULL_NAME_CLASS, value)}>{value}</span>;
}

/**
 * Render an expanded-header contact list separated by `, `. Order, case, duplicates, and malformed
 * text are preserved exactly as parsed.
 */
export function ExpandedRecipientContacts({
  recipients,
}: {
  recipients: readonly RecipientDisplay[];
}) {
  return (
    <>
      {recipients.map((recipient, index) => (
        <Fragment key={`${index}:${recipient.kind}`}>
          {index > 0 ? ", " : null}
          <ExpandedRecipientContact recipient={recipient} />
        </Fragment>
      ))}
    </>
  );
}
