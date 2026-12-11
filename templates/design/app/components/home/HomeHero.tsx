import { useEffect, useState, type ReactNode } from "react";

import { HomeShaderBackdrop } from "./HomeShaderBackdrop";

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
      <HomeShaderBackdrop />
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
