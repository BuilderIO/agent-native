import { useT } from "@agent-native/core/client/i18n";

import { GuideInstructions as Text } from "./guide-instructions";
import { EditorLabel } from "./store-editor-label";
import { EvenIcon } from "./store-even-icon";
import { FileTable } from "./store-file-table";
import { useStorePath } from "./store-site-flag";
import {
  TaskStill,
  TaskClip,
  FurtherReading,
  TaskHero,
  TaskGet,
} from "./task-guide";

const libreOfficeDraw = "LibreOffice Draw";
const media = "/store-preview/guides/visio/";
const pair = "grid items-center gap-5 md:grid-cols-2 md:gap-10 lg:gap-14";
const heading =
  "text-2xl font-semibold tracking-tight text-[var(--b-text-primary)] sm:text-3xl";
const link = "text-[var(--b-text-primary)] underline underline-offset-4";
const caption = "mt-3 text-sm leading-relaxed text-[var(--b-text-secondary)]";

export default function VisioGuide() {
  const path = useStorePath();
  const t = useT();
  const yes = t("store.howto.visio.yes");
  const no = t("store.howto.visio.no");
  const untested = t("store.howto.visio.untested");
  return (
    <div className="grid min-w-0 grid-cols-1 gap-12 text-base leading-relaxed text-[var(--b-text-secondary)] sm:gap-16 [&_strong]:text-[var(--b-text-primary)]">
      <section className="max-w-3xl">
        <TaskHero app="drawio" title={t("store.howto.visio.title")}>
          <p className="text-lg">
            <strong>
              <Text
                inline
                text={t("store.howto.visio.lead")}
                links={{
                  editor: (
                    <a
                      className={link}
                      href={path("/apps/store/drawio/")}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {"draw.io"}
                    </a>
                  ),
                }}
              />
            </strong>{" "}
            <Text
              inline
              text={t("store.howto.visio.view")}
              links={{
                standard: (
                  <strong>
                    {t("downloadPage.standardWeb", { app: "draw.io" })}
                  </strong>
                ),
              }}
            />
          </p>
          <Text
            text={t("store.howto.visio.older")}
            links={{
              office: (
                <a
                  className={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://www.libreoffice.org/discover/draw/"
                >
                  {libreOfficeDraw}
                </a>
              ),
            }}
          />
        </TaskHero>
      </section>

      <section className={pair}>
        <div className="space-y-5">
          <h2 id="open-diagram" className={heading + " scroll-mt-28"}>
            {t("store.howto.visio.open")}
          </h2>
          <TaskGet app="drawio" />
          <ol className="list-decimal space-y-4 ps-5 marker:font-semibold">
            <li>{t("store.howto.visio.drop")}</li>
            <li>{t("store.howto.visio.compare")}</li>
            <li>{t("store.howto.visio.move")}</li>
            <li>{t("store.howto.visio.save")}</li>
          </ol>
        </div>
        <div className="grid gap-6">
          <TaskClip
            title={t("store.howto.visio.open")}
            src={media + "drawio-vsdx-drop"}
            caption={t("store.howto.visio.clip")}
          />
          <TaskClip
            title={t("store.howto.visio.moveTitle")}
            src={media + "visio-move-connected"}
            caption={
              <>
                {t("store.howto.visio.moveCaption")}{" "}
                <a
                  className={link}
                  href={media + "request-workflow.vsdx"}
                  download
                >
                  {t("store.howto.visio.download")}
                </a>
              </>
            }
          />
        </div>
      </section>

      <section className="space-y-5">
        <h2 className={heading}>{t("store.howto.visio.same")}</h2>
        <p className="max-w-3xl">{t("store.howto.visio.loss")}</p>
        <div className="grid gap-5 md:grid-cols-2 md:gap-10 lg:gap-14">
          {[
            {
              name: "draw.io",
              icon: "drawio.svg",
              file: "substation-drawio.webp",
              alt: t("store.howto.visio.missing"),
            },
            {
              name: libreOfficeDraw,
              icon: "libreoffice.png",
              file: "substation-libreoffice.webp",
              alt: t("store.howto.visio.kept"),
            },
          ].map(({ name, icon, file, alt }) => (
            <TaskStill
              key={file}
              width={1900}
              height={1190}
              src={media + file}
              alt={alt}
              caption={
                <span className="flex items-center gap-2">
                  <EvenIcon src={"/store-preview/icons/" + icon} size={20} />{" "}
                  {name}
                </span>
              }
            />
          ))}
        </div>
        <p className={caption}>
          <Text
            inline
            text={t("store.howto.visio.credit")}
            links={{
              author: (
                <a
                  className={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://zenodo.org/records/24343784"
                >
                  {"Ramiro Augusto Costa"}
                </a>
              ),
              license: (
                <a
                  className={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://creativecommons.org/licenses/by/4.0/"
                >
                  {"CC BY 4.0"}
                </a>
              ),
            }}
          />
        </p>
      </section>

      <section className="min-w-0 space-y-4">
        <h2 className={heading}>{t("store.howto.visio.apps")}</h2>
        <FileTable
          columns={[
            ".vsdx",
            ".vsd",
            ".vdx",
            t("store.howto.visio.attached"),
            t("store.howto.visio.export"),
          ]}
          rows={[
            {
              app: "draw.io Desktop",
              cells: [yes, yes, no, t("store.howto.visio.most"), no],
            },
            {
              app: libreOfficeDraw,
              cells: [yes, yes, yes, no, no],
            },
            {
              app: "Lucidchart",
              cells: [
                yes + "*",
                yes + "*",
                yes + "*",
                untested,
                t("store.howto.visio.paid"),
              ],
            },
            { app: "Excalidraw", cells: [no, no, untested, "–", no] },
            { app: "Mermaid", cells: [no, no, no, "–", no] },
          ]}
        />
        <p className={caption}>
          *{" "}
          <Text
            inline
            text={t("store.howto.visio.note")}
            links={{
              formats: (
                <a
                  className={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://help.lucid.co/hc/en-us/articles/21381214243604-Troubleshooting-Import-diagrams-into-Lucidchart"
                >
                  {t("store.howto.visio.formats")}
                </a>
              ),
              plans: (
                <a
                  className={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://help.lucid.co/hc/en-us/articles/360056903132-Lucid-Plans"
                >
                  {t("store.howto.visio.plans")}
                </a>
              ),
            }}
          />
        </p>
      </section>

      <section className="space-y-6">
        <h2 className={heading}>{t("store.howto.visio.newDiagram")}</h2>
        <div className="grid gap-5 md:grid-cols-2 md:gap-10 lg:gap-14">
          {[
            {
              name: "Excalidraw",
              id: "excalidraw",
              src: "/store-preview/apps/excalidraw.webp",
              alt: t("store.howto.visio.sketchAlt"),
              note: t("store.howto.visio.sketch"),
            },
            {
              name: "Mermaid",
              id: "mermaid",
              src: "/store-preview/guides/mermaid-review/board-mermaid.webp",
              alt: t("store.howto.visio.textAlt"),
              note: t("store.howto.visio.text"),
            },
          ].map(({ name, id, src, alt, note }) => (
            <div className="space-y-3" key={id}>
              <TaskStill
                width={id === "mermaid" ? 2880 : 2040}
                height={id === "mermaid" ? 1800 : 1275}
                src={src}
                alt={alt}
              />
              <h3 className="text-xl font-semibold text-[var(--b-text-primary)]">
                <EditorLabel name={name} />
              </h3>
              <p>
                {note}{" "}
                <a className={link} href={path("/apps/reviews/" + id + "/")}>
                  {t("store.howto.visio.review", { app: name })}
                </a>
              </p>
            </div>
          ))}
        </div>
      </section>

      <details className="max-w-3xl space-y-4">
        <summary className="cursor-pointer font-semibold text-[var(--b-text-primary)]">
          {t("store.howto.visio.method")}
        </summary>
        <p>{t("store.howto.visio.setup")}</p>
        <p>{t("store.howto.visio.counts")}</p>
        <p>{t("store.howto.visio.fourth")}</p>
        <p>{t("store.howto.visio.mac")}</p>
        <p>{t("store.howto.visio.result")}</p>
      </details>
      <FurtherReading
        links={[
          [
            t("store.howto.visio.import"),
            "https://www.drawio.com/doc/faq/import-diagram",
          ],
          [
            t("store.howto.mermaidSequence.title"),
            "/apps/guides/mermaid-sequence-diagram/",
          ],
        ]}
      />
    </div>
  );
}
