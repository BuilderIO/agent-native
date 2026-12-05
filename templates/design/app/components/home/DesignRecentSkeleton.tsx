import { FileCardSkeleton } from "@agent-native/toolkit/ui/base-ui/file-card";

export function DesignRecentSkeleton() {
  return (
    <ul className="file-card-grid" aria-busy="true">
      {Array.from({ length: 8 }, (_, index) => (
        <FileCardSkeleton key={index} />
      ))}
    </ul>
  );
}
