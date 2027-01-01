import { useLocale, useT } from "@agent-native/core/client/i18n";
import { IconChevronDown } from "@tabler/icons-react";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";

import { buttonClassName } from "../website-redesign/ds/button";
import { copyText } from "../website-redesign/ds/clipboard";
import { DesktopLinkDialog } from "./desktop-link";
import { pictureCredit } from "./guides/picture-credits";
import { fullModCredits } from "./guides/works";
import { TerminalInstall } from "./store-command";
import {
  communityInstallCommand,
  isInstallableCommunityMod,
  isListableCommunityMod,
  isRepoHostMod,
  type CommunityMod,
} from "./store-community-mods";
import {
  CommunityActions,
  CommunityHostLink,
  CommunityHostWarning,
  CommunityOrigin,
} from "./store-community-ui";
import { apps, withdrawnMods } from "./store-content";
import { Highlights } from "./store-highlights";
import {
  communityStoreInstallItem,
  officialStoreInstallItem,
  StoreInstallCount,
} from "./store-install-count";
import { modBenefits } from "./store-mod-benefits";
import { modDetail, type ModComparisonDetail } from "./store-mod-details";
import {
  exerciseSample,
  modExample,
  stepsSample,
  type ModExample,
} from "./store-mod-examples";
import { type HostApp, hostApp, publicHost } from "./store-mod-hosts";
import { ModOutline } from "./store-mod-outline";
import { CommunityModIcon, ModIcon } from "./store-mod-rows";
import { useModCopy } from "./store-mods-copy";
import {
  modIcon,
  modImage,
  modPoster,
  modVideo,
  type Mod,
} from "./store-mods-data";
import { StoreActions } from "./store-open";
import { storeModPath } from "./store-pages";
import { ClipCredit, FullCredits } from "./store-picture-credit";
import { PictureLink } from "./store-picture-dialog";
import { useMobileDevice, useStorePath } from "./store-site-flag";
import { AppIcon, StoreScreenshot } from "./store-tiles";
import { StoreVideo } from "./store-video";

/** Mod pages have no list of credits at the end, so a licensed picture links to it. */
function ModCredit({ src }: { src: string }) {
  return (
    <>
      <ClipCredit src={src} className="mt-2" />
      {pictureCredit(src.split("?")[0] ?? src)?.credits.some(
        ({ license }) => license,
      ) && <FullCredits href={fullModCredits} />}
    </>
  );
}

function ModCloseUp({
  detail,
  before = false,
  src = detail.screenshot,
}: {
  detail: ModComparisonDetail;
  before?: boolean;
  src?: string;
}) {
  const { focus } = detail;
  const [x, y] = before && focus.before ? focus.before : focus.after;
  return (
    <span
      className="relative block w-full overflow-hidden rounded-xl ring-1 ring-[var(--b-border-subtle)]"
      style={{ aspectRatio: focus.width / focus.height }}
      aria-hidden="true"
    >
      <img
        src={src}
        width={detail.width}
        height={detail.height}
        loading="lazy"
        decoding="async"
        alt=""
        className="absolute h-auto max-w-none"
        style={{
          width: `${(100 * detail.width) / focus.width}%`,
          left: `${(-100 * x) / focus.width}%`,
          top: `${(-100 * y) / focus.height}%`,
        }}
      />
    </span>
  );
}

const hostStyle =
  "mt-1 inline-flex items-center gap-1.5 text-sm text-[var(--b-text-secondary)]";

/** The shared mod-page header for official and community listings. */
function ModDetailHeader({
  icon,
  name,
  host,
  originLine,
  installItem,
  actions,
}: {
  icon: ReactNode;
  name: string;
  host: ReactNode;
  originLine?: ReactNode;
  installItem?: string | undefined;
  actions: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-5">
      <div className="flex min-w-0 items-center gap-4">
        {icon}
        <div className="min-w-0">
          <h1 className="m-0 text-balance text-[length:var(--b-t-heading-3)] font-medium leading-tight tracking-[-0.035em]">
            {name}
          </h1>
          {originLine ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--b-text-secondary)]">
              {host}
              <span>·</span>
              {originLine}
              <StoreInstallCount kind="mod" item={installItem} prefix="·" />
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--b-text-secondary)]">
              {host}
              <StoreInstallCount
                kind="mod"
                item={installItem}
                prefix="·"
                className="mt-1"
              />
            </div>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex min-w-0 flex-col items-start gap-2 sm:ms-auto sm:items-end">
          {actions}
        </div>
      )}
    </header>
  );
}

