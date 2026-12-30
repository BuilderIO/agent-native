import { createContext, useContext } from "react";

export const EvidenceLabels = createContext<Record<string, string> | undefined>(
  undefined,
);

export function useEvidenceLabel() {
  const labels = useContext(EvidenceLabels);
  return (source: string) => labels?.[source] ?? source;
}
