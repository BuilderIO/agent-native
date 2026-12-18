import { useLoaderData, type MetaFunction } from "react-router";

import { storePageLoader } from "../components/store-site/store-site-flag";
import { FrameworkHome } from "../components/website-redesign/framework-home";
import enUS from "../i18n/en-US";

export const loader = storePageLoader;
export const clientLoader = storePageLoader;
export const meta: MetaFunction<typeof loader> = ({ loaderData }) =>
  !loaderData
    ? []
    : [
        {
          "script:ld+json": {
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            name: "Agent-Native",
            applicationCategory: "DeveloperApplication",
            operatingSystem: "Cross-platform",
            description:
              "Open source framework for building agentic applications where AI agents and UI share the same database and state.",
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
        { title: enUS.homepage.footer.framework + " · Agent-Native" },
        { name: "description", content: enUS.store.framework },
      ];
export default function Framework() {
  return useLoaderData<typeof loader>() ? <FrameworkHome /> : <h1>404</h1>;
}
