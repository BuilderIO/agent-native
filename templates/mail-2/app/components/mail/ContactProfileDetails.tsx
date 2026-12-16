import { useSession } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { isFreeEmailProvider } from "@agent-native/core/org/free-email-providers";
import {
  IconBrandBehance,
  IconBrandDribbble,
  IconBrandFacebook,
  IconBrandGithub,
  IconBrandInstagram,
  IconBrandLinkedin,
  IconBrandMedium,
  IconBrandX,
  IconLink,
  IconMailFilled,
  IconPhone,
  IconTargetArrow,
  IconUserFilled,
} from "@tabler/icons-react";
import { useState, type ReactNode } from "react";

import {
  GOOGLE_CONTACTS_SCOPES,
  type ContactLinkRow,
} from "../../../shared/contact-profile";
import { additionalPersonalMailDomains } from "../../lib/contact-personal-domains";
import { stripMailSearchQueryFromPath } from "../../lib/mail-search-query";
import { Button } from "../ui/button";
import {
  collapseContactBio,
  tokenizeContactBio,
  type ContactBioToken,
} from "./contact-bio-tokens";
import { useStartMailGmailOAuth } from "./use-workspace-gmail-oauth";

const BIO_PREVIEW_LENGTH = 200;
const CONTACTS_OAUTH_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/gmail.modify",
  ...GOOGLE_CONTACTS_SCOPES,
];

export function ContactAvatar({
  name,
  photoUrl,
  ownProfile = false,
}: {
  name: string;
  photoUrl?: string;
  ownProfile?: boolean;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showPhoto = !!photoUrl && failedUrl !== photoUrl;
  return (
    <span
      data-testid="contact-profile-avatar"
      aria-hidden="true"
      className="relative mt-1 flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-lg font-medium text-muted-foreground"
    >
      {ownProfile ? (
        <>
          <span className="mail-contact-avatar-initial">
            {Array.from(name.trim())[0]?.toUpperCase() ?? ""}
          </span>
          <IconUserFilled
            aria-hidden="true"
            className="mail-contact-avatar-person hidden"
          />
          <span className="mail-contact-avatar-account hidden">
            <IconMailFilled aria-hidden="true" size={12} />
          </span>
        </>
      ) : (
        (Array.from(name.trim())[0]?.toUpperCase() ?? "")
      )}
      {showPhoto ? (
        <img
          src={photoUrl}
          alt=""
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setFailedUrl(photoUrl)}
          className="absolute inset-0 size-full rounded-full object-cover"
        />
      ) : null}
    </span>
  );
}

