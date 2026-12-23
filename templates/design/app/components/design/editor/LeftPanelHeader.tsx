import {
  PageHeader,
  PageHeaderActions,
  PageHeaderTitle,
} from "@agent-native/toolkit/ui/base-ui/page-header";
import type { ReactNode } from "react";

export function LeftPanelHeader({
  title,
  tone,
  density,
  children,
}: {
  title?: ReactNode;
  tone?: "muted";
  density?: "compact";
  children?: ReactNode;
}) {
  return (
    <PageHeader
      data-design-chrome-region="left-header"
      className="bg-surface-nav"
      {...(density ? { density } : {})}
    >
      {title ? (
        <PageHeaderTitle render={<h3 />} {...(tone ? { tone } : {})}>
          {title}
        </PageHeaderTitle>
      ) : null}
      {children ? <PageHeaderActions>{children}</PageHeaderActions> : null}
    </PageHeader>
  );
}
