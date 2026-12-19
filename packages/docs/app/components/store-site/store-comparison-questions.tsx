import { evidenceUrl } from "./store-photo-report-data";
import { IconChevronDown } from "@tabler/icons-react";
import { Highlights } from "./store-highlights";

type Question = [question: string, answer: string, label: string, href: string];
const questions: Record<string, Question[]> = {
  photoshop: [
    [
      "Can I send a PhotoCraft PSD back to someone using Photoshop?",
      "Yes. **Photoshop reopened all 26 files** after we added a blank layer in PhotoCraft. In a separate poster test we could edit the headline after replacing a missing font. If a client needs to adjust a Smart Filter, check that filter with them before handing over the project.",
      "See what survived the handoff",
      "#matrix-psd-handoff",
    ],
    [
      "Is there a free editor that does everything Photoshop does?",
      "**Neither PhotoCraft nor Compositor covers every Photoshop workflow.** For example, PhotoCraft can’t run Photoshop’s UXP panels, and Compositor turns imported Smart Objects into pixels. If you rely on a particular plug-in or reusable mockup, that’s the first thing to check.",
      "Compare editing features",
      "#matrix",
    ],
    [
      "How much longer does a large edit take in PhotoCraft?",
      "For one 11-layer photo, **about four seconds longer**. Opening the file, inverting a layer and saving a PNG took 5.59 seconds in PhotoCraft and 1.42 seconds in Photoshop on the same Mac. The browser test includes waiting for a visible change. The desktop script doesn’t measure that wait.",
      "See timings and test conditions",
      "#performance",
    ],
    [
      "Why does my PSD look different if all the layers are still there?",
      "The editor can preserve a layer while **drawing its effects differently**. We saw this with patterns and color adjustments. Compare an exported PNG with the original before you flatten a file or send it to print.",
      "Inspect the pixel differences",
      "#file-compatibility",
    ],
    [
      "Can I reuse my Photoshop actions in PhotoCraft?",
      "**Some actions need changes.** PhotoCraft stops at a step it can’t run and names that step. Try your action on a copy of one photo before applying it to a whole shoot.",
      "Check action support",
      "#matrix-actions",
    ],
  ],
  figma: [
    [
      "Can I open my Figma files in FigCraft or OpenPencil?",
      "**Both importers read all 25 local .fig files we tried.** Check the details before moving a project. FigCraft straightened curved lettering and OpenPencil lost part of a shield. In a separate browser test, FigCraft couldn’t open a large design kit and OpenPencil timed out.",
      "Compare the imported designs",
      "#file-compatibility",
    ],
    [
      "Will my components still work if I go back to Figma?",
      "In our FigCraft button set, **both buttons stayed linked to the main component**. Moving its label in Figma moved the text on both buttons, and the red Cancel button kept its own styling. That small example leaves shared team libraries untested.",
      "See the component test",
      "#matrix-fig",
    ],
    [
      "How do I export a Figma design as one PDF?",
      "In Figma, put each page in its own top-level frame, then choose **File → Export frames to PDF**. Figma reads the frames from the top left, so check the order before sending it. If you only need some frames, copy those to a separate page first.",
      "Figma’s export guide",
      "https://www.figma.com/blog/our-path-to-creating-the-highest-quality-pdf-exporter/",
    ],
    [
      "Can a developer change the text in my exported SVG?",
      "**Only if the letters are still text.** Figma kept our prices editable with Outline text switched off. In FigCraft, turn off text outlines before exporting. OpenPencil kept the text, but some spacing changed.",
      "Compare the same storefront in three editors",
      "#design-test",
    ],
    [
      "Does FigCraft keep auto layout when I reopen a design?",
      "**Yes, in the native file we tried.** We widened one button after reopening the file. The frame grew and the adjacent button moved with it. If you share a component library, test the links between files separately.",
      "Check the layout test",
      "#matrix-layout",
    ],
  ],
  miro: [
    [
      "Can I use Excalidraw offline?",
      "**Yes.** Open Excalidraw while you’re online so the browser can cache it. Save a copy as an .excalidraw file if you want to move the drawing to another device. You’ll need a connection to work together live.",
      "Excalidraw’s offline features",
      "https://github.com/excalidraw/excalidraw#excalidrawcom",
    ],
    [
      "Can my team edit the same board if we host Excalidraw ourselves?",
      "**Yes, with a separate collaboration server.** Hosting the drawing editor alone gives everyone a place to draw, but it won’t put you in the same live session. The hosted version of Excalidraw includes shared rooms.",
      "Compare live editing options",
      "#matrix-live-collaboration",
    ],
    [
      "Can I edit a flowchart visually and keep the Mermaid code in sync?",
      "**Miro keeps supported changes in sync** until you switch to free-form editing. Excalidraw turns the diagram into independent shapes. If your team reviews changes in Git, keep the Mermaid text as the original.",
      "See how each editor handles Mermaid",
      "#matrix-mermaid-editing",
    ],
    [
      "Can I run a timed vote in Excalidraw?",
      "**You can vote with dots, but you’ll need to count them yourself.** For a workshop with a deadline and an automatic tally, Miro offers timed voting on eligible plans.",
      "Compare workshop tools",
      "#matrix-timed-voting",
    ],
    [
      "Which file should I share so someone else can edit my diagram?",
      "Send **the .excalidraw file or the Mermaid source**. A screenshot is fine for a slide, but it won’t let a teammate change a label or reconnect an arrow.",
      "Compare editable backups",
      "#matrix-editable-backups",
    ],
  ],
  "vs-code": [
    [
      "Can I keep my VS Code extensions if I switch?",
      "**Check the extensions you rely on individually.** The browser version here uses code-server, which gets extensions from Open VSX. You can install Vim there, but Microsoft’s Live Share isn’t listed. Zed and Lapce have their own catalogs.",
      "Compare extension support",
      "#matrix-extensions",
    ],
    [
      "Which editor lets me work on a remote machine without VS Code?",
      "**Zed and Lapce can open remote projects** from a desktop app. If you want to work from a browser instead, run code-server on the machine that holds your files.",
      "Compare remote access",
      "#matrix-remote-development",
    ],
    [
      "Why can saving code feel slower than saving plain text?",
      "**A formatter can delay the save.** On an offline Mac, Zed 0.174.6 waited about two seconds for a formatter installation to time out. With formatting off, the same file saved in 25 milliseconds. If only one file type feels slow, check its formatter first.",
      "See the offline save tests",
      evidenceUrl.replace("/README.md", "/editors/save-offline.md"),
    ],
    [
      "Is the open-source version the same as the VS Code I download from Microsoft?",
      "**They share an editor core.** Microsoft adds proprietary parts to its distribution. The browser edition here runs through code-server, so the extension catalog and remote workflow differ.",
      "See what you can customize",
      "#matrix-customize-the-source",
    ],
    [
      "Can a teammate join my coding session without Live Share?",
      "**Zed includes project sharing.** For a team working in code-server, CodeTogether is another option. Agree on the tool first so a teammate can join before you start debugging.",
      "Compare collaboration options",
      "#matrix-live-collaboration",
    ],
  ],
};

export function ComparisonQuestions({ slug }: { slug: string }) {
  const items = questions[slug];
  if (!items) return null;
  return (
    <section
      id="questions"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2 className="m-0 mb-4 text-2xl font-medium tracking-tight">
        Frequently asked questions
      </h2>
      {items.map(([question, answer, label, href]) => (
        <details
          key={question}
          className="group border-b border-[var(--b-border-subtle)]"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-5 py-5 text-lg leading-snug [&::-webkit-details-marker]:hidden">
            {question}
            <IconChevronDown
              size={18}
              aria-hidden
              className="shrink-0 group-open:rotate-180"
            />
          </summary>
          <div className="lg:max-w-[75%] pb-6 leading-relaxed text-[var(--b-text-secondary)]">
            <p className="m-0 mb-3">
              <Highlights text={answer} />
            </p>
            <a
              className="text-sm underline underline-offset-4 hover:text-[var(--b-text-primary)]"
              href={href}
            >
              {label}
            </a>
          </div>
        </details>
      ))}
    </section>
  );
}
