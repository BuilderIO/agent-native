import { useEffect, useState } from "react";

export function useCalendarShellPainted(initialized: boolean): boolean {
  const [painted, setPainted] = useState(initialized);
  useEffect(() => {
    if (initialized) setPainted(true);
  }, [initialized]);
  return initialized || painted;
}
