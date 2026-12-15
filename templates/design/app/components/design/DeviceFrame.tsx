import type { ReactNode } from "react";

import type { DeviceFrameType } from "./types";

interface DeviceFrameProps {
  type: DeviceFrameType;
  children: ReactNode;
  title?: string;
}

function DesktopFrame({
  children,
  title,
}: {
  children: ReactNode;
  title?: string;
}) {
  return (
    <div className="rounded-card overflow-hidden shadow-elevation-5 border border-line bg-surface-app">
      <div className="flex items-center gap-2 px-4 h-10 bg-surface-sunken border-b border-line">
        <div className="flex items-center gap-1.5">
          <div className="size-3 rounded-pill bg-status-danger" />
          <div className="size-3 rounded-pill bg-status-warning" />
          <div className="size-3 rounded-pill bg-status-success" />
        </div>
        {title && (
          <span className="flex-1 text-center type-caption text-fg-muted truncate">
            {title}
          </span>
        )}
      </div>
      <div className="overflow-hidden">{children}</div>
    </div>
  );
}

function TabletFrame({
  children,
  title,
}: {
  children: ReactNode;
  title?: string;
}) {
  return (
    <div className="rounded-dialog overflow-hidden shadow-elevation-5 border-[3px] border-line-strong bg-[var(--device-bezel)]">
      <div className="flex items-center justify-center h-5 bg-[var(--device-bezel)]">
        <div className="size-2.5 rounded-pill bg-[var(--device-detail-2)]" />
      </div>
      <div className="mx-1 overflow-hidden">
        {title && (
          <div className="text-center type-caption text-fg-muted py-1 bg-[var(--device-title-scrim)]">
            {title}
          </div>
        )}
        {children}
      </div>
      <div className="flex items-center justify-center h-5 bg-[var(--device-bezel)]">
        <div className="w-24 h-1 rounded-pill bg-[var(--device-detail-2)]" />
      </div>
    </div>
  );
}

function MobileFrame({
  children,
  title,
}: {
  children: ReactNode;
  title?: string;
}) {
  return (
    <div className="rounded-dialog overflow-hidden shadow-elevation-5 border-[3px] border-line-strong bg-[var(--device-bezel)]">
      <div className="relative flex items-center justify-between px-6 h-10 bg-[var(--device-bezel)]">
        <span className="type-label-strong text-[var(--device-fg)]">9:41</span>
        <div className="absolute left-1/2 -translate-x-1/2 top-1.5 w-24 h-6 rounded-pill bg-[var(--device-detail-1)]" />
        <div className="flex items-center gap-1">
          <svg
            width="16"
            height="12"
            viewBox="0 0 16 12"
            className="text-[var(--device-fg)]"
          >
            <rect x="0" y="8" width="3" height="4" fill="currentColor" />
            <rect x="4" y="5" width="3" height="7" fill="currentColor" />
            <rect x="8" y="2" width="3" height="10" fill="currentColor" />
            <rect x="12" y="0" width="3" height="12" fill="currentColor" />
          </svg>
          <svg
            width="22"
            height="12"
            viewBox="0 0 22 12"
            className="text-[var(--device-fg)]"
          >
            <rect
              x="0"
              y="1"
              width="18"
              height="10"
              rx="2"
              stroke="currentColor"
              fill="none"
              strokeWidth="1"
            />
            <rect
              x="2"
              y="3"
              width="14"
              height="6"
              rx="1"
              fill="currentColor"
            />
            <rect
              x="19"
              y="4"
              width="2"
              height="4"
              rx="0.5"
              fill="currentColor"
            />
          </svg>
        </div>
      </div>
      <div className="mx-0.5 overflow-hidden">
        {title && (
          <div className="text-center type-caption text-fg-muted py-1 bg-[var(--device-title-scrim)]">
            {title}
          </div>
        )}
        {children}
      </div>
      <div className="flex items-center justify-center h-6 bg-[var(--device-bezel)]">
        <div className="w-28 h-1 rounded-pill bg-[var(--device-detail-3)]" />
      </div>
    </div>
  );
}

export function DeviceFrame({ type, children, title }: DeviceFrameProps) {
  switch (type) {
    case "desktop":
      return <DesktopFrame title={title}>{children}</DesktopFrame>;
    case "tablet":
      return <TabletFrame title={title}>{children}</TabletFrame>;
    case "mobile":
      return <MobileFrame title={title}>{children}</MobileFrame>;
    default:
      return <>{children}</>;
  }
}
