import { useT } from "@agent-native/core/client/i18n";
import { Link } from "react-router";

import { CustomizeTemplatePopover } from "../CustomizeTemplatePopover";
import { useStorePath } from "../store-site/store-site-flag";
import { trackEvent, type Template } from "../TemplateCard";

export type TemplateLandingCtaTemplate = Pick<
  Template,
  "cliCommand" | "name" | "slug"
>;

type TemplateLandingActionsProps = {
  location?: string;
  template: TemplateLandingCtaTemplate;
};

export function TemplateLandingActions({
  location = "landing_page_cta",
  template,
}: TemplateLandingActionsProps) {
  const t = useT();
  const storePath = useStorePath();

  return (
    <>
      <Link
        to={storePath("/download")}
        className="primary-button"
        onClick={() => {
          trackEvent("desktop_download_clicked", {
            destination: "desktop_download",
            template: template.slug,
            location,
          });
        }}
      >
        {t("templatesPage.downloadDesktopApp")}
      </Link>
      <CustomizeTemplatePopover
        template={template}
        location="template_detail"
      />
    </>
  );
}
