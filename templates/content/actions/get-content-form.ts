import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  contentFormLinkSchema,
  contentFormReadSchema,
} from "../shared/content-forms.js";
import { readContentFormByLink } from "./_content-forms.js";

export default defineAction({
  description:
    "Read a Content form from its link (https://<content app>/form/<token>, or just the token) so you can fill it in for your person. Returns the form's title, its page text, and each question's key, wording, help, placeholder, whether it's required, answer type and choices, plus a JSON Schema for the answers, whether you may submit, how you'd be recorded (anonymous or as your signed-in person), and what your person already sent to it. If the form is only for signed-in people or for one organization and your person isn't let in, it returns nothing of the form and refuses with sign_in_required or organization_only. While the form isn't accepting answers, it returns only its title, the form_closed refusal and what your person already sent. Ask your person only for answers they haven't given, in the form's own words; for a choice, use one of the answer schema's values (a label, or an option's id where two options share a label). Show them every answer and get a yes, then send them with submit-content-form. A form link shows only the form, never the collection behind it.",
  schema: z.object({
    link: contentFormLinkSchema,
    answeringAs: z
      .string()
      .trim()
      .min(1)
      .max(320)
      .optional()
      .describe(
        'Who your person is: their signed-in email, or "anonymous". When given and the form would show what someone else sent, nothing is returned and the read is refused with sender_changed.',
      ),
    hostDocumentId: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .optional()
      .describe(
        "For a form placed on a page: that page's ID, so hostIsFormPage says whether it's the form's own page",
      ),
  }),
  outputSchema: contentFormReadSchema,
  http: { method: "GET" },
  readOnly: true,
  requiresAuth: false,
  mcpTool: true,
  run: async (args, ctx) => readContentFormByLink(args, ctx),
});
