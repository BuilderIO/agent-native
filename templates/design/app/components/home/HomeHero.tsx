import { GridBackdrop } from "@agent-native/toolkit/ui/base-ui/grid-backdrop";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

let homeHasMounted = false;

export function HomeHeroFrame({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={
        className ? `${className} relative isolate` : "relative isolate"
      }
    >
      <GridBackdrop
        style={
          { "--grid-backdrop-extent": "min(100vh, 56rem)" } as CSSProperties
        }
      />
      {children}
    </div>
  );
}

export function HomeHero({ children }: { children: ReactNode }) {
  const [enter] = useState(() => homeHasMounted);
  useEffect(() => {
    homeHasMounted = true;
  }, []);
  return (
    <HomeHeroFrame {...(enter ? { className: "design-home-enter" } : {})}>
      {children}
    </HomeHeroFrame>
  );
}
