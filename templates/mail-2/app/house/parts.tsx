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
    const prior = {
      family: root.getAttribute("data-theme-family"),
      replica: root.getAttribute("data-replica-theme"),
    };
    const apply = () => {
      if (root.getAttribute("data-theme-family") !== "agent-native")
        root.setAttribute("data-theme-family", "agent-native");
      if (root.hasAttribute("data-replica-theme"))
        root.removeAttribute("data-replica-theme");
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-theme-family", "data-replica-theme"],
    });
    return () => {
      observer.disconnect();
      for (const [name, value] of [
        ["data-theme-family", prior.family],
        ["data-replica-theme", prior.replica],
      ] as const) {
        if (value === null) root.removeAttribute(name);
        else root.setAttribute(name, value);
      }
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
