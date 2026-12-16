export const DEFAULT_MAIL_WORKFLOW_SETTINGS = {
  sendAndDone: false,
  includeSignatureOnReplies: true,
} as const;

export type MailWorkflowSettings = {
  sendAndDone: boolean;
  includeSignatureOnReplies: boolean;
};

export const MAIL_WORKFLOW_SETTINGS_KEY = "mail-2.workflow";
