import { BottomCta } from "./bottom-cta";
import { BuiltInFeatures } from "./built-in-features";
import { FeaturesActions } from "./features-actions";
import { Hero } from "./hero";
import { TemplateShowcase } from "./template-showcase";
import { WorksWithStack } from "./works-with-stack";

export function FrameworkHome() {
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
