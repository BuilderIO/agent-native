import { data, useLoaderData, type MetaFunction } from "react-router";

import { FrameworkPage } from "../components/store-site/store-framework";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import enUS from "../i18n/en-US";
import { socialCard } from "../lib/social-card.server";
import { storeSocialImageMeta, withDefaultSocialImage } from "../seo";

export function loader({ request }: { request: Request }) {
  return storeRequestEnabled(request)
    ? { card: socialCard("/framework/") }
    : data(null, { status: 404 });
}
export const meta: MetaFunction<typeof loader> = ({ loaderData }) =>
  !loaderData
    ? []
    : withDefaultSocialImage([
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
        ...storeSocialImageMeta(
          loaderData.card,
          "The framework for apps that adapt to every user",
        ),
      ]);
export default function Framework() {
  return useLoaderData<typeof loader>() ? <FrameworkPage /> : <h1>404</h1>;
}
