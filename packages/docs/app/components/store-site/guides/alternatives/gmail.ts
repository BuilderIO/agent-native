import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const gmailAlternatives: AlternativesGuide = {
  slug: "gmail",
  lead: "You probably don’t want a new email address. You want fewer messages in the way of the ones that matter. Agent-Native Mail keeps your Gmail account and changes everything around it, while Gmail keeps adding to the inbox you know. **So is it worth reading the same mail somewhere else?**",
  overview:
    "Try Agent-Native Mail if you have one busy Gmail account and like working from the keyboard. Stay in Gmail if you check several accounts together on your phone or need your mail offline, which we haven’t confirmed in Agent-Native Mail.",
  original: {
    intro:
      "Gmail is the inbox most people already have, with a spam filter and labels that other mail apps are still measured against.",
    unique:
      "Gmail’s **labels let one message live in several places**, and its filters keep working whichever app you read your mail in.",
    good: "**Gmail works almost anywhere you do.** It has its own Android and iPhone apps, and it keeps working offline in Chrome. The phone app can also show Outlook, iCloud and Yahoo mail beside your Gmail.",
    bad: "**Gmail’s inbox has become busier.** People complain about ads among their messages and AI buttons they didn’t ask for. Search and the spam filter both get more complaints than praise.",
    slides: [
      {
        src: "/store-preview/guides/gmail-alternatives/gmail-compose-by-google.webp",
        alt: "Google’s illustration of the Gmail compose window with a message being written",
        caption:
          "Writing a message in Gmail. This is Google’s own illustration, not a screenshot.",
        source: "https://workspace.google.com/products/gmail/",
      },
    ],
  },
  apps: {
    mail: {
      intro:
        "Agent-Native Mail is a free, keyboard-first inbox for the web and desktop that works with the Gmail account you already have.",
      unique:
        "Agent-Native Mail gives **any search its own tab**, so a client, a project or your newsletters can each have one. Gmail can show searches too, but as extra sections on the same screen.",
      good: "**Tell Agent-Native Mail in plain words what to archive** and it shows you the matches before anything moves. Your address, labels and Gmail filters stay where they are, so you can go back to Gmail at any time.",
      bad: "**Agent-Native Mail shows one Gmail account at a time**, so it won’t merge your work and personal mail. Switching won’t get you away from AI either. Agent-Native Mail has an assistant and AI writing help, and both need an AI account of your own.",
      slides: [
        {
          src: "/store-preview/guides/gmail-alternatives/mail-priority-inbox.webp",
          alt: "Agent-Native Mail showing an inbox split into tabs for All, Important, Other and Project Updates",
          caption:
            "Agent-Native Mail with its inbox split into tabs. The Priority Inbox mod is added here.",
        },
        {
          src: "/store-preview/guides/gmail-alternatives/mail-unanswered-questions.webp",
          alt: "A reply in Agent-Native Mail with the Unanswered questions mod listing what the reply hasn’t covered",
          caption:
            "The Unanswered questions mod in Agent-Native Mail points out what your reply missed.",
        },
      ],
    },
  },
};