export function ContactLocation({ location }: { location: string }) {
  return (
    <div className="pt-1 text-[12px] leading-5 text-[color:var(--mail-contact-muted)]">
      <a
        href={`https://maps.google.com/maps?q=${encodeURIComponent(location)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="hover:underline"
      >
        {location
          .split(",")
          .map((part) => part.trim())
          .find((part) => part !== "") ?? location}
      </a>
    </div>
  );
}

function ContactBioText({ tokens }: { tokens: readonly ContactBioToken[] }) {
  return tokens.map((token, index) => {
    if (token.kind === "text") {
      return <span key={index}>{token.value}</span>;
    }
    if (token.href.startsWith("mailto:")) {
      return (
        <a key={index} href={token.href} className="break-all hover:underline">
          {token.label}
        </a>
      );
    }
    return (
      <a
        key={index}
        href={token.href}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all hover:underline"
      >
        {token.label}
      </a>
    );
  });
}

// The biography body is keyed by its own text, so a changed biography starts collapsed again even
// though the surrounding section keeps its identity. A same-text/different-sender change cannot be
// detected here: the parent mount does not pass a sender identity prop, so that reset (if wanted)
// belongs at the parent seam.
function ContactBio({ bio }: { bio: string }) {
  const [expanded, setExpanded] = useState(false);
  const collapsed = !expanded && bio.length > BIO_PREVIEW_LENGTH;
  return (
    <p data-testid="contact-bio" className="break-words">
      {collapsed ? (
        <ContactBioText
          tokens={collapseContactBio(bio, BIO_PREVIEW_LENGTH).tokens}
        />
      ) : (
        <ContactBioText tokens={tokenizeContactBio(bio)} />
      )}
      {collapsed ? (
        <button
          type="button"
          aria-expanded={false}
          onClick={() => setExpanded(true)}
          className="-m-2.5 cursor-pointer p-2.5 hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          …
        </button>
      ) : null}
    </p>
  );
}

export function ContactAbout({
  title,
  organization,
  bio,
}: {
  title?: string;
  organization?: string;
  bio?: string;
}) {
  const role = [title, organization].filter(Boolean).join(" · ");
  if (!role && !bio) return null;
  return (
    <section
      data-testid="contact-about"
      className="mb-5 flex flex-col gap-1 text-[12px] leading-4 text-[color:var(--mail-contact-muted)]"
    >
      {role ? (
        <p data-testid="contact-role" className="break-words">
          {role}
        </p>
      ) : null}
      {bio ? <ContactBio key={bio} bio={bio} /> : null}
    </section>
  );
}

function hostIs(host: string, domain: string) {
  return host === domain || host.endsWith(`.${domain}`);
}

function LinkIcon({ url }: { url: string }) {
  const className = "size-4 shrink-0 text-muted-foreground";
  const host = new URL(url).hostname.toLowerCase();
  if (hostIs(host, "linkedin.com")) {
    return <IconBrandLinkedin aria-hidden="true" className={className} />;
  }
  if (hostIs(host, "github.com")) {
    return <IconBrandGithub aria-hidden="true" className={className} />;
  }
  if (hostIs(host, "wellfound.com")) {
    return <IconTargetArrow aria-hidden="true" className={className} />;
  }
  if (hostIs(host, "behance.net")) {
    return <IconBrandBehance aria-hidden="true" className={className} />;
  }
  if (hostIs(host, "dribbble.com")) {
    return <IconBrandDribbble aria-hidden="true" className={className} />;
  }
  if (hostIs(host, "medium.com")) {
    return <IconBrandMedium aria-hidden="true" className={className} />;
  }
  if (hostIs(host, "facebook.com")) {
    return <IconBrandFacebook aria-hidden="true" className={className} />;
  }
  if (hostIs(host, "instagram.com")) {
    return <IconBrandInstagram aria-hidden="true" className={className} />;
  }
  if (hostIs(host, "x.com") || hostIs(host, "twitter.com")) {
    return <IconBrandX aria-hidden="true" className={className} />;
  }
  return <IconLink aria-hidden="true" className={className} />;
}

const rowClassName =
  "flex w-full min-w-0 items-start gap-2 text-[18px] font-normal leading-4 text-[color:LinkText] hover:underline";
const rowLabelClassName =
  "truncate text-[13px] font-bold text-[color:var(--mail-contact-name-foreground)]";

export function ContactLinks({
  rows,
  className,
}: {
  rows: readonly ContactLinkRow[];
  className?: string;
}) {
  if (!rows.length) return null;
  return (
    <ul
      data-testid="contact-links"
      className={`flex flex-col gap-2 pb-1 ${className ?? ""}`}
    >
      {rows.map((row): ReactNode => {
        if (row.kind === "phone") {
          return (
            <li key={`tel:${row.value}`}>
              <a
                href={`tel:${row.value.replace(/[^\d+]/g, "")}`}
                className={rowClassName}
              >
                <IconPhone
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground"
                />
                <span className={rowLabelClassName}>{row.value}</span>
              </a>
            </li>
          );
        }
        if (row.kind === "domain") {
          return (
            <li key={`domain:${row.domain}`}>
              <a
                href={`https://${row.domain}`}
                target="_blank"
                rel="noopener noreferrer"
                className={rowClassName}
              >
                <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-muted-foreground/50">
                  <IconLink
                    aria-hidden="true"
                    className="size-2.5 text-background"
                  />
                </span>
                <span className={rowLabelClassName}>{row.domain}</span>
              </a>
            </li>
          );
        }
        return (
          <li key={row.url}>
            <a
              href={row.url}
              target="_blank"
              rel="noopener noreferrer"
              className={rowClassName}
            >
              <LinkIcon url={row.url} />
              <span className={rowLabelClassName}>{row.label}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

export function ContactDetailsAccess({
  accountEmail,
  partial,
}: {
  accountEmail: string;
  partial?: boolean;
}) {
  const t = useT();
  const { session } = useSession();
  const startGmailOAuth = useStartMailGmailOAuth();
  return (
    <Button
      variant="ghost"
      type="button"
      data-testid="contact-details-access"
      disabled={!session?.email}
      onClick={() =>
        void startGmailOAuth({
          returnPath: stripMailSearchQueryFromPath(
            `${window.location.pathname}${window.location.search}`,
          ),
          scope: "user",
          requestedScopes: CONTACTS_OAUTH_SCOPES,
          optionalScopes: GOOGLE_CONTACTS_SCOPES,
          targetAccountEmail: accountEmail,
        })
      }
      className="mb-4 inline-flex h-7 items-center rounded-sm px-2 text-[12px] text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
    >
      {partial
        ? t("mail.context.googleContactsPartial")
        : t("mail.context.googleContactsAccess")}
    </Button>
  );
}

const VISIBLE_MAIL_PROVIDER_WEBSITES = new Set([
  "outlook.co.uk",
  "aim.com",
  "proton.me",
  "pm.me",
  "tutanota.com",
  "tutanota.de",
  "tuta.io",
  "fastmail.com",
  "duck.com",
  "bk.ru",
  "inbox.ru",
  "163.com",
  "126.com",
  "sina.cn",
  "sohu.com",
  "freenet.de",
  "zohomail.com",
  "rediffmail.com",
  "btopenworld.com",
  "talktalk.net",
  "libero.it",
  "tiscali.it",
  "guerrillamail.com",
  "10minutemail.com",
  "trashmail.com",
  "yopmail.com",
  "tempmail.com",
  "throwawaymail.com",
  "sharklasers.com",
]);

function isMailosaurDomain(domain: string): boolean {
  return /(^|\.)mailosaur\.(net|io)$/.test(domain);
}

export function visibleContactDomain(
  email: string | null | undefined,
): string | undefined {
  const domain = email?.split("@")[1]?.toLowerCase();
  if (!domain || isMailosaurDomain(domain)) return undefined;
  const shown =
    (!isFreeEmailProvider(domain) ||
      VISIBLE_MAIL_PROVIDER_WEBSITES.has(domain)) &&
    !additionalPersonalMailDomains.has(domain);
  return shown ? domain : undefined;
}
