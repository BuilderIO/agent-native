import { BottomCta } from "./bottom-cta";
import { BuiltApps } from "./built-apps";
import { BuiltInFeatures } from "./built-in-features";
import { FeaturesActions } from "./features-actions";
import { Hero } from "./hero";
import { Mods } from "./mods";
import { WorksWithStack } from "./works-with-stack";

export function FrameworkHome() {
  return (
    <main className="builder-brand-tokens min-h-screen [&:lang(ja)_:is(h1,h2,button)]:[word-break:auto-phrase] [&:lang(ko)]:break-keep">
      <Hero />
      <BuiltApps />
      <Mods />
      <FeaturesActions />
      <BuiltInFeatures />
      <WorksWithStack />
      <BottomCta />
    </main>
  );
}
