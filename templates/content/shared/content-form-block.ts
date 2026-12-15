import {
  defineBlock,
  serializeSpecBlock,
  type BlockMdxConfig,
  type BlockSpec,
} from "@agent-native/core/blocks/server";
import { z } from "zod";

import { parseContentFormLink } from "./content-forms";

export const CONTENT_FORM_BLOCK_TYPE = "content-form";
export const CONTENT_FORM_TAG = "ContentForm";

export interface ContentFormBlockData {
  link: string;
}

export const contentFormBlockSchema = z
  .object({
    link: z
      .string()
      .refine(
        (value) => parseContentFormLink(value) === value,
        "A form block holds the token from the form's link.",
      ),
  })
  .strict() as unknown as z.ZodType<ContentFormBlockData>;

export const contentFormBlockMdx: BlockMdxConfig<ContentFormBlockData> = {
  tag: CONTENT_FORM_TAG,
  toAttrs: (data) => ({ link: data.link }),
  fromAttrs: (attrs) => {
    const link = attrs.string("link") ?? "";
    return { link: parseContentFormLink(link) ?? link };
  },
};

const ServerReadStub = () => null;

export const contentFormBlockConfig: BlockSpec<ContentFormBlockData> =
  defineBlock<ContentFormBlockData>({
    type: CONTENT_FORM_BLOCK_TYPE,
    schema: contentFormBlockSchema,
    mdx: contentFormBlockMdx,
    Read: ServerReadStub,
    placement: ["block"],
    label: "Form",
    description:
      "A Content form shown inline, so the page's readers answer it in place under the form's own rules (who may answer, accepting answers, one answer per person). Stores only the form's link (its /form/<token> URL or the token); the page shows the form and nothing else of its collection. Get the link from get-content-form-settings or configure-content-form. Never put a form on its own page.",
  });

export function readContentFormBlockData(
  data: unknown,
): ContentFormBlockData | null {
  const parsed = contentFormBlockSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

export function contentFormBlockRaw(
  blockId: string,
  data: ContentFormBlockData,
): string {
  return serializeSpecBlock(contentFormBlockConfig, { id: blockId, data });
}
