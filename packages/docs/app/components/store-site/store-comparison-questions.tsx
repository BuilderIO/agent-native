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