const isSupportedCommunityHost = (appId: string) =>
  publicHost(appId) !== undefined;

function CommunityGet({ mod }: { mod: CommunityMod }) {
  const t = useT();
  const mobile = useMobileDevice();
  const available = isInstallableCommunityMod(mod, isSupportedCommunityHost);
  const label = available
    ? t("store.modDetail.get")
    : t("store.openInAgentNative");
  // Community listings aren't in Desktop's built-in slug map. Open search only.
  const query = new URLSearchParams({ tab: "mods", q: mod.name });
  const desktop = "agentnative-app://store/?" + query;
  const command = communityInstallCommand(mod, !available);
  // Desktop has no page for an app that only exists as a GitHub repository,
  // so the terminal command is the one way in.
  if (isRepoHostMod(mod))
    return command ? (
      <TerminalInstall
        beside={false}
        command={command}
        label={available ? undefined : t("store.community.inspect")}
      />
    ) : null;
  return (
    <div className="flex max-w-full items-center gap-1">
      {command && (
        <TerminalInstall
          beside
          command={command}
          label={available ? undefined : t("store.community.inspect")}
        />
      )}
      {mobile ? (
        <DesktopLinkDialog hash={"#store=app/" + mod.app} label={label} />
      ) : (
        <a href={desktop} className={buttonClassName({ variant: "cta" })}>
          {label}
        </a>
      )}
    </div>
  );
}

function CommunityModDetailBody({ mod }: { mod: CommunityMod }) {
  const t = useT();
  const listed = isListableCommunityMod(mod, isSupportedCommunityHost);
  const frames = mod.screenshots.map((src) => ({
    src,
    alt: mod.name,
  }));
  const first = frames.at(0);
  const second = frames.at(1);
  const detailsSection = (
    <section className="flex min-w-0 max-w-[68ch] flex-col items-start gap-3">
      <p className="m-0 text-base leading-relaxed text-[var(--b-text-secondary)] wrap-anywhere">
        {mod.summary}
      </p>
      {mod.instructions && mod.instructions !== mod.summary && (
        <p className="m-0 whitespace-pre-line text-base leading-relaxed text-[var(--b-text-secondary)] wrap-anywhere">
          {mod.instructions}
        </p>
      )}
      {listed && (
        <div className="mt-2 flex w-full flex-col gap-2 border-t border-solid border-[var(--b-border-subtle)] pt-4 text-sm text-[var(--b-text-secondary)]">
          <CommunityHostWarning mod={mod} />
          <CommunityActions mod={mod} />
        </div>
      )}
    </section>
  );
  const media = first ? (
    <ModGallery
      key={mod.slug}
      name={mod.name}
      compare={false}
      thumbnails={second ? [first, second] : undefined}
    >
      {(index) => {
        const frame = frames[index] ?? first;
        return (
          <PictureLink
            alt={frame.alt}
            href={frame.src}
            className="relative block min-w-0 cursor-zoom-in rounded-xl"
          >
            <img
              src={frame.src}
              alt={frame.alt}
              loading="lazy"
              decoding="async"
              className="block h-auto w-full rounded-xl border border-solid border-[var(--b-border-subtle)]"
            />
          </PictureLink>
        );
      }}
    </ModGallery>
  ) : null;
  return (
    <article className="flex min-w-0 flex-col gap-6">
      <ModDetailHeader
        icon={<CommunityModIcon mod={mod} size={56} showHost={false} />}
        name={mod.name}
        host={<CommunityHostLink mod={mod} />}
        originLine={<CommunityOrigin mod={mod} />}
        installItem={listed ? communityStoreInstallItem(mod.id) : undefined}
        actions={listed && <CommunityGet mod={mod} />}
      />
      {!listed && (
        <p className="m-0 max-w-[68ch] text-lg leading-relaxed">
          {t("store.modDetail.unavailable", { name: mod.name })}
        </p>
      )}
      {media ? (
        <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-x-10">
          <div className="min-w-0">{media}</div>
          {detailsSection}
        </div>
      ) : (
        detailsSection
      )}
    </article>
  );
}

