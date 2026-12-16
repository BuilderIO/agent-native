import messages from "../../i18n/en-US";
import { MailCircularLoader, MailSkeleton } from "./mail-loading";

const BOOT_SKELETON_ROWS = 4;

export function MailBootSkeleton() {
  return (
    <div
      className="mail-boot-skeleton mail-loading-scope"
      data-mail-boot-skeleton
    >
      <aside
        aria-label={messages.mail.navigation.main}
        className="mail-boot-skeleton-rail mail-left-rail relative z-[30] flex max-md:!hidden !w-10 shrink-0 border-e-0 border-r border-border/70 !bg-background p-0 transition-none"
      >
        <div className="mail-boot-skeleton-rail-inner flex min-h-full w-full flex-col items-center gap-3 pt-7">
          <MailSkeleton
            width={28}
            height={28}
            style={{ borderRadius: "9999px" }}
          />
          <MailSkeleton
            width={24}
            height={24}
            style={{ borderRadius: "9999px" }}
          />
          <MailSkeleton
            width={24}
            height={24}
            style={{ borderRadius: "9999px" }}
          />
        </div>
      </aside>
      <div className="mail-boot-skeleton-list">
        <div className="mail-boot-skeleton-header" />
        <div className="mail-list-loading">
          <div
            role="progressbar"
            aria-label="Loading"
            className="mail-list-spinner"
            data-visible="true"
          >
            <MailCircularLoader size="small" />
          </div>
        </div>
        <div className="mail-boot-skeleton-rows" aria-hidden="true">
          {Array.from({ length: BOOT_SKELETON_ROWS }, (_, index) => (
            <div
              key={index}
              className="mail-boot-skeleton-row"
              data-mail-boot-skeleton-row
            >
              <MailSkeleton className="mail-boot-skeleton-sender" height={12} />
              <MailSkeleton
                className="mail-boot-skeleton-subject"
                height={12}
              />
              <MailSkeleton className="mail-boot-skeleton-time" height={12} />
            </div>
          ))}
        </div>
      </div>
      <div className="mail-boot-skeleton-right" />
    </div>
  );
}
