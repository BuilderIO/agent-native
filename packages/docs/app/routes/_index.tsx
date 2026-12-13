import type { MetaFunction } from "react-router";

import { StoreHome } from "../components/store-site/store-home";
import { STORE_META } from "../components/store-site/store-meta";
import { STORE_SITE_ENABLED } from "../components/store-site/store-site-flag";
import { BottomCta } from "../components/website-redesign/bottom-cta";
import { BuiltInFeatures } from "../components/website-redesign/built-in-features";
import { FeaturesActions } from "../components/website-redesign/features-actions";
import { Hero } from "../components/website-redesign/hero";
import { TemplateShowcase } from "../components/website-redesign/template-showcase";
import { WorksWithStack } from "../components/website-redesign/works-with-stack";

export const meta: MetaFunction = ({ matches }) =>
  STORE_SITE_ENABLED ? STORE_META.home : (matches[0]?.meta ?? []);

export default function Home() {
  if (STORE_SITE_ENABLED) return <StoreHome />;
  return (
    <div className="builder-brand-tokens min-h-screen">
      <Hero />
      <TemplateShowcase />
      <FeaturesActions />
      <BuiltInFeatures />
      <WorksWithStack />
      <BottomCta />
    </div>
  );
}
