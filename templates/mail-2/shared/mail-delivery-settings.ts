export type MailDeliverySettings = {
  forwarding: boolean | null;
  pop: "disabled" | "allMail" | "fromNowOn" | null;
  imap: boolean | null;
};
