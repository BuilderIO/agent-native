import { useEffect, useState } from "react";

export function useOpenReadFocus() {
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const onFocus = () => setRevision((value) => value + 1);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);
  return revision;
}
