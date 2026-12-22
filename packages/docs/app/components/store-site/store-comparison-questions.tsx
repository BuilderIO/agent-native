import { IconChevronDown } from "@tabler/icons-react";

import { reviewFor } from "./guides";
import { guideData } from "./guides/comparisons";
import { Highlights } from "./store-highlights";
import { evidenceUrl } from "./store-photo-report-data";
import { QuestionColumns } from "./store-question-columns";
import { appsQuestions } from "./store-questions-apps";
import { artsQuestions } from "./store-questions-arts";
import { docsQuestions } from "./store-questions-docs";

export type Question = [
  question: string,
  answer: string,
  label: string,
  href: string,
];
const questions: Partial<Record<string, Question[]>> = {
  ...appsQuestions,
  ...artsQuestions,
  ...docsQuestions,
  word: [
    [
      "Can I send a WordCraft document to someone who uses Word?",
      "**Save a DOCX for editing and a PDF for reference.** Your recipient can compare the two if a missing font moves a heading or changes where a page ends.",
      "WordCraft’s supported formats",
      "https://github.com/storytold/wordcraft/blob/261c6192c03d90fe6de6ca2ccd4beae37f865159/README.md",
    ],
    [
      "What should I check before returning tracked changes?",
      "**Try rejecting a deleted table row in Word.** A reviewer reported lost revisions inside tables even though other parts of the file survived. Keep the original until you’ve checked the revision history.",
      "Try the sample order form",
      "#sample-files",
    ],
    [
      "Can I run a Word macro in WordCraft?",
      "**WordCraft keeps the VBA code but won’t run it.** If a template depends on a macro to fill in names or calculate totals, run it in desktop Word before sending the completed document.",
      "WordCraft compatibility notes",
      "https://github.com/storytold/wordcraft/blob/261c6192c03d90fe6de6ca2ccd4beae37f865159/docs/gaps.md",
    ],
    [
      "Can two people edit the same paragraph at once?",
      "Use **a shared Word document** if both writers need to see changes as they type. WordCraft suits a draft that passes from one writer to the next.",
      "Live coauthoring",
      "#matrix-live-coauthoring",
    ],
    [
      "How can I find edits when a reviewer forgot to track changes?",
      "**Compare the two drafts.** Keep the copy you sent and compare it with the returned document before accepting any revisions.",
      "Compare drafts",
      "#matrix-compare-drafts",
    ],
  ],
  acrobat: [
    [
      "Can I correct a scanned invoice in PdfCraft?",
      "In OCR Verify, **Searchable Image (Exact)** keeps the scan and puts corrected text behind it. **Editable text** creates a separate PDF with visible text. To change the amount on the original invoice, correct the source document and generate a new PDF.",
      "See how the sample scan works",
      "#sample-files",
    ],
    [
      "Will OCR recognize names with accents?",
      "The bundled models in PdfCraft 0.23.2 cover **unaccented Latin letters**. Search for a name you know contains an accent before relying on the index for a whole archive.",
      "PdfCraft’s OCR limits",
      "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/docs/gaps.md",
    ],
    [
      "Will I lose bookmarks when I merge several PDFs?",
      "**PdfCraft keeps the existing bookmarks** under a new bookmark for each file. That gives readers a shortcut to each original document.",
      "Combining PDFs",
      "#matrix-combine-pdfs",
    ],
    [
      "Can two identical-looking pages have different search results?",
      "**Yes. Check the text before deleting a copy.** With the optional Find duplicate pages mod in PdfCraft, choose Edit → Pages → Find duplicate pages. It selects later visual matches for review. A later page might have the corrected invoice number in its search layer. The tool skips pages with links, comments or form fields.",
      "How PdfCraft compares pages",
      "https://github.com/BuilderIO/agent-native/blob/b9c412b8fc27a7732cca5314ac5f607281feb174/mods/pdfcraft/pdfcraft-find-duplicates/README.md",
    ],
    [
      "How do I remove the wrong copy in Acrobat?",
      "**Save the merged PDF under a new name first.** In Acrobat Standard or Pro, choose All tools → Organize pages. Select the unwanted thumbnail, choose Delete pages and confirm with OK. Save and reopen the file to check the remaining page. This requires editing permission.",
      "Remove pages in Acrobat",
      "https://helpx.adobe.com/acrobat/desktop/edit-documents/organize-pages/delete-pages.html",
    ],
    [
      "Do I need Acrobat for a timestamped signature?",
      "If the recipient requires a **trusted server timestamp**, keep Acrobat for that step and configure a timestamp server. Adding a visible signature or typing a date in PdfCraft won’t meet that requirement.",
      "Signature support",
      "#matrix-trusted-timestamps",
    ],
    [
      "Can I make several scanned PDFs searchable at once?",
      "Choose **Scan & OCR → Recognize text → In multiple files** and select the PDFs. Give each file a unique name first. If two files have the same name, PdfCraft stops the whole batch before it starts.",
      "How PdfCraft checks file names",
      "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/crates/ui-egui/src/workflows/ocr_ui.rs#L753-L763",
    ],
  ],
  "google-photos": [
    [
      "Why did a photo move to a different day after import?",
      "**Check a photo whose date you changed in Google Photos.** Compare the date and time zone there with the imported copy. The file may still contain the original capture time. Immich’s regular uploader skips the extra details in Google Takeout’s JSON files.",
      "Google’s illustrated example of changing dates on the web (2016)",
      "https://blog.google/products-and-platforms/products/photos/google-photos-one-year-200-million/",
    ],
    [
      "Why is the Duplicates page empty after I upload a burst?",
      "**Immich checks for identical files during upload.** Finding similar shots takes machine learning, which the Store edition disables. Rank sharpness sorts existing groups by edge contrast. To compare a burst, select two frames and use the optional Compare details mod.",
      "How Immich decides when to look for similar photos",
      "https://github.com/immich-app/immich/blob/3cda48cf1587ab1d7bece6a52418bc78b4f98789/server/src/utils/misc.ts#L94-L102",
    ],
    [
      "How can I compare two similar shots in Immich?",
      "With the optional **Compare details** mod enabled, select two still photos in Photos and choose Compare details from the menu. Scroll over a detail to zoom both pictures together. Drag to pan and double-click either picture to reset both views. We checked these controls in a simulated viewer.",
      "What we checked in the photo viewer",
      evidenceUrl.replace("/README.md", "/fieldwork/visual/compare-details.md"),
    ],
    [
      "Can I try Immich without moving my photo folders?",
      "**Upload copies of a few pictures to the Store library.** To browse folders in place, you need a separate Immich server with the folders mounted as an external library.",
      "Immich’s external library guide",
      "https://docs.immich.app/features/libraries/",
    ],
    [
      "Are my Google Photos Locked Folder pictures backed up?",
      "**Check Locked Folder backup separately** before you erase an old phone. A photo without a backup may exist only on that device. Edited copies and copies saved by other people stay outside the folder when you move the original.",
      "Check Locked Folder backup in Google Photos",
      "https://support.google.com/photos/answer/10694388?hl=en",
    ],
    [
      "Will my photo reappear in its albums when I move it out of Locked Folder?",
      "**Immich removes the photo from every album when you move it to Locked Folder.** Note the album names first. If you move the photo back to the timeline, add it to those albums again.",
      "How Immich handles albums when you lock a photo",
      "https://github.com/immich-app/immich/blob/3cda48cf1587ab1d7bece6a52418bc78b4f98789/server/src/services/asset.service.ts#L171-L177",
    ],
    [
      "Can I back up just my camera roll?",
      "**The Store library is local to your computer.** With a separate server that your phone can reach, you can select just the camera roll in the Immich mobile app.",
      "Set up mobile backup",
      "https://docs.immich.app/features/mobile-backup/",
    ],
    [
      "Can I share a trip album without leaving the link open forever?",
      "**A link to the Store library won’t open on a friend’s device.** On a separate Immich server that guests can reach, set an expiration date and a password.",
      "Sharing controls",
      "#matrix-share-by-link",
    ],
    [
      "Can I search for “dog on a beach”?",
      "**The Store edition has machine learning turned off.** Waiting for indexing won’t enable descriptive search. For that feature, use an Immich server with machine learning enabled.",
      "Descriptive search",
      "#matrix-search-by-description",
    ],
    [
      "Can I automatically share just the photos of my child?",
      "Google Photos offers **partner sharing by person** where face grouping is available. The Store library can’t share with another device. On a separate Immich server, use a selected album to limit which photos someone can see.",
      "Partner sharing",
      "#matrix-partner-sharing",
    ],
  ],
  capcut: [
    [
      "Can FilmCraft zoom in on clicks in an existing video?",
      "**Only if you saved the click data** for the Zoom clicks mod. A video alone shows the pointer but doesn’t tell the mod when you clicked. For an older recording, position the zooms by hand.",
      "See the screen recording example",
      "#option-filmcraft",
    ],
    [
      "Should I put the subtitles in the video or send a separate file?",
      "**Burn them in for a muted social feed** where the words need to be visible immediately. Send an SRT alongside the video when the player lets viewers choose whether to show captions.",
      "Compare caption options",
      "#differences",
    ],
    [
      "Can I deliver an MP4 from FilmCraft?",
      "**Export a short MP4 before editing the full recording.** Choose a section with a zoom and a caption. Play it on the device your audience uses and check that the text stays legible as the picture moves. If export fails, try MOV.",
      "Export results",
      "#matrix-h264-mp4-export",
    ],
    [
      "Will FilmCraft generate captions automatically?",
      "**The Store edition can’t generate captions from speech.** Import an SRT file or type the lines on the timeline. Some standalone FilmCraft builds can transcribe audio after you download a speech model.",
      "Automatic captions",
      "#matrix-automatic-captions",
    ],
    [
      "How do I remove a green background in FilmCraft?",
      "Look for **Ultra Key** in video effects. It fills the role of Chroma Key in CapCut. Check the edges around hair against the replacement background.",
      "Green screen controls",
      "#matrix-green-screen",
    ],
  ],
  lightroom: [
    [
      "Can I bring my Lightroom Classic catalog into the Store edition?",
      "**The Store edition imports photos directly.** To import a .lrcat file, open standalone LightCraft on your desktop and choose File → Import Lightroom Catalog. Create a new library and check a collection you know well. The original photos stay in place.",
      "LightCraft’s catalog import guide",
      "https://github.com/storytold/lightcraft/blob/84fad67b66816941bd8b35adf86f60ec5155413c/docs/lightroom-catalog-import.md",
    ],
    [
      "Why did LightCraft export both photos when I only picked one?",
      "**Export uses the selection.** The pick flag marks a favorite without changing which thumbnails are selected. Click the winning thumbnail on its own and look for “Export 1 Photo” before you save.",
      "Try it with the two Apollo photos",
      "#sample-files",
    ],
    [
      "Why do my RAW photos look different with the same settings?",
      "The editors interpret camera color and adjustments differently. **Compare finished exports** before changing a preset. A soft preview can look sharp at full size, while a difference in skin tone or highlight detail can remain.",
      "See a photographer’s comparison",
      "https://www.manuelrossi.com/en/blog/lightcraft-free-lightroom-clone/",
    ],
    [
      "Will edits on my Mac appear on my phone?",
      "**LightCraft keeps the catalog local.** Keep Lightroom if you regularly start on your phone and finish the same edit on your Mac.",
      "Cloud sync",
      "#matrix-built-in-cloud-sync",
    ],
    [
      "How do I pick the sharpest frame from a burst?",
      "**Synchronize zoom** in LightCraft and compare the same detail in each frame. Check the eyes in a portrait before assigning stars.",
      "Side-by-side inspection",
      "#matrix-compare-similar-shots",
    ],
  ],
  illustrator: [
    [
      "Can I open an Illustrator file in VectorCraft?",
      "**Try opening the entire .ai file with layers and editing data enabled.** VectorCraft can sometimes read the original objects even without a PDF copy. If that fails, ask the designer to save a copy with Create PDF Compatible File enabled. Keep the original for live effects.",
      "Adobe’s save options",
      "https://helpx.adobe.com/illustrator/desktop/save-and-export/export-files-to-different-formats/save-artwork-in-illustrator-ai-format.html",
    ],
    [
      "Should I outline the text in a logo before sending it?",
      "**Keep an editable master.** Outlines preserve the letter shapes when a client lacks the font, but the client can’t type a new name. If they need both, send an outlined copy alongside the editable artwork and identify the font.",
      "Try editing the sample logo",
      "#sample-files",
    ],
    [
      "Is a print-ready PDF enough for the next designer?",
      "Only if they need the finished artwork. **PDF/X is for print delivery.** If they’ll need to change an Illustrator effect, send the original .ai file as well.",
      "Adobe’s PDF options",
      "https://helpx.adobe.com/illustrator/desktop/save-and-export/export-files-to-different-formats/pdf-x-standards-compatibility-general-options.html",
    ],
    [
      "Which editor can handle a gradient mesh?",
      "**VectorCraft documents mesh gradients.** SVG-Edit offers linear and radial fills, which work well for simpler shading.",
      "Gradient support",
      "#matrix-gradient-fills",
    ],
    [
      "Can I use my Substance materials on a 3D logo?",
      "**Keep Illustrator for that render.** VectorCraft can shade 3D artwork but lacks Adobe Substance materials and ray tracing.",
      "3D rendering",
      "#matrix-3d-rendering",
    ],
  ],
  tldraw: [
    [
      "Can I move an Excalidraw diagram into tldraw without redrawing it?",
      "**Our labels and connectors survived the paste**, but three different fills turned gray. If color tells readers what’s approved or blocked, check those shapes first. Keep the original drawing for revisions.",
      "Compare the two drawings",
      "#sample-files",
    ],
    [
      "Which whiteboard works better for breakout groups?",
      "**Use tldraw for separate pages** when groups need their own space in one document. Use Excalidraw frames if the point of the exercise is to connect everyone’s ideas on a single canvas.",
      "Compare sharing and organization",
      "#differences",
    ],
    [
      "Does the tldraw license apply if I just share a drawing?",
      "**Sharing a drawing and embedding the editor are different uses.** The production license key is for developers building with the SDK. If you plan to put a whiteboard inside your product, check the SDK terms before choosing.",
      "Read the tldraw SDK license",
      "https://tldraw.dev/community/license",
    ],
    [
      "Can I update a diagram without sending a new link?",
      "**Publish a revised snapshot in tldraw.** Readers can keep the same address. In free Excalidraw, use Export to Link again and send the new address. The old link still opens the earlier version.",
      "Read-only links",
      "#matrix-read-only-sharing",
    ],
    [
      "Will arrows stay attached when I rearrange the diagram?",
      "**Both editors support attached arrows.** Connect an arrow to the shape itself, then move the shape to check the endpoint follows it.",
      "Connectors",
      "#matrix-connected-arrows",
    ],
  ],
  photocraft: [
    [
      "Can I send a PhotoCraft file to someone who uses Photoshop?",
      "**Send a PSD and a reference image.** The PSD gives your colleague layers to edit. A PNG gives them a way to spot a shifted headline or a change in color before they start.",
      "See the travel poster",
      "#template-test",
    ],
    [
      "Is PhotoCraft faster than Photoshop?",
      "**Not overall.** The two feel much the same when you open or save a large PSD, or blur a 4K image. Exporting a PNG takes about 1.9 times as long in PhotoCraft.",
      "Compare the timings",
      "#performance",
    ],
    [
      "Can I keep using my Photoshop plug-ins?",
      "**Photoshop plug-ins won’t load in PhotoCraft.** If you depend on one for retouching or batch exports, check whether PhotoCraft has an equivalent tool before switching.",
      "Compare the tools",
      "#matrix",
    ],
    [
      "Can I change a mask after reopening a project?",
      "**Yes.** The mask stays separate from the photograph, so you can paint hidden parts back in. If the canvas looks out of date, reopen the project to refresh it.",
      "See how the editors compare",
      "#interface",
    ],
    [
      "Can PhotoCraft remove a background?",
      "**Yes, with some cleanup.** One click often leaves background behind. Drawing a box around the subject works better, though fine hair and feathers still need a hand-painted mask.",
      "Compare the cutouts",
      "#cutouts",
    ],
    [
      "Can I swap the picture inside a Smart Object?",
      "**Yes, for most layouts.** In a layered poster we tried, one swap updated both copies and kept the mask and blur. If the picture is bent into a shape, such as a waving flag, PhotoCraft can put the new one in flat with no warning. Keep Photoshop for those files.",
      "See how the features compare",
      "#matrix",
    ],
  ],
  compositor: [
    [
      "Which format should I use for a design I’ll update?",
      "**Keep the Compositor project.** A PSD export can turn a headline into a picture, so a designer in Photoshop may have to typeset it again.",
      "Compare the lettering",
      "#template-test",
    ],
    [
      "Why did the colors change when I imported a PSD?",
      "**An adjustment layer can behave differently in another editor.** Our Hubble image kept all its layers, yet the colors shifted as soon as we opened it. Check your design against a reference export from Photoshop.",
      "Compare the colors",
      "#color-adjustments",
    ],
    [
      "Can Compositor open a Photoshop file on a Mac?",
      "**Use Import for a PSD.** Compositor brought in all five layers of the original travel poster, but more complex designs lost adjustment layers and editable Smart Objects.",
      "See the imported poster",
      "#interface",
    ],
    [
      "Do I need a new Mac for Compositor?",
      "**You need Apple silicon and macOS 26 or later.** That rules out Intel Macs, even if an older version of Photoshop still runs on yours.",
      "Check the app requirements",
      "/apps/store/compositor/",
    ],
  ],
  photoshop: [
    [
      "Can I send a PhotoCraft PSD back to someone using Photoshop?",
      "**Yes, for the revisions we tried.** Photoshop could still change the glow in a photo and restore an effects group in a second design. If your client needs to replace a photo inside a Smart Object, try that separately before committing to the switch.",
      "See the before and after",
      "/apps/reviews/photocraft/#template-test",
    ],
    [
      "Is there a free editor that does everything Photoshop does?",
      "**Neither PhotoCraft nor Compositor covers every Photoshop workflow.** For example, PhotoCraft can’t run Photoshop’s UXP panels, and Compositor turns imported Smart Objects into pixels. If you rely on a particular plug-in or reusable mockup, that’s the first thing to check.",
      "Compare editing features",
      "#matrix",
    ],
    [
      "Can I keep editing a Compositor headline in Photoshop?",
      "**Save the .comp project for future revisions.** Compositor exports type as pixels in a PSD. If someone on your team needs to rewrite the headline in Photoshop, keep a Photoshop version with an editable text layer.",
      "See the Compositor review",
      "/apps/reviews/compositor/",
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
      "**Both command-line importers read all 25 local .fig files we tried.** Check the details before moving a project. FigCraft straightened curved lettering and OpenPencil lost part of a shield. In a separate test, the FigCraft browser editor couldn’t open an 85.7 MB design kit.",
      "Compare the imported designs",
      "#file-compatibility",
    ],
    [
      "Will my components still work if I go back to Figma?",
      "In our FigCraft button set, **both buttons stayed linked to the main component**. Moving its label in Figma moved the text on both buttons, and the red Cancel button kept its own styling. We tested the links inside one file.",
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
      "**Only if the letters are still text.** Figma kept our labels editable with Outline text switched off. In FigCraft, turn off text outlines before exporting. OpenPencil kept the text, but some spacing changed.",
      "See the SVG export settings",
      evidenceUrl.replace("/README.md", "/storefront/README.md"),
    ],
    [
      "Can a client try my FigCraft prototype offline?",
      "Choose **File → Export prototype as HTML**. Each visible top-level frame becomes an image with clickable links. Overlays and transitions disappear. If a confirmation appears in an overlay, put it in its own frame and link the button to that frame. Open the HTML file and try the flow before sending it.",
      "FigCraft’s HTML export limits",
      "https://github.com/storytold/figcraft/blob/7caa0f2a188a0ce83e7d50562dfff50d81705d20/docs/prototyping-parity.md?plain=1#L108",
    ],
    [
      "Does FigCraft keep auto layout when I reopen a design?",
      "**Yes, in the native file we tried.** We widened one button after reopening the file. The frame grew and the adjacent button moved with it.",
      "Check the layout test",
      "#matrix-layout",
    ],
  ],
  miro: [
    [
      "Can we sketch together in Miro without creating accounts?",
      "**Yes, on a temporary Miro Lite board.** Anyone with the link can edit it. The board lasts up to 24 hours, so export a PDF or JPG before the workshop ends. Sign up to keep editing the board later.",
      "Miro Lite sharing and storage limits",
      "https://miro.com/online-whiteboard/",
    ],
    [
      "Can I use Excalidraw offline?",
      "**Yes.** Open Excalidraw while you’re online so the browser can cache it. Save a copy as an .excalidraw file if you want to move the drawing to another device. Live editing needs a connection. Excalidraw’s hosted app includes shared rooms. If you host it yourself, you’ll also need a collaboration server.",
      "Excalidraw’s offline features",
      "https://github.com/excalidraw/excalidraw#excalidrawcom",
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
      "How can I share a diagram without changing the original?",
      "**Choose Export to Link in free Excalidraw.** Guests can edit their own copies. A live room lets everyone edit together. Turning on View mode only changes your own view. For an editable file, send the .excalidraw drawing or the Mermaid source.",
      "Excalidraw’s sharing options",
      "https://github.com/excalidraw/excalidraw/blob/9743fa54f920249a594305c9306e8204b6dbeaf7/excalidraw-app/share/ShareDialog.tsx#L174-L225",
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

export function questionsFor(slug: string) {
  return (
    guideData(slug)?.questions ?? reviewFor(slug)?.questions ?? questions[slug]
  );
}

export function ComparisonQuestions({ slug }: { slug: string }) {
  const items = questionsFor(slug);
  if (!items) return null;
  return (
    <section
      id="questions"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2 className="m-0 mb-4 text-2xl font-medium tracking-tight">
        {article.faqHeading}
      </h2>
      <QuestionColumns
        className="lg:grid-cols-2"
        items={items.map(([question, answer, label, href]) => (
          <details
            key={question}
            className="group border-b border-[var(--b-border-subtle)]"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-5 py-5 text-lg leading-snug lg:py-4 lg:text-base [&::-webkit-details-marker]:hidden">
              {question}
              <IconChevronDown
                size={18}
                aria-hidden
                className="shrink-0 group-open:rotate-180"
              />
            </summary>
            <div className="pb-6 leading-relaxed text-[var(--b-text-secondary)]">
              {answer.split("\n\n").map((paragraph) => (
                <p key={paragraph} className="m-0 mb-3">
                  <Highlights text={paragraph} />
                </p>
              ))}
              <a
                className="text-sm underline underline-offset-4 hover:text-[var(--b-text-primary)]"
                href={href}
              >
                {label}
              </a>
            </div>
          </details>
        ))}
      />
    </section>
  );
}

// Editorial content for the English comparison edition.
const article = {
  faqHeading: "Frequently asked questions",
};