export function StoreModDetail(
  props:
    | { mod: Mod; translated?: ReturnType<typeof modBenefits> }
    | { community: CommunityMod },
) {
  if ("community" in props) {
    return <CommunityModDetailBody mod={props.community} />;
  }
  return <OfficialModDetail {...props} />;
}
function OfficialModDetail({
  mod,
  translated,
}: {
  mod: Mod;
  translated?: ReturnType<typeof modBenefits>;
}) {
  const t = useT();
  const path = useStorePath();
  const copy = useModCopy();
  const { locale } = useLocale();
  const benefits = translated ?? modBenefits(mod.id, locale);
  const example = modExample(mod.id, locale);
  const sample = stepsSample(mod.id);
  const detail = modDetail(mod);
  const app = hostApp(mod.app);
  if (!app) return null;

  const name = copy.name(mod.id);
  const listed = apps.some((entry) => entry.id === app.id);
  const host = (
    <>
      <AppIcon app={app} size={18} />
      {t("store.modDetail.forApp", { app: app.name })}
    </>
  );
  const video = modVideo(mod);

  const intro =
    benefits?.intro ??
    (detail &&
      "id" in detail &&
      (detail.intro
        ? t(`store.modGuides.${detail.id}.intro`, {
            defaultValue: detail.intro,
          })
        : example?.intro));
  const secondary = detail && "id" in detail ? detail.secondary : undefined;
  const action = detail && "id" in detail ? detail.action : undefined;
  const inlineVideo =
    detail && "id" in detail && !detail.before && (!secondary || action);
  const frames =
    detail && "id" in detail && secondary
      ? ([
          {
            src: detail.screenshot,
            alt: t(`store.modGuides.${detail.id}.alt`, {
              defaultValue: detail.alt,
            }),
          },
          {
            src: secondary.screenshot,
            alt: t(`store.modGuides.${detail.id}.detailAlt`, {
              defaultValue: secondary.alt,
            }),
          },
          ...(action
            ? [
                {
                  src: action.screenshot,
                  alt: t(`store.modGuides.${detail.id}.actionAlt`, {
                    defaultValue: action.alt,
                  }),
                },
              ]
            : []),
        ] as const)
      : undefined;
  const sister = detail && "id" in detail ? detail.sister : undefined;
  const sibling = sister && apps.find((entry) => entry.id === sister.app);
  return (
    <article className="flex min-w-0 flex-col gap-6">
      <ModDetailHeader
        icon={<ModIcon mod={mod} size={56} showHost={false} />}
        name={name}
        installItem={
          withdrawnMods.has(mod.id)
            ? undefined
            : officialStoreInstallItem(mod.id)
        }
        host={
          listed ? (
            <Link
              className={hostStyle + " underline-offset-4 hover:underline"}
              to={path(`/apps/store/${app.id}`)}
            >
              {host}
            </Link>
          ) : (
            <span className={hostStyle}>{host}</span>
          )
        }
        actions={
          <>
            <StoreActions type="mod" id={mod.id} />
            {"openApp" in mod && !withdrawnMods.has(mod.id) && (
              <p className="m-0 text-sm text-[var(--b-text-secondary)]">
                {t("store.modDetail.selectMod", { app: app.name, name })}
              </p>
            )}
          </>
        }
      />
      {withdrawnMods.has(mod.id) && (
        <p className="m-0 max-w-[68ch] text-lg leading-relaxed">
          {t("store.modDetail.unavailable", { name })}
        </p>
      )}
      {intro && (
        <p className="m-0 max-w-[68ch] text-lg leading-relaxed text-[var(--b-text-secondary)]">
          <Highlights text={intro} />
        </p>
      )}
      {!detail && <ModOverview mod={mod} name={name} benefits={benefits} />}
      {detail && video && !inlineVideo && !video.alone && (
        <div className="w-full rounded-xl">
          <StoreVideo
            clip={video}
            poster={modImage(mod) ?? detail.screenshot}
            posterWidth={
              modImage(mod) && "width" in mod ? mod.width : detail.width
            }
            alt={name}
          />
        </div>
      )}
      {!detail ? null : "id" in detail ? (
        (() => {
          const media = video?.alone ? (
            <div className="w-full rounded-xl">
              <StoreVideo
                hero
                clip={video}
                poster={video.alone.poster}
                alt={locale === "en-US" ? video.alone.alt : name}
              />
              <ModCredit src={video.src} />
            </div>
          ) : detail.id !== "svgedit-merge-shades" ? (
            <ModGallery
              key={mod.id}
              name={name}
              compare={!!detail.before}
              thumbnails={frames}
            >
              {(index) => {
                const before = index === 1;
                if (video && inlineVideo && index === 0)
                  return (
                    <div className="rounded-xl">
                      <StoreVideo
                        hero
                        clip={video}
                        poster={detail.screenshot}
                        posterWidth={detail.width}
                        alt={t(`store.modGuides.${detail.id}.alt`, {
                          defaultValue: detail.alt,
                        })}
                      />
                      <ModCredit
                        src={
                          pictureCredit(video.src)
                            ? video.src
                            : detail.screenshot
                        }
                      />
                    </div>
                  );
                const frame =
                  [detail, detail.before ?? secondary, action][index] ?? detail;
                const alt =
                  frames?.[index]?.alt ??
                  t(
                    `store.modGuides.${detail.id}.${before ? "beforeAlt" : "alt"}`,
                    { defaultValue: frame.alt },
                  );
                return (
                  <>
                    <PictureLink
                      alt={alt}
                      href={frame.screenshot}
                      className="relative block min-w-0 cursor-zoom-in rounded-xl"
                    >
                      <StoreScreenshot
                        hero
                        src={frame.screenshot}
                        width={frame.width}
                        height={frame.height}
                        alt={alt}
                        className="block h-auto w-full rounded-xl border border-solid border-[var(--b-border-subtle)]"
                      />
                      <ModOutline src={frame.screenshot} />
                    </PictureLink>
                    <ModCredit src={frame.screenshot} />
                  </>
                );
              }}
            </ModGallery>
          ) : null;
          const detailsSection = (
            <section className="flex min-w-0 max-w-[68ch] flex-col items-start gap-3">
              {benefits ? (
                <Benefits value={benefits} />
              ) : (
                <>
                  <h2 className="m-0 text-balance text-2xl font-medium leading-tight [&:lang(ja)]:[word-break:auto-phrase]">
                    {t(`store.modGuides.${detail.id}.task`, {
                      defaultValue: detail.task,
                    })}
                  </h2>
                  <p className="m-0 text-base leading-relaxed text-[var(--b-text-secondary)]">
                    <Highlights
                      text={t(`store.modGuides.${detail.id}.workflow`, {
                        defaultValue: detail.workflow,
                      })}
                    />
                  </p>
                </>
              )}
              {sample && <CodeSample>{sample}</CodeSample>}
              {sample && example && (
                <CopySample key={mod.id} sample={sample} code />
              )}
              {mod.app === "univer" && (
                <p className="m-0 text-sm text-[var(--b-text-secondary)]">
                  {t("store.univerLimit")}
                </p>
              )}
              {detail.discussion && (
                <a
                  href={detail.discussion.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm underline underline-offset-4"
                >
                  {t(`store.modGuides.${detail.id}.link`, {
                    defaultValue: detail.discussion.label,
                  })}
                </a>
              )}
              {sister && sibling && (
                <Link
                  to={path(storeModPath(sister))}
                  className="inline-flex items-center gap-2 text-sm font-medium hover:underline"
                >
                  <img
                    src={modIcon(sister)}
                    alt=""
                    width={24}
                    height={24}
                    loading="lazy"
                    decoding="async"
                    className="rounded-md"
                  />
                  {sibling.name} · {copy.name(sister.id)}
                </Link>
              )}
            </section>
          );
          const sideBySide = Boolean(media) && !detail.before;
          return sideBySide ? (
            <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-x-10">
              <div className="min-w-0">{media}</div>
              {detailsSection}
            </div>
          ) : (
            <>
              {media}
              {detailsSection}
            </>
          );
        })()
      ) : (
        <>
          {!benefits && (
            <h2 className="m-0 max-w-[68ch] text-balance text-2xl font-medium leading-tight [&:lang(ja)]:[word-break:auto-phrase]">
              <Highlights text={copy.summary(mod.id)} />
            </h2>
          )}
          <ModComparison
            key={mod.id}
            detail={detail}
            benefits={benefits}
            name={name}
            app={app}
            pictures={!video?.alone}
            videoAlone={
              video?.alone && (
                <div className="w-full min-w-0 rounded-xl">
                  <StoreVideo
                    hero
                    clip={video}
                    poster={video.alone.poster}
                    alt={locale === "en-US" ? video.alone.alt : name}
                  />
                  <ModCredit src={video.src} />
                </div>
              )
            }
          />
        </>
      )}
      {detail && "id" in detail && detail.clipNote && video && (
        <details className="group text-sm text-[var(--b-text-secondary)]">
          <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden">
            {t("templateLanding.assets.imageCredits")}
            <IconChevronDown
              size={16}
              aria-hidden
              className="shrink-0 transition-transform group-open:rotate-180"
            />
          </summary>
          <p>
            {t(`store.modGuides.${detail.id}.clipNote`, {
              defaultValue: detail.clipNote,
            })}
          </p>
        </details>
      )}
      {example && <WorkedExample key={mod.id} value={example} />}
    </article>
  );
}

function Benefits({
  value,
}: {
  value: NonNullable<ReturnType<typeof modBenefits>>;
}) {
  return (
    <div className="grid gap-4">
      <ul className="m-0 grid list-disc gap-2.5 ps-5 text-base leading-relaxed text-[var(--b-text-secondary)]">
        {value.points.map((point) => (
          <li key={point}>
            <Highlights text={point} />
          </li>
        ))}
      </ul>
      <p className="m-0 text-base leading-relaxed text-[var(--b-text-secondary)]">
        <Highlights text={value.howTo} />
      </p>
    </div>
  );
}

/** The same start for a mod whose longer guide isn't written yet. */
function ModOverview({
  mod,
  name,
  benefits,
}: {
  mod: Mod;
  name: string;
  benefits: ReturnType<typeof modBenefits>;
}) {
  const copy = useModCopy();
  const { locale } = useLocale();
  const alt = locale === "en-US" && "resultAlt" in mod ? mod.resultAlt : name;
  const image = modPoster(mod);
  const video = modVideo(mod);
  const credit = video?.src ?? image;
  const text = benefits ? (
    <Benefits value={benefits} />
  ) : (
    <p className="m-0 max-w-[68ch] text-lg leading-relaxed text-[var(--b-text-secondary)]">
      <Highlights text={copy.summary(mod.id)} />
    </p>
  );
  if (!(image && "width" in mod)) return text;
  return (
    <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-x-10">
      <div className="w-full min-w-0 rounded-xl">
        {video ? (
          <StoreVideo
            hero
            clip={video}
            poster={image}
            posterWidth={mod.width}
            alt={locale === "en-US" ? (video.alone?.alt ?? alt) : alt}
          />
        ) : (
          <PictureLink
            alt={alt}
            href={image}
            className="relative block cursor-zoom-in rounded-xl"
          >
            <StoreScreenshot
              hero
              src={image}
              width={mod.width}
              height={mod.height}
              alt={alt}
              className="block h-auto w-full rounded-xl border border-solid border-[var(--b-border-subtle)]"
            />
            <ModOutline src={image} />
          </PictureLink>
        )}
        {credit && <ModCredit src={credit} />}
      </div>
      <div className="min-w-0 max-w-[68ch]">{text}</div>
    </div>
  );
}

function CodeSample({ children }: { children: ReactNode }) {
  return (
    <pre
      dir="ltr"
      className="m-0 max-w-full overflow-x-auto rounded-xl bg-[var(--b-bg-raised)] p-4 text-sm"
    >
      <code>{children}</code>
    </pre>
  );
}

/** Its labels are English, so only pages with an English exercise show it. */
function CopySample({ sample, code }: { sample: string; code: boolean }) {
  const [copied, setCopied] = useState<boolean>();
  return (
    <>
      <button
        type="button"
        className="cursor-pointer rounded-lg border border-solid border-[var(--b-border-default)] px-4 py-2 text-sm font-medium hover:bg-[var(--b-bg-raised)]"
        onClick={() => {
          void copyText(sample).then(setCopied);
        }}
      >
        {code ? "Copy code" : "Copy sample data"}
      </button>
      <span role="status" className="w-full empty:hidden text-sm">
        {copied === undefined
          ? null
          : copied
            ? "Copied"
            : "Select the example and copy it manually."}
      </span>
    </>
  );
}

function WorkedExample({ value }: { value: ModExample }) {
  const sample = exerciseSample(value);
  const rows = value.language
    ? undefined
    : sample?.split("\n").map((row) => row.split("\t"));
  return (
    <section className="mt-2 flex min-w-0 flex-col gap-3 border-t border-solid border-[var(--b-border-subtle)] pt-6">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 text-balance text-2xl font-medium leading-tight">
          {value.heading}
        </h2>
        {sample && <CopySample sample={sample} code={!!value.language} />}
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        {sample && value.language && <CodeSample>{sample}</CodeSample>}
        {rows && (
          <div className="overflow-x-auto rounded-xl border border-solid border-[var(--b-border-subtle)]">
            <table
              className="w-full text-start text-sm"
              aria-label={value.heading}
            >
              <thead className="bg-[var(--b-bg-raised)]">
                <tr>
                  {rows[0]?.map((cell) => (
                    <th key={cell} className="px-3 py-2 text-start font-medium">
                      {cell}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(1).map((row) => (
                  <tr
                    key={row.join("\t")}
                    className="border-t border-solid border-[var(--b-border-subtle)]"
                  >
                    {row.map((cell, i) => (
                      <td key={rows[0]?.[i]} className="px-3 py-2">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="m-0 max-w-[68ch] text-base leading-relaxed text-[var(--b-text-secondary)]">
          <Highlights text={value.example} />
        </p>
      </div>
    </section>
  );
}

function ModGallery({
  name,
  compare = true,
  thumbnails,
  children,
}: {
  name: string;
  compare?: boolean;
  thumbnails?: readonly { src: string; alt: string }[] | undefined;
  children: (index: number) => ReactNode;
}) {
  const t = useT();
  const [selected, setSelected] = useState(0);
  if (thumbnails)
    return (
      <div className="flex w-full min-w-0 flex-col gap-5">
        {children(selected)}
        <div className="flex gap-3" role="group" aria-label={name}>
          {thumbnails.map(({ src, alt }, index) => (
            <button
              key={src}
              type="button"
              aria-pressed={selected === index}
              onClick={() => setSelected(index)}
              className="cursor-pointer rounded-lg border border-solid border-[var(--b-border-subtle)] p-0.5 opacity-70 hover:opacity-100 aria-pressed:opacity-100 aria-pressed:outline aria-pressed:outline-offset-2"
            >
              <img
                src={src}
                alt={alt}
                width={80}
                height={50}
                className="block rounded-md"
                loading="lazy"
                decoding="async"
              />
            </button>
          ))}
        </div>
      </div>
    );
  if (!compare) return <div className="w-full min-w-0">{children(0)}</div>;
  return (
    <div className="grid min-w-0 gap-5 md:grid-cols-2">
      {(["before", "after"] as const).map((step) => (
        <figure key={step} className="m-0 grid min-w-0 content-start gap-2">
          <figcaption className="text-sm font-medium">
            {t(`store.modDetail.${step}`)}
          </figcaption>
          {children(step === "before" ? 1 : 0)}
        </figure>
      ))}
    </div>
  );
}

function ModComparison({
  detail,
  benefits,
  name,
  app,
  pictures,
  videoAlone,
}: {
  detail: ModComparisonDetail;
  benefits: ReturnType<typeof modBenefits>;
  name: string;
  app: HostApp;
  /** Off when the mod's clip plays in their place. */
  pictures: boolean;
  videoAlone?: ReactNode;
}) {
  const t = useT();
  const body = (
    <div className="max-w-[68ch] text-base leading-relaxed text-[var(--b-text-secondary)]">
      {benefits ? (
        <Benefits value={benefits} />
      ) : (
        <Highlights
          text={t(`store.modDetail.${detail.key}`, {
            defaultValue: detail.workflow,
          })}
        />
      )}
    </div>
  );
  if (videoAlone)
    return (
      <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-x-10">
        {videoAlone}
        {body}
      </div>
    );
  return (
    <>
      {pictures && (
        <ModGallery name={name}>
          {(index) => {
            const before = index === 1;
            const description = t(
              `store.modImages.${detail.key}.${before ? "before" : "after"}`,
            );
            const step = before ? "before" : "screenshot";
            const src = detail[step];

            return (
              <PictureLink
                alt={`${app.name} · ${description}`}
                href={src}
                className="block min-w-0 cursor-zoom-in rounded-xl"
              >
                <StoreScreenshot
                  hero
                  src={src}
                  width={detail.width}
                  height={detail.height}
                  alt={`${app.name} · ${description}`}
                  className="block h-auto w-full rounded-xl border border-solid border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)]"
                />
                <span
                  className="mt-3 block w-full"
                  style={{ maxWidth: detail.focus.width }}
                >
                  <ModCloseUp detail={detail} src={src} before={before} />
                </span>
              </PictureLink>
            );
          }}
        </ModGallery>
      )}
      {body}
    </>
  );
}
