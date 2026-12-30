import enUS from "../i18n/en-US";
import { withDefaultSocialImage } from "../seo";

export const templatesMeta = () =>
  withDefaultSocialImage([
    { title: `Agent-Native Apps - ${enUS.templatesPage.title}` },
    {
      name: "description",
      content: `${enUS.templatesPage.eyebrow} ${enUS.templatesPage.body}`,
    },
  ]);
