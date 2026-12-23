import { useLoaderData, type MetaFunction } from "react-router";

import { FrameworkPage } from "../components/store-site/store-framework";
import { storePageLoader } from "../components/store-site/store-site-flag";
import enUS from "../i18n/en-US";
import { agentNativeSocialImageUrl, withDefaultSocialImage } from "../seo";

export const loader = storePageLoader;
export const clientLoader = storePageLoader;
export const meta: MetaFunction<typeof loader> = ({ loaderData }) =>
  !loaderData
    ? []
    : withDefaultSocialImage(
        [
          {
            "script:ld+json": {
              "@context": "https://schema.org",
              "@type": "SoftwareApplication",
              name: "Agent-Native",
              applicationCategory: "DeveloperApplication",
              operatingSystem: "Cross-platform",
              description: enUS.frameworkPage.intro,
              url: "https://www.agent-native.com/framework/",
              offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
              license: "https://opensource.org/licenses/MIT",
              sourceOrganization: {
                "@type": "Organization",
                name: "Builder.io",
                url: "https://builder.io",
              },
            },
          },
          { title: enUS.frameworkPage.metaTitle },
          { name: "description", content: enUS.frameworkPage.intro },
        ],
        agentNativeSocialImageUrl(
          "The framework for apps that adapt to every user",
        ),
      );
export default function Framework() {
  return useLoaderData<typeof loader>() ? <FrameworkPage /> : <h1>404</h1>;
}
