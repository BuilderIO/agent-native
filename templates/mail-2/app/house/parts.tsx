import { useLayoutEffect, type ReactNode } from "react";

import baseStylesheet from "./house-base.css?url";
import composeStylesheet from "./house-compose.css?url";
import dialogsStylesheet from "./house-dialogs.css?url";
import inspectorStylesheet from "./house-inspector.css?url";
import mainStylesheet from "./house-main.css?url";
import onboardingStylesheet from "./house-onboarding.css?url";
import kitStylesheet from "./house-v2.css?url";

function HouseStylesheets({
  hrefs,
  children,
}: {
  hrefs: readonly string[];
  children: ReactNode;
}) {
  return (
    <>
      {hrefs.map((href) => (
        <link key={href} rel="stylesheet" href={href} precedence="mail-house" />
      ))}
      {children}
    </>
  );
}

function HouseThemeFamily() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const prior = root.getAttribute("data-theme-family");
    const apply = () => {
      if (root.getAttribute("data-theme-family") !== "agent-native")
        root.setAttribute("data-theme-family", "agent-native");
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-theme-family"],
    });
    return () => {
      observer.disconnect();
      if (prior === null) root.removeAttribute("data-theme-family");
      else root.setAttribute("data-theme-family", prior);
    };
  }, []);
  return null;
}

export function MailMain({ children }: { children: ReactNode }) {
  return (
    <HouseStylesheets
      hrefs={[baseStylesheet, mainStylesheet, composeStylesheet]}
    >
      {children}
    </HouseStylesheets>
  );
}

export function MailInspector({ children }: { children: ReactNode }) {
  return (
    <HouseStylesheets hrefs={[baseStylesheet, inspectorStylesheet]}>
      {children}
    </HouseStylesheets>
  );
}

export function MailDialogs({ children }: { children: ReactNode }) {
  return (
    <HouseStylesheets
      hrefs={[baseStylesheet, kitStylesheet, dialogsStylesheet]}
    >
      <HouseThemeFamily />
      {children}
    </HouseStylesheets>
  );
}

export function MailOnboarding({ children }: { children: ReactNode }) {
  return (
    <HouseStylesheets hrefs={[baseStylesheet, onboardingStylesheet]}>
      {children}
    </HouseStylesheets>
  );
}
