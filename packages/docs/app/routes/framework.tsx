import { useLoaderData, type MetaFunction } from "react-router";

import { storePageLoader } from "../components/store-site/store-site-flag";
import { FrameworkHome } from "../components/website-redesign/framework-home";
import enUS from "../i18n/en-US";
import type { loader as rootLoader } from "../root";

export const loader = storePageLoader;
export const clientLoader = storePageLoader;
export const meta: MetaFunction<typeof loader, { root: typeof rootLoader }> = ({
  loaderData,
  matches,
}) => {
  if (!loaderData) return [];
  const messages = matches.at(0)?.loaderData.messages as
    | Pick<typeof enUS, "homepage" | "store">
    | null
    | undefined;
  const { homepage, store } = messages ?? enUS;
  return [
    {
      "script:ld+json": {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "Agent-Native",
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Cross-platform",
        description: store.framework,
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
    { title: `${homepage.hero.title} · Agent-Native` },
    { name: "description", content: store.framework },
  ];
};
export default function Framework() {
  return useLoaderData<typeof loader>() ? <FrameworkHome /> : <h1>404</h1>;
}
